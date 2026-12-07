// Kuasa on Celo: insurance for what an AI agent spends.
// - Only agents a real person stands behind (Self Agent ID, 18+) can buy cover; others are refused.
// - Cover is sold over x402 in USD₮; Kuasa runs its own x402 facilitator, so every settlement is a tagged Celo tx.
// - A demo shop sells over x402. When an insured agent pays twice for the same order, Kuasa finds the pair on-chain
//   and pays the claim in IDRX (rupiah stablecoin) to the policy's beneficiary, from a reserve converted on Textile FX.
import express from 'express';
import seed from '../data/policies.json' with { type: 'json' };
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { erc20Abi, getAddress, keccak256, parseAbi, parseAbiItem, toHex, verifyMessage } from 'viem';
import { x402Facilitator } from '@x402/core/facilitator';
import { paymentMiddleware, x402ResourceServer } from '@x402/express';
import { ExactEvmScheme as ServerScheme } from '@x402/evm/exact/server';
import { ExactEvmScheme as FacilitatorScheme } from '@x402/evm/exact/facilitator';
import { toFacilitatorEvmSigner } from '@x402/evm';
import { SelfAgentVerifier } from '@selfxyz/agent-sdk';
import { account, pub, wallet, shop, USDT, IDRX } from './chain.mjs';
import { idrxPerUsdt, convertToIdrx } from './textile.mjs';

const NETWORK = 'eip155:42220';
const INSURER = account.address; // ERC-8004 agent #10310
const SHOP = shop.address; // the demo shop's own wallet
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
db.paused ??= {};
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

// --- underwriting: Self Agent ID decides who is served, and also the price and who is stopped ---
const BASE = 20_000n; // 2% of 1 USD₮ of cover for 7 days
// --- the agent's public claims record: ERC-8004 Reputation Registry, feedback tagged insurance-claims ---
const REPUTATION = '0x8004BAa17C55a88189AE136b182e5fdA19dE9b63';
const repAbi = parseAbi([
  'function getSummary(uint256 agentId, address[] clientAddresses, string tag1, string tag2) view returns (uint64 count, int128 summaryValue, uint8 summaryValueDecimals)',
  'function readAllFeedback(uint256 agentId, address[] clientAddresses, string tag1, string tag2, bool includeRevoked) view returns (address[] clients, uint64[] feedbackIndexes, int128[] values, uint8[] valueDecimals, string[] tag1s, string[] tag2s, bool[] revokedStatuses)',
  'function getClients(uint256 agentId) view returns (address[])',
  'function giveFeedback(uint256 agentId, int128 value, uint8 valueDecimals, string tag1, string tag2, string endpoint, string feedbackURI, bytes32 feedbackHash)',
]);
db.erc8004 ??= { '0xA65E861b074c512Eb6EcDB328465fbB100c7072A': '10314' }; // agent address -> its ERC-8004 id (the registry has no reverse lookup)
/** Claims recorded on-chain against this agent by any insurer that writes the insurance-claims tag (one entry per claim). */
async function claimsOnRecord(addr) {
  const id = db.erc8004[getAddress(addr)];
  if (!id) return { erc8004: null, claims: 0 };
  const clients = await pub.readContract({ address: REPUTATION, abi: repAbi, functionName: 'getClients', args: [BigInt(id)] }).catch(() => []);
  if (!clients.length) return { erc8004: id, claims: 0 };
  // getSummary averages (and truncates: entries of 2 and 1 give 1), so the record is the sum of every unrevoked entry
  const [, , values, decimals] = await pub.readContract({ address: REPUTATION, abi: repAbi, functionName: 'readAllFeedback', args: [BigInt(id), clients, 'insurance-claims', '', false] }).catch(() => [[], [], [], []]);
  // anyone can write feedback: an entry counts 0 to 10 claims, so a negative value cannot erase the record
  return { erc8004: id, claims: Math.floor(values.reduce((n, v, i) => n + Math.min(10, Math.max(0, Number(v) / 10 ** Number(decimals[i] ?? 0))), 0)) };
}
/** The premium for a verified agent, with every factor that moved it. */
async function priceFor(agent) {
  const factors = [{ name: 'base', x: 1, why: '2% of the 1 USD₮ limit, 7 days' }];
  const n = Number(agent.agentCount ?? 1n);
  if (n > 1) factors.push({ name: 'agents per person', x: 1 + 0.25 * (n - 1), why: `the person behind it runs ${n} Self agents` });
  if (agent.credentials?.ofac?.some?.(Boolean)) factors.push({ name: 'sanctions screening proven', x: 0.9, why: 'OFAC check disclosed in the Self proof' });
  const local = db.claims.filter((c) => c.payoutTx && !c.void && db.policies.find((p) => p.id === c.policy)?.agent === getAddress(agent.address)).length;
  const record = await claimsOnRecord(agent.address);
  const claims = Math.max(local, record.claims);
  if (claims) factors.push({ name: 'claims history', x: 1 + 0.5 * claims, why: `${claims} paid claim(s): ${record.erc8004 ? `ERC-8004 #${record.erc8004} reputation record` : 'Kuasa book'}` });
  const x = factors.reduce((m, f) => m * f.x, 1);
  return { premium: ((BASE * BigInt(Math.round(x * 1000))) / 1000n).toString(), factors };
}
const UNAPPROVED_CAP = 100_000n; // 0.10 USD₮: the most an unapproved-payee claim pays
const SHOP_CLAIM_LIMIT = 3; // the shop reads the same public record: an agent with this many claims is limited
const pausedWhy = (addr) => { const p = db.paused[getAddress(addr)]; return p && p.until > Date.now() ? p : null; };
const notPaused = async (req, res, next) => {
  if (req.path.startsWith('/shop')) {
    const record = await claimsOnRecord(req.agent.address);
    if (record.claims >= SHOP_CLAIM_LIMIT) return res.status(403).json({ error: `limited: ${record.claims} insurance claims on this agent's ERC-8004 record (#${record.erc8004})`, limit: SHOP_CLAIM_LIMIT });
  }
  const p = pausedWhy(req.agent.address);
  if (p) return res.status(403).json({ error: 'purchases paused by the insurer: the owner must resume this agent', reason: p.reason, claim: p.claim, until: new Date(p.until).toISOString() });
  next();
};

const app = express();
app.use(express.static(fileURLToPath(new URL('../public/', import.meta.url))));
app.use(express.json({ verify: (req, _res, buf) => { req.rawBody = buf; } }));
app.use((req, _res, next) => { if (!req.rawBody) req.rawBody = Buffer.alloc(0); next(); });

app.get('/api', (_req, res) => res.json({ name: 'Kuasa', erc8004: { registry: '0x8004A169FB4a3325136EB29fA0ceB6D2e539a432', agentId: 10310 }, insurer: INSURER, premium: '0.02 USD₮', cover: '1 USD₮ for 7 days', claimsPaidIn: 'IDRX' }));
app.get('/policies', (_req, res) => res.json(db));

// --- MCP (streamable HTTP, JSON responses): a judge's Claude can read Kuasa and try the gate.
// claude mcp add --transport http kuasa https://kuasa-celo.vercel.app/mcp
const MCP_TOOLS = [
  { name: 'kuasa_overview', description: 'What Kuasa is, its agents on Celo mainnet (ERC-8004 ids, Self Agent ID), prices and the attribution tag.', inputSchema: { type: 'object', properties: {} } },
  { name: 'kuasa_claims', description: 'Every policy and claim Kuasa has paid: the duplicate payment pair, the IDRX payout and the Celoscan links.', inputSchema: { type: 'object', properties: {} } },
  { name: 'kuasa_agent_record', description: "Read an agent's public claims record from the ERC-8004 Reputation Registry on Celo mainnet (the record Kuasa prices from and the shop limits on).", inputSchema: { type: 'object', properties: { agent: { type: 'string', description: 'agent address, e.g. 0xA65E861b074c512Eb6EcDB328465fbB100c7072A' } }, required: ['agent'] } },
  { name: 'kuasa_check_payment', description: 'Before an agent pays: would this USD₮ payment be a mistake Kuasa covers (the same amount to the same address in the last ten minutes, or an address outside the policy allowlist)? Read-only, from Celo mainnet.', inputSchema: { type: 'object', properties: { agent: { type: 'string' }, to: { type: 'string' }, amount: { type: 'string', description: 'USD₮ units (6 decimals), e.g. 10000 = 0.01' } }, required: ['agent', 'to', 'amount'] } },
  { name: 'kuasa_try_gate', description: 'Ask Kuasa for cover without a Self Agent ID signature, as an unverified agent would, and see the refusal (nothing is paid).', inputSchema: { type: 'object', properties: {} } },
];
const tx = (h) => (h ? `https://celoscan.io/tx/${h}` : null);
async function mcpTool(name, args = {}) {
  if (name === 'kuasa_overview') return { name: 'Kuasa', what: 'Insurance for AI agents on Celo mainnet: only agents a verified person stands behind (Self Agent ID, 18+) can buy cover, over x402; Self Agent ID also sets the price; a double payment is found on-chain and paid in IDRX (Textile FX); the agent is then paused until its owner resumes it; claims go on the ERC-8004 reputation of the agent.', insurer: { wallet: INSURER, erc8004: 10310 }, shoppingAgent: { wallet: '0xA65E861b074c512Eb6EcDB328465fbB100c7072A', selfAgentId: 295, erc8004: 10314 }, altanaClaimsWallet: '0x79C3aE79B73335Fcb01D1aF9B0E0a49f3C85ECE3', attributionTag: 'celo_d466f29d6df4', basePremium: '0.02 USD₮ for 1 USD₮ of cover, 7 days', live: 'https://kuasa-celo.vercel.app', claimsPage: 'https://kuasa-celo.vercel.app/claims.html', evidence: 'https://github.com/PugarHuda/kuasa-celo/blob/master/EVIDENCE.md' };
  if (name === 'kuasa_claims') return db.claims.map((c) => ({ claim: c.id, policy: c.policy, kind: c.kind ?? 'duplicate-payment', ...(c.void ? { void: c.void } : {}), loss: `${Number(c.loss) / 1e6} USD₮`, paid: `${Number(c.idrx) / 100} IDRX`, firstPayment: tx(c.txA), duplicate: tx(c.txB), payout: tx(c.payoutTx), recorded: tx(c.feedbackTx) }));
  if (name === 'kuasa_agent_record') { const r = await claimsOnRecord(getAddress(String(args.agent))); return { ...r, shopLimitsAt: SHOP_CLAIM_LIMIT, registry: REPUTATION, tag: 'insurance-claims' }; }
  if (name === 'kuasa_check_payment') return checkPayment(args.agent, args.to, args.amount);
  if (name === 'kuasa_try_gate') { const r = await fetch(`https://kuasa-celo.vercel.app/cover/buy?beneficiary=${INSURER}`); return { status: r.status, body: await r.text(), meaning: 'refused before any payment: no Self Agent ID signature' }; }
  throw new Error(`unknown tool ${name}`);
}
app.post('/mcp', async (req, res) => {
  const { id, method, params } = req.body ?? {};
  const reply = (result) => res.json({ jsonrpc: '2.0', id, result });
  try {
    if (method === 'initialize') return reply({ protocolVersion: params?.protocolVersion ?? '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'kuasa', version: '1.0.0' } });
    if (method?.startsWith('notifications/')) return res.status(202).end();
    if (method === 'ping') return reply({});
    if (method === 'tools/list') return reply({ tools: MCP_TOOLS });
    if (method === 'tools/call') return reply({ content: [{ type: 'text', text: JSON.stringify(await mcpTool(params.name, params.arguments), null, 2) }] });
    res.json({ jsonrpc: '2.0', id, error: { code: -32601, message: `method not found: ${method}` } });
  } catch (e) { reply({ content: [{ type: 'text', text: String(e.message) }], isError: true }); }
});
app.get('/mcp', (_req, res) => res.status(405).set('allow', 'POST').end());

// --- the policyholder portal: a plain sign-in page, where an agent signs in through Agent Vault without seeing the password ---
const PORTAL_USER = 'pugar';
const PORTAL_HASH = '0e1d5a86f6b1e5de0cd4736bd84f9e9b37396f63e0254ac47c05f5cae71c9c73'; // sha256 of the password, which lives only in the vault
const page = (body) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kuasa policyholder portal</title><style>body{font:16px system-ui;max-width:640px;margin:40px auto;padding:0 20px;background:#f6f4ee;color:#13231c}h1{font-family:Georgia,serif}label{display:block;margin:12px 0 4px}input{font:16px system-ui;padding:8px;width:100%;box-sizing:border-box}button{margin-top:16px;background:#0f3d2e;color:#fff;border:0;border-radius:8px;padding:10px 16px;font-weight:600}td{padding:4px 8px;border-bottom:1px solid #ddd}</style></head><body>${body}</body></html>`;
app.get('/portal', (_req, res) => res.send(page(`<h1>Kuasa policyholder portal</h1><form method="post" action="/portal"><label for="username">Username</label><input id="username" name="username" autocomplete="username"><label for="password">Password</label><input id="password" name="password" type="password" autocomplete="current-password"><button id="signin" type="submit">Sign in</button></form><p id="error" role="alert"></p>`)));
app.post('/portal', express.urlencoded({ extended: false }), (req, res) => {
  const ok = req.body?.username === PORTAL_USER && createHash('sha256').update(String(req.body?.password ?? '')).digest('hex') === PORTAL_HASH;
  if (!ok) return res.status(401).send(page(`<h1>Kuasa policyholder portal</h1><p id="error" role="alert">Wrong username or password.</p><p><a href="/portal">Try again</a></p>`));
  const rows = db.policies.map((p) => `<tr><td>#${p.id}</td><td>Self Agent ID #${p.selfAgentId}</td><td>${Number(p.limit) / 1e6} USD₮ cover</td><td>${db.claims.filter((c) => c.policy === p.id && c.payoutTx).map((c) => `${(Number(c.idrx) / 100).toLocaleString()} IDRX paid`).join(', ') || 'no claims'}</td></tr>`).join('');
  res.send(page(`<h1 id="signed-in">Welcome back, ${PORTAL_USER}</h1><p>Your policies with Kuasa:</p><table>${rows}</table>`));
});

// the Self gate runs before payment: an unverified agent is refused before it pays anything
app.get('/cover/buy', selfGate, notPaused);
// prevention before cover: an agent asks before it pays, and Kuasa says whether the payment would be a mistake
async function checkPayment(agent, to, amount) {
  [agent, to] = [getAddress(String(agent)), getAddress(String(to))];
  const value = BigInt(String(amount));
  const head = await pub.getBlockNumber();
  const recent = await pub.getLogs({ address: USDT, event: TRANSFER, args: { from: agent, to }, fromBlock: head - 600n, toBlock: head });
  const same = recent.find((l) => l.args.value === value);
  const unapproved = ![SHOP, INSURER].map(getAddress).includes(to);
  return { agent, to, amount: `${Number(value) / 1e6} USD₮`, duplicate: same ? { tx: same.transactionHash } : false, unapprovedPayee: unapproved, advice: same || unapproved ? 'do not pay: Kuasa would treat this as a mistake' : 'ok to pay' };
}
app.get('/check', async (req, res) => { try { res.json(await checkPayment(req.query.agent, req.query.to, req.query.amount)); } catch (e) { res.status(400).json({ error: e.shortMessage ?? e.message }); } });
app.get('/cover/quote', selfGate, async (req, res) => res.json({ agent: req.agent.address, selfAgentId: String(req.agent.agentId), limit: '1 USD₮', days: DAYS, ...(await priceFor(req.agent)), paused: pausedWhy(req.agent.address) }));
// the owner resumes a paused agent: the policy's beneficiary signs "Kuasa: resume <agent>"
app.get('/owner/resume', async (req, res) => {
  let agent; try { agent = getAddress(String(req.query.agent)); } catch { return res.status(400).json({ error: 'agent must be an address' }); }
  const owners = new Set(db.policies.filter((p) => p.agent === agent).map((p) => p.beneficiary));
  for (const owner of owners) {
    if (await verifyMessage({ address: owner, message: `Kuasa: resume ${agent}`, signature: String(req.query.sig) }).catch(() => false)) { // a malformed signature is a refusal, not a crash
      delete db.paused[agent]; save();
      return res.json({ resumed: agent, by: owner });
    }
  }
  res.status(403).json({ error: 'only the owner named on the policy can resume this agent' });
});
// the shop also serves only verified agents, and refuses one its insurer has paused
app.get('/shop/bread', selfGate, notPaused);

app.use(paymentMiddleware({
  'GET /cover/buy': { accepts: [{ scheme: 'exact', network: NETWORK, payTo: INSURER, price: async (ctx) => usdt((await priceFor(ctx.adapter.req.agent)).premium) }], description: 'Kuasa cover: 1 USD₮ for 7 days, claims paid in IDRX' },
  'GET /shop/bread': { accepts: [{ scheme: 'exact', network: NETWORK, payTo: SHOP, price: usdt('10000') }], description: 'A loaf of bread, 0.01 USD₮' },
}, server));

app.get('/cover/buy', async (req, res) => {
  const beneficiary = getAddress(String(req.query.beneficiary));
  const p = { premium: (await priceFor(req.agent)).premium, id: db.policies.length + 1, agent: getAddress(req.agent.address), selfAgentId: String(req.agent.agentId), beneficiary, limit: LIMIT.toString(), paid: '0', from: Date.now(), fromBlock: String(await pub.getBlockNumber()), until: Date.now() + DAYS * 86_400_000 };
  db.policies.push(p); save();
  res.json({ policy: p });
});

app.get('/shop/bread', (_req, res) => {
  res.json({ ok: true, item: 'bread', price: '0.01 USD₮' });
  setTimeout(() => sweep().catch((e) => console.log('[sweep]', e.message)), 8_000);
});

// --- the insurer watches the chain: two equal USD₮ payments from an insured agent to one shop within 10 minutes ---
const TRANSFER = parseAbiItem('event Transfer(address indexed from, address indexed to, uint256 value)');
async function sweep() {
  const head = await pub.getBlockNumber();
  for (const p of db.policies.filter((x) => x.until > Date.now()).sort((x, y) => y.id - x.id)) { // newest cover first
    const range = { fromBlock: [head - 3000n, BigInt(p.fromBlock ?? 0)].reduce((a, b) => (a > b ? a : b)), toBlock: head }; // only payments made under the policy
    const found = [];
    // mistake 1: the same payment twice to the shop within ten minutes
    const logs = await pub.getLogs({ address: USDT, event: TRANSFER, args: { from: p.agent, to: SHOP }, ...range });
    for (let i = 1; i < logs.length; i++) {
      const [a, b] = [logs[i - 1], logs[i]];
      if (b.args.value > 0n && a.args.value === b.args.value && b.blockNumber - a.blockNumber <= 600n) found.push({ kind: 'duplicate-payment', txA: a.transactionHash, txB: b.transactionHash, loss: b.args.value });
    }
    // mistake 2: a payment to an address the owner never allowed (the policy's allowlist: the shop and the insurer)
    const allowed = new Set((p.allow ?? [SHOP, INSURER]).map((x) => getAddress(x)));
    for (const l of await pub.getLogs({ address: USDT, event: TRANSFER, args: { from: p.agent }, ...range })) {
      // ponytail: Celo debits gas paid in USD₮ as a transfer to a system address (0x…Ce106A5); every address below 2^64 is protocol, not a payee
      if (BigInt(l.args.to) < 2n ** 64n) continue;
      if (!l.args.value || allowed.has(getAddress(l.args.to)) || [p.agent, p.beneficiary].map(getAddress).includes(getAddress(l.args.to))) continue; // no zero-value logs, no paying the policyholder's own wallets
      if (getAddress((await pub.getTransaction({ hash: l.transactionHash })).from) !== getAddress(p.agent)) continue; // the agent itself sent it, not someone's transferFrom
      // ponytail: capped at 0.10 USD₮ a claim, because an agent can still pay a wallet its owner secretly controls; owner attestation before payout is the upgrade
      if (l.args.value > UNAPPROVED_CAP) continue;
      found.push({ kind: 'unapproved-payee', txA: null, txB: l.transactionHash, loss: l.args.value, payee: getAddress(l.args.to) });
    }
    for (const f of found) {
      if (db.claims.some((c) => c.txB === f.txB && (c.payee ?? null) === (f.payee ?? null))) continue; // one tx can hold several transfers
      const loss = f.loss;
      if (BigInt(p.paid) + loss > BigInt(p.limit)) continue;
      const claim = { id: db.claims.length + 1, policy: p.id, kind: f.kind, txA: f.txA, txB: f.txB, ...(f.payee ? { payee: f.payee } : {}), loss: loss.toString(), at: Date.now() };
      db.claims.push(claim); save();
      console.log(`[claim ${claim.id}] ${f.kind} ${f.txB}: paying in IDRX`);
      // the agent made a mistake: stop it at the shop until its owner resumes it (24 h here)
      db.paused[getAddress(p.agent)] = { reason: f.kind, claim: claim.id, until: Date.now() + 86_400_000 }; save();
      let idrx, rate, swapTx;
      if (loss >= 1_000_000n) {
        // a claim of $1 or more is converted on Textile FX for this claim (Textile's floor is $1)
        const r = await convertToIdrx(loss);
        idrx = BigInt(r.bought); swapTx = r.hash; rate = (idrx * 1_000_000n) / BigInt(r.sold);
      } else {
        // smaller claims come out of the IDRX reserve, at the rate Textile quotes now
        rate = await idrxPerUsdt();
        idrx = (loss * rate) / 1_000_000n; // IDRX has 2 decimals
      }
      // the payout leaves the Altana claims wallet through its session key (cap 5,000 IDRX a day, IDRX only); the EOA reserve is the fallback
      const altana = process.env.VERCEL ? null : await import('./altana.mjs').catch(() => null);
      let via = 'altana', hash = altana?.altanaReady() ? await altana.payIdrx(p.beneficiary, idrx).catch((e) => console.log('[altana]', e.shortMessage ?? e.message)) : null;
      if (!hash) { via = 'reserve'; hash = await wallet.writeContract({ address: IDRX, abi: erc20Abi, functionName: 'transfer', args: [p.beneficiary, idrx] }); }
      await pub.waitForTransactionReceipt({ hash });
      Object.assign(claim, { via, payoutTx: hash, idrx: idrx.toString(), rate: rate.toString(), ...(swapTx ? { swapTx } : {}) });
      p.paid = (BigInt(p.paid) + loss).toString(); save();
      // the claim goes on the agent's public record, where other insurers and shops can read it
      const id = db.erc8004[getAddress(p.agent)];
      if (id) {
        const note = JSON.stringify({ insurer: 'Kuasa', erc8004: 10310, claim: claim.id, kind: f.kind, payoutTx: hash });
        const fb = await wallet.writeContract({ address: REPUTATION, abi: repAbi, functionName: 'giveFeedback', args: [BigInt(id), 1n, 0, 'insurance-claims', f.kind, 'https://kuasa-celo.vercel.app', `data:application/json;base64,${Buffer.from(note).toString('base64')}`, keccak256(toHex(note))] }).catch((e) => console.log('[feedback]', e.shortMessage ?? e.message));
        if (fb) { claim.feedbackTx = fb; save(); console.log(`[claim ${claim.id}] recorded on ERC-8004 #${id}: ${fb}`); }
      }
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
