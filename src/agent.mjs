// The shopping agent: Self Agent ID #295 (a verified person, 18+, stands behind it). It buys Kuasa cover over x402,
// then shops; every request it makes carries its Self Agent ID signature.
import { readFileSync } from 'node:fs';
import { getAddress } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { SelfAgent } from '@selfxyz/agent-sdk';
import { x402Client, wrapFetchWithPayment } from '@x402/fetch';
import { ExactEvmScheme } from '@x402/evm/exact/client';
import { USDT, RPC } from './chain.mjs';

const KUASA = process.env.KUASA_URL ?? 'http://localhost:4402';
const { privateKey } = JSON.parse(readFileSync(new URL('../.self/agent.json', import.meta.url), 'utf8'));
const self = new SelfAgent({ privateKey, network: 'mainnet' });
const client = new x402Client();
client.setSpendControls({ allowedAssets: [{ network: 'eip155:42220', asset: getAddress(USDT), maxAmountPerPayment: '200000' }], maxAmountPerPayment: '$0.20' });
client.register('eip155:*', new ExactEvmScheme(privateKeyToAccount(privateKey), { rpcUrl: RPC }));
// every attempt gets a fresh Self Agent ID signature: x402 sends the request again with the payment, and the
// verifier refuses a reused signature (replay protection)
const signedFetch = async (input, init = {}) => {
  const req = new Request(input, init);
  const headers = new Headers(req.headers);
  for (const [k, v] of Object.entries(await self.signRequest(req.method, req.url))) headers.set(k, v);
  return fetch(new Request(req, { headers }));
};
const pay = wrapFetchWithPayment(signedFetch, client);

/** GET with the Self Agent ID signature, paying over x402 when asked. */
export async function call(path) {
  const url = `${KUASA}${path}`;
  const r = await pay(url);
  const body = await r.text();
  return { status: r.status, body: body.slice(0, 600), settlement: r.headers.get('payment-response') };
}

if (process.argv[1]?.endsWith('agent.mjs')) {
  const [cmd, arg] = process.argv.slice(2);
  if (cmd === 'cover') console.log(await call(`/cover/buy?beneficiary=${arg}`));
  if (cmd === 'bread') console.log(await call('/shop/bread'));
  if (cmd === 'whoami') console.log(self.address, await self.getInfo().catch((e) => e.message));
}
