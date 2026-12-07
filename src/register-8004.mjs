// Registers Kuasa's agent on the ERC-8004 Identity Registry (Celo mainnet), from the agent's own wallet.
import { parseAbi, parseEventLogs } from 'viem';
import { account, pub, wallet, IDENTITY_REGISTRY } from './chain.mjs';

const abi = parseAbi([
  'function register(string agentURI) returns (uint256 agentId)',
  'event Registered(uint256 indexed agentId, string agentURI, address indexed owner)',
]);
const card = {
  type: 'https://eips.ethereum.org/EIPS/eip-8004#registration-v1',
  name: 'Kuasa',
  description: 'Insures what an AI agent spends: sells cover over x402 to agents a real person stands behind (Self Agent ID), pays claims in local stablecoins.',
  services: [{ name: 'web', endpoint: 'https://github.com/PugarHuda/kuasa-celo' }],
  x402Support: true,
  active: true,
};
const uri = `data:application/json;base64,${Buffer.from(JSON.stringify(card)).toString('base64')}`;
const { request } = await pub.simulateContract({ account, address: IDENTITY_REGISTRY, abi, functionName: 'register', args: [uri] });
const hash = await wallet.writeContract(request);
const receipt = await pub.waitForTransactionReceipt({ hash });
const [ev] = parseEventLogs({ abi, eventName: 'Registered', logs: receipt.logs });
console.log(JSON.stringify({ agentId: ev?.args.agentId?.toString(), owner: account.address, tx: hash }));
