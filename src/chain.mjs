// One place where the agent's wallet client is built: every transaction carries the event's ERC-8021 attribution tag.
import { readFileSync } from 'node:fs';
import { createPublicClient, createWalletClient, fallback, http } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { celo } from 'viem/chains';
import { withAttribution } from '@celo/attribution-tags';

export const TAG = 'celo_d466f29d6df4';
export const RPC = process.env.CELO_RPC ?? 'https://forno.celo.org';
export const USDT = '0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e';
export const IDRX = '0x18Bc5bcC660cf2B9cE3cd51a404aFe1a0cBD3C22';
export const IDENTITY_REGISTRY = '0x8004A169FB4a3325136EB29fA0ceB6D2e539a432';
/** Celo fee abstraction: gas is paid in USD₮ through its fee-currency adapter, so the agent needs no CELO. */
export const USDT_FEE_ADAPTER = '0x0E2A3e05bc9A16F5292A6170456A710cb89C6f72';

const env = (n) => { try { return process.env[n] ?? readFileSync(new URL('../.env', import.meta.url), 'utf8').match(new RegExp(`${n}=(0x[0-9a-fA-F]{64})`))?.[1]; } catch { return undefined; } };
const key = env('AGENT_KEY');
const shopKey = env('SHOP_KEY');
// Without keys (the public, read-only deployment) Kuasa still answers: the Self gate and the 402 terms need no signer.
export const account = key ? privateKeyToAccount(key) : { address: '0x46Fd29A2fF04AC7cD49f8ffebed296052e4C1a56' };
export const shop = shopKey ? privateKeyToAccount(shopKey) : { address: '0x15ac67F37c196b593922187e352dd5D4B6E6082B' };
export const pub = createPublicClient({ chain: celo, transport: fallback([http(RPC), http('https://celo-rpc.publicnode.com')]) }); // forno sometimes refuses cloud IPs
const base = key ? createWalletClient({ account, chain: celo, transport: http(RPC) }).extend(withAttribution(TAG)) : null;
export const wallet = base && {
  ...base,
  writeContract: (a) => base.writeContract({ feeCurrency: USDT_FEE_ADAPTER, ...a }),
  sendTransaction: (a) => base.sendTransaction({ feeCurrency: USDT_FEE_ADAPTER, ...a }),
};
