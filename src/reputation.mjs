// A claims record anyone can read: the shopping agent gets its own ERC-8004 identity (from its own wallet, gas paid in
// USD₮), and Kuasa writes each paid claim to the ERC-8004 Reputation Registry against it. Other insurers and shops can
// read it before they serve the agent; Kuasa's own pricing does the same (claims history factor).
// Usage: node src/reputation.mjs register | feedback <agentId> <claimsPaid>
import { readFileSync } from 'node:fs';
import { createWalletClient, http, parseAbi, parseEventLogs, keccak256, toHex } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { celo } from 'viem/chains';
import { withAttribution } from '@celo/attribution-tags';
import { pub, wallet, TAG, RPC, USDT_FEE_ADAPTER, IDENTITY_REGISTRY } from './chain.mjs';

const REPUTATION_REGISTRY = '0x8004BAa17C55a88189AE136b182e5fdA19dE9b63';
const identity = parseAbi(['function register(string agentURI) returns (uint256 agentId)', 'event Registered(uint256 indexed agentId, string agentURI, address indexed owner)']);
const reputation = parseAbi(['function giveFeedback(uint256 agentId, int128 value, uint8 valueDecimals, string tag1, string tag2, string endpoint, string feedbackURI, bytes32 feedbackHash)']);

const [cmd, a, b] = process.argv.slice(2);
if (cmd === 'register') {
  const { privateKey, agentId: selfId } = JSON.parse(readFileSync(new URL('../.self/agent.json', import.meta.url), 'utf8'));
  const agent = privateKeyToAccount(privateKey);
  const w = createWalletClient({ account: agent, chain: celo, transport: http(RPC) }).extend(withAttribution(TAG));
  const card = { type: 'https://eips.ethereum.org/EIPS/eip-8004#registration-v1', name: 'Kuasa shopping agent', description: `Shops over x402 for its owner; Self Agent ID #${selfId} (a verified person, 18+); insured by Kuasa (ERC-8004 #10310).`, services: [{ name: 'self-agent-id', endpoint: `https://app.ai.self.xyz/agents/${selfId}` }], x402Support: true, active: true };
  const uri = `data:application/json;base64,${Buffer.from(JSON.stringify(card)).toString('base64')}`;
  const { request } = await pub.simulateContract({ account: agent, address: IDENTITY_REGISTRY, abi: identity, functionName: 'register', args: [uri] });
  const hash = await w.writeContract({ ...request, feeCurrency: USDT_FEE_ADAPTER });
  const rcpt = await pub.waitForTransactionReceipt({ hash });
  const [ev] = parseEventLogs({ abi: identity, eventName: 'Registered', logs: rcpt.logs });
  console.log(JSON.stringify({ agentId: ev?.args.agentId?.toString(), owner: agent.address, tx: hash }));
}
if (cmd === 'feedback') {
  const note = JSON.stringify({ insurer: 'Kuasa', erc8004: 10310, claimsPaid: Number(b), kind: 'duplicate-payment', at: new Date().toISOString() });
  const hash = await wallet.writeContract({ address: REPUTATION_REGISTRY, abi: reputation, functionName: 'giveFeedback', args: [BigInt(a), BigInt(b), 0, 'insurance-claims', 'duplicate-payment', 'https://kuasa-celo.vercel.app', `data:application/json;base64,${Buffer.from(note).toString('base64')}`, keccak256(toHex(note))] });
  const rcpt = await pub.waitForTransactionReceipt({ hash });
  console.log(JSON.stringify({ tx: hash, status: rcpt.status }));
}
