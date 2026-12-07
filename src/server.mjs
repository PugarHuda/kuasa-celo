// Kuasa on Celo: insurance for what an AI agent spends.
// - Only agents a real person stands behind (Self Agent ID, 18+) can buy cover; others are refused.
// - Cover is sold over x402 in USD₮; Kuasa runs its own x402 facilitator, so every settlement is a tagged Celo tx.
// - A demo shop sells over x402. When an insured agent pays twice for the same order, Kuasa finds the pair on-chain
//   and pays the claim in IDRX (rupiah stablecoin) to the policy's beneficiary, from a reserve converted on Textile FX.
import express from 'express';
import seed from '../data/policies.json' with { type: 'json' };
import { fileURLToPath } from 'node:url';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { erc20Abi, getAddress, parseAbiItem } from 'viem';
import { x402Facilitator } from '@x402/core/facilitator';
import { paymentMiddleware, x402ResourceServer } from '@x402/express';
import { ExactEvmScheme as ServerScheme } from '@x402/evm/exact/server';
import { ExactEvmScheme as FacilitatorScheme } from '@x402/evm/exact/facilitator';
import { toFacilitatorEvmSigner } from '@x402/evm';
import { SelfAgentVerifier } from '@selfxyz/agent-sdk';
import { account, pub, wallet, shop, USDT, IDRX } from './chain.mjs';
import { idrxPerUsdt } from './textile.mjs';

const NETWORK = 'eip155:42220';
const INSURER = account.address; // ERC-8004 agent #10310
const SHOP = shop.address; // the demo shop's own wallet
const PREMIUM = '20000'; // 0.02 USD₮ (6 decimals)
const LIMIT = 1_000_000n; // 1 USD₮ of cover
const DAYS = 7;
const usdt = (amount) => ({ amount, asset: USDT, extra: { name: 'Tether USD', version: '1' } });

// --- local x402 facilitator: Kuasa verifies and settles its own payments (gas in CELO, tagged) ---
const signer = toFacilitatorEvmSigner({
  address: INSURER,
  readContract: (a) => pub.readContract(a),
  verifyTypedData: (a) => pub.verifyTypedData(a),
  writeContract: (a) => wallet.writeContract(a),
  sendTransaction: (a) => wallet.sendTransaction(a),
  waitForTransactionReceipt: (a) => pub.waitForTransactionReceipt(a),
  getCode: (a) => pub.getCode(a),
});
const facilitator = new x402Facilitator().register(NETWORK, new FacilitatorScheme(signer));
const server = new x402ResourceServer(facilitator).register(NETWORK, new ServerScheme());

// --- state ---
const SEED = new URL('../data/policies.json', import.meta.url);
const DB = process.env.VERCEL ? '/tmp/policies.json' : SEED; // serverless: the repo's record is read-only, new entries go to /tmp
const db = existsSync(DB) ? JSON.parse(readFileSync(DB, 'utf8')) : structuredClone(seed); // the record as of the last commit, inlined when bundled
const save = () => { try { writeFileSync(DB, JSON.stringify(db, null, 2)); } catch {} };

// --- Self Agent ID: decides who gets served ---
const verifier = SelfAgentVerifier.create().network('mainnet').requireAge(18).sybilLimit(0).build();
const selfGate = (req, res, next) => verifier.auth()(req, res, (err) => {
  if (err || !req.agent) {
    db.refused.push({ at: Date.now(), path: req.path, why: String(err?.message ?? 'no Self Agent ID signature') });
    save();
    return res.status(403).json({ error: 'Kuasa covers only agents a verified person stands behind (Self Agent ID, 18+)', why: String(err?.message ?? 'unsigned') });
  }
  next();
});

const app = express();
app.use(express.static(fileURLToPath(new URL('../public/', import.meta.url))));
app.use(express.json({ verify: (req, _res, buf) => { req.rawBody = buf; } }));
app.use((req, _res, next) => { if (!req.rawBody) req.rawBody = Buffer.alloc(0); next(); });

app.get('/api', (_req, res) => res.json({ name: 'Kuasa', erc8004: { registry: '0x8004A169FB4a3325136EB29fA0ceB6D2e539a432', agentId: 10310 }, insurer: INSURER, premium: '0.02 USD₮', cover: '1 USD₮ for 7 days', claimsPaidIn: 'IDRX' }));
app.get('/policies', (_req, res) => res.json(db));

// the Self gate runs before payment: an unverified agent is refused before it pays anything
app.get('/cover/buy', selfGate);
app.get('/shop/bread', (_req, _res, next) => next());

app.use(paymentMiddleware({
  'GET /cover/buy': { accepts: [{ scheme: 'exact', network: NETWORK, payTo: INSURER, price: usdt(PREMIUM) }], description: 'Kuasa cover: 1 USD₮ for 7 days, claims paid in IDRX' },
  'GET /shop/bread': { accepts: [{ scheme: 'exact', network: NETWORK, payTo: SHOP, price: usdt('100000') }], description: 'A loaf of bread, 0.10 USD₮' },
}, server));

app.get('/cover/buy', async (req, res) => {
  const beneficiary = getAddress(String(req.query.beneficiary));
  const p = { id: db.policies.length + 1, agent: getAddress(req.agent.address), selfAgentId: String(req.agent.agentId), beneficiary, limit: LIMIT.toString(), paid: '0', from: Date.now(), fromBlock: String(await pub.getBlockNumber()), until: Date.now() + DAYS * 86_400_000 };
  db.policies.push(p); save();
  res.json({ policy: p });
});

app.get('/shop/bread', (_req, res) => {
  res.json({ ok: true, item: 'bread', price: '0.10 USD₮' });
  setTimeout(() => sweep().catch((e) => console.log('[sweep]', e.message)), 8_000);
});

// --- the insurer watches the chain: two equal USD₮ payments from an insured agent to one shop within 10 minutes ---
const TRANSFER = parseAbiItem('event Transfer(address indexed from, address indexed to, uint256 value)');
async function sweep() {
  const head = await pub.getBlockNumber();
  for (const p of db.policies.filter((x) => x.until > Date.now())) {
    const logs = await pub.getLogs({ address: USDT, event: TRANSFER, args: { from: p.agent, to: SHOP }, fromBlock: [head - 3000n, BigInt(p.fromBlock ?? 0)].reduce((a, b) => (a > b ? a : b)), toBlock: head }); // only payments made under the policy
    for (let i = 1; i < logs.length; i++) {
      const [a, b] = [logs[i - 1], logs[i]];
      if (a.args.value !== b.args.value || b.blockNumber - a.blockNumber > 600n) continue;
      if (db.claims.some((c) => c.txB === b.transactionHash)) continue;
      const loss = b.args.value;
      if (BigInt(p.paid) + loss > BigInt(p.limit)) continue;
      const claim = { id: db.claims.length + 1, policy: p.id, txA: a.transactionHash, txB: b.transactionHash, loss: loss.toString(), at: Date.now() };
      db.claims.push(claim); save();
      console.log(`[claim ${claim.id}] duplicate ${a.transactionHash} / ${b.transactionHash}: paying in IDRX`);
      const rate = await idrxPerUsdt();
      const idrx = (loss * rate) / 1_000_000n; // IDRX has 2 decimals
      const hash = await wallet.writeContract({ address: IDRX, abi: erc20Abi, functionName: 'transfer', args: [p.beneficiary, idrx] });
      await pub.waitForTransactionReceipt({ hash });
      Object.assign(claim, { payoutTx: hash, idrx: idrx.toString(), rate: rate.toString() });
      p.paid = (BigInt(p.paid) + loss).toString(); save();
      console.log(`[claim ${claim.id}] paid ${Number(idrx) / 100} IDRX to ${p.beneficiary}: ${hash}`);
    }
  }
}
export default app;
if (!process.env.VERCEL) {
  setInterval(() => sweep().catch((e) => console.log('[sweep]', e.message)), 60_000);
  const port = Number(process.env.PORT ?? 4402);
  app.listen(port, () => console.log(`Kuasa on ${port}; insurer ${INSURER}; shop ${SHOP}`));
}
