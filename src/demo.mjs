// The whole story on Celo mainnet, every transaction tagged celo_d466f29d6df4:
// 1. Kuasa converts USD₮ into an IDRX claims reserve on Textile FX (RFQ v2).
// 2. Kuasa funds the shopping agent (Self Agent ID #295) with a little USD₮.
// 3. The agent buys cover over x402; the Self Agent ID gate let it in (an unsigned agent is refused).
// 4. The agent pays twice for the same loaf of bread.
// 5. Kuasa finds the pair on-chain and pays the claim in IDRX to the policy's beneficiary.
// Needs the server running (node src/server.mjs). Usage: node src/demo.mjs <beneficiary address> [reserve|fund|cover|shop|all]
import { readFileSync } from 'node:fs';
import { erc20Abi, formatUnits, getAddress } from 'viem';
import { pub, wallet, account, USDT, IDRX } from './chain.mjs';
import { convertToIdrx } from './textile.mjs';
import { call } from './agent.mjs';

const beneficiary = getAddress(process.argv[2]);
const step = process.argv[3] ?? 'all';
const agent = JSON.parse(readFileSync(new URL('../.self/agent.json', import.meta.url), 'utf8')).agentAddress;
const bal = async (t, a, d) => formatUnits(await pub.readContract({ address: t, abi: erc20Abi, functionName: 'balanceOf', args: [a] }), d);
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

log('insurer', account.address, 'USD₮', await bal(USDT, account.address, 6), 'IDRX', await bal(IDRX, account.address, 2));
log('agent', agent, 'USD₮', await bal(USDT, agent, 6));

if (step === 'reserve' || step === 'all') {
  const r = await convertToIdrx(1_000_000n);
  log(`1. reserve: Textile FX swap ${formatUnits(BigInt(r.sold), 6)} USD₮ -> ${formatUnits(BigInt(r.bought), 2)} IDRX`, r.hash, r.status);
}
if (step === 'fund' || step === 'all') {
  const h = await wallet.writeContract({ address: USDT, abi: erc20Abi, functionName: 'transfer', args: [agent, 300_000n] });
  await pub.waitForTransactionReceipt({ hash: h });
  log('2. funded the shopping agent with 0.30 USD₮', h);
}
if (step === 'cover' || step === 'all') {
  const unsigned = await fetch(`${process.env.KUASA_URL ?? 'http://localhost:4402'}/cover/buy?beneficiary=${beneficiary}`);
  log(`3a. an agent without Self Agent ID asks for cover: ${unsigned.status} ${(await unsigned.text()).slice(0, 120)}`);
  log('3b. Self Agent ID #295 buys cover over x402:', JSON.stringify(await call(`/cover/buy?beneficiary=${beneficiary}`)));
}
if (step === 'shop' || step === 'all') {
  log('4a. bread:', JSON.stringify(await call('/shop/bread')));
  log('4b. bread again (the mistake):', JSON.stringify(await call('/shop/bread')));
  log('5. Kuasa sweeps the chain for the duplicate and pays the claim in IDRX; see GET /policies');
}
