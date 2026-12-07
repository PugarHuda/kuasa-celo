// Textile FX RFQ v2 on Celo mainnet: USD₮ -> IDRX for Kuasa's claims reserve (keyless: the insurer's wallet proves control).
import { randomBytes } from 'node:crypto';
import { account, pub, wallet, USDT, IDRX } from './chain.mjs';

const API = 'https://api.textilecredit.com/v2';
const CHAIN = 42220;

async function post(path, body) {
  const r = await fetch(`${API}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(75_000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${path} ${r.status}: ${JSON.stringify(j).slice(0, 300)}`);
  return j.data ?? j;
}

/** IDRX atomic units (2 decimals) per 1 USD₮ (indicative, from a $1 preview). */
export async function idrxPerUsdt() {
  const p = await post('/rfq/preview', { chainId: CHAIN, sellToken: USDT, buyToken: IDRX, sellAmount: '1000000' });
  if (p.status !== 'preview') throw new Error(`no IDRX price: ${p.status}`);
  return BigInt(p.buyAmount) * 1_000_000n / BigInt(p.takerPays);
}

/** Converts `sellAmount` USD₮ (6 decimals, at least $1) into IDRX in the insurer's wallet; returns the swap tx. */
export async function convertToIdrx(sellAmount) {
  const nonce = `0x${randomBytes(32).toString('hex')}`;
  const issuedAt = Date.now();
  const signature = await account.signTypedData({
    domain: { name: 'Textile Taker Control', version: '1', chainId: CHAIN },
    types: { TakerControl: [{ name: 'taker', type: 'address' }, { name: 'chainId', type: 'uint256' }, { name: 'nonce', type: 'bytes32' }, { name: 'issuedAt', type: 'uint256' }] },
    primaryType: 'TakerControl',
    message: { taker: account.address, chainId: BigInt(CHAIN), nonce, issuedAt: BigInt(issuedAt) },
  });
  const q = await post('/rfq/request', { chainId: CHAIN, sellToken: USDT, buyToken: IDRX, sellAmount: String(sellAmount), taker: account.address, takerProof: { nonce, issuedAt, signature } });
  if (q.status !== 'quoted') throw new Error(`no firm quote: ${q.status}`);
  const { approval, swap } = q.transactions;
  if (approval) await pub.waitForTransactionReceipt({ hash: await wallet.sendTransaction({ to: approval.to, data: approval.data }) });
  if (Date.parse(q.quote.expiresAt) < Date.now()) throw new Error('quote expired before the swap');
  const hash = await wallet.sendTransaction({ to: swap.to, data: swap.data });
  const rcpt = await pub.waitForTransactionReceipt({ hash });
  await fetch(`${API}/rfq/${q.rfqId}/submit`, { method: 'POST', headers: { 'content-type': 'application/json', 'X-Rfq-Claim': q.claimToken }, body: JSON.stringify({ txHash: hash }) }).catch(() => {});
  return { hash, status: rcpt.status, sold: q.quote.takerPays, bought: q.quote.buyAmount };
}

if (process.argv[1]?.endsWith('textile.mjs')) {
  if (process.argv[2] === 'swap') console.log(JSON.stringify(await convertToIdrx(BigInt(process.argv[3] ?? '1000000'))));
  else console.log('IDRX units per USD₮:', String(await idrxPerUsdt()));
}
