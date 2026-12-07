// Kuasa's claims payouts from an Altana smart agentic wallet: the operator (the person) grants the claims agent a
// session key with an IDRX spend cap per day, an allowlist of one contract (IDRX) and an expiry; the agent pays a claim
// inside that cap; the operator can revoke the key in one transaction.
// Usage: node src/altana.mjs grant | pay <to> <idrx units> | revoke | quote
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createClient, CELO, signerFromPrivateKey, serializeSession, deserializeSession } from '@altananetwork/sdk';
import { encodeFunctionData, erc20Abi, getAddress } from 'viem';
import { generatePrivateKey } from 'viem/accounts';
import { IDRX, TAG, USDT } from './chain.mjs';

const ENV = new URL('../.env', import.meta.url);
const env = readFileSync(ENV, 'utf8');
const admin = signerFromPrivateKey(env.match(/ALTANA_ADMIN_KEY=(0x[0-9a-fA-F]{64})/)[1]); // the operator: the person who grants (a fresh EOA: Altana upgrades it with EIP-7702 at nonce 0)
const sessionKey = env.match(/ALTANA_SESSION_KEY=(0x[0-9a-fA-F]{64})/)?.[1] ?? generatePrivateKey();
if (!/ALTANA_SESSION_KEY=/.test(env)) writeFileSync(ENV, `${env.trimEnd()}\nALTANA_SESSION_KEY=${sessionKey}\n`);
const SESSION_FILE = new URL('../.altana-session.json', import.meta.url); // the serialized session: secret, gitignored

const client = createClient({ chains: [CELO], appCode: TAG, agentIdentity: false });
const wallet = await client.createWallet({ signer: admin });
const permissions = {
  calls: [{ to: IDRX }],                                   // allowlist: the IDRX token contract only
  spend: [{ token: IDRX, limit: 500_000n, period: 'day' }], // cap: 5,000 IDRX per day (2 decimals)
};
const expiry = Math.floor(Date.now() / 1000) + 30 * 86_400;  // 30 days
const big = (_, v) => (typeof v === 'bigint' ? v.toString() : v);

/** A claim payout through the session key: Altana's on-chain policy refuses anything over the daily cap or to another contract. */
export async function payIdrx(to, amount) {
  const session = deserializeSession(JSON.parse(readFileSync(SESSION_FILE, 'utf8')), signerFromPrivateKey(sessionKey));
  const data = encodeFunctionData({ abi: erc20Abi, functionName: 'transfer', args: [getAddress(to), BigInt(amount)] });
  const r = await client.execute({ session, calls: [{ to: IDRX, value: 0n, data }], feeToken: USDT });
  return r.transactionHash ?? r.hash ?? r.txHash;
}
export const altanaReady = () => existsSync(SESSION_FILE);

const [cmd, a, b] = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href ? process.argv.slice(2) : []; // CLI only when run directly
if (cmd === 'quote') console.log(JSON.stringify(await client.quoteGrantSession({ wallet, signer: admin, permissions, expiry, feeToken: USDT }), big));
if (cmd === 'grant') {
  const session = await client.grantSession({ wallet, signer: admin, sessionSigner: signerFromPrivateKey(sessionKey), permissions, expiry, feeToken: USDT });
  writeFileSync(SESSION_FILE, JSON.stringify(serializeSession(session)));
  console.log(JSON.stringify({ wallet: wallet.address, grantTx: session.transactionHash, permissions, expiry }, big));
}
if (cmd === 'pay') console.log(await payIdrx(a, b));
if (cmd === 'revoke') {
  const session = deserializeSession(JSON.parse(readFileSync(SESSION_FILE, 'utf8')), signerFromPrivateKey(sessionKey));
  console.log(JSON.stringify(await client.revokeSession({ wallet, signer: admin, session, feeToken: USDT }), big).slice(0, 600));
}
