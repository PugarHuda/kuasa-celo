// One place where the agent's wallet client is built: every transaction carries the event's ERC-8021 attribution tag.
import { readFileSync } from 'node:fs';
import { createPublicClient, createWalletClient, http } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { celo } from 'viem/chains';
import { withAttribution } from '@celo/attribution-tags';

export const TAG = 'celo_d466f29d6df4';
export const RPC = process.env.CELO_RPC ?? 'https://forno.celo.org';
export const USDT = '0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e';
export const IDRX = '0x18Bc5bcC660cf2B9cE3cd51a404aFe1a0cBD3C22';
export const IDENTITY_REGISTRY = '0x8004A169FB4a3325136EB29fA0ceB6D2e539a432';

const env = (n) => process.env[n] ?? readFileSync(new URL('../.env', import.meta.url), 'utf8').match(new RegExp(`${n}=(0x[0-9a-fA-F]{64})`))?.[1];
const key = env('AGENT_KEY');
export const shop = privateKeyToAccount(env('SHOP_KEY'));
export const account = privateKeyToAccount(key);
export const pub = createPublicClient({ chain: celo, transport: http(RPC) });
export const wallet = createWalletClient({ account, chain: celo, transport: http(RPC) }).extend(withAttribution(TAG));
