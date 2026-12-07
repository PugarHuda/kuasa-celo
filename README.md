# Kuasa on Celo

**When your AI agent pays twice, its insurance pays you back, in rupiah.**

Agents now spend real money on their own, and they get things wrong: they pay twice, or they pay the wrong shop. Nobody carries that loss today. Kuasa is an insurer for agents on Celo mainnet:

- **Only agents a real person stands behind can buy cover.** Every request carries a Self Agent ID signature; Kuasa checks on-chain that a verified human (18+) is behind the agent. An agent without one is refused before it pays anything.
- **Cover is paid per request over x402**, in USD₮. Kuasa runs its own x402 facilitator, so each settlement is a Celo transaction carrying the event's attribution tag.
- **Claims are paid in IDRX**, Indonesia's rupiah stablecoin, from a claims reserve that Kuasa converts from USD₮ on **Textile FX** (RFQ v2).
- **The insurer watches the chain.** Two kinds of mistake are covered: the same USD₮ amount paid to the shop twice within ten minutes, and a payment the agent sends to an address outside the policy's allowlist (capped at 0.10 USD₮ a claim). Kuasa finds them in the USD₮ transfer logs and pays the policy's beneficiary, with no claim form.
- **Self Agent ID also sets the price.** `GET /cover/quote` shows the premium and every factor: how many agents the person behind it runs, a sanctions check if disclosed, and the agent's claims history (×1.5 per paid claim). The x402 price is computed per request from the same function.
- **A mistake stops the agent.** After a claim the agent is paused at the shop (403) until its owner signs `Kuasa: resume <agent>`; with three or more claims on its ERC-8004 record the shop refuses it outright (agent #295 now has four).
- **Ask before paying.** `GET /check` (or MCP `kuasa_check_payment`) tells an agent whether a payment would be a mistake, before it is made.
- **A claims record others can read.** The shopping agent has its own ERC-8004 identity (#10314); Kuasa writes each paid claim to the ERC-8004 Reputation Registry against it.
- **Claims of $1 or more** are converted on Textile FX for that claim; smaller ones come out of the IDRX reserve at Textile's quoted rate.

It is the Celo version of [Kuasa Cover](https://github.com/PugarHuda/kuasa), first built on Concordium. The idea carries over; this code was written for this hackathon, from 7 Dec 2026.

## On Celo mainnet

| What | Where |
|---|---|
| Kuasa's agent, ERC-8004 #10310 (Identity Registry `0x8004A169…a432`) | wallet `0x46Fd29A2fF04AC7cD49f8ffebed296052e4C1a56`, [registration tx](https://celoscan.io/tx/0xbb087b907f3f847b651fa86fca64ec6d2e1f49a67f39bab0767add3c12086aae) (tag `celo_d466f29d6df4`, checked with `verifyTx`) |
| The shopping agent, Self Agent ID #295 (registry `0xaC3DF9AB…5944`), proven 18+ from a passport in the Self app | agent `0xA65E861b074c512Eb6EcDB328465fbB100c7072A` |
| Demo shop | `0x15ac67F37c196b593922187e352dd5D4B6E6082B` |

The run's transactions are listed in [EVIDENCE.md](EVIDENCE.md). Demo video: [kuasa-celo.vercel.app/demo.mp4](https://kuasa-celo.vercel.app/demo.mp4). Live app: [kuasa-celo.vercel.app](https://kuasa-celo.vercel.app).

## Try it

- Live app: https://kuasa-celo.vercel.app (the Self gate button; claims with their proof at /claims.html)
- Owners: https://kuasa-celo.vercel.app/owner.html (your insured agents, their claims and ERC-8004 record, paused or not, and a wallet-signed resume)
- Before paying: https://kuasa-celo.vercel.app/check?agent=0xA65E861b074c512Eb6EcDB328465fbB100c7072A&to=0x79C3aE79B73335Fcb01D1aF9B0E0a49f3C85ECE3&amount=10000
- From your own Claude: `claude mcp add --transport http kuasa https://kuasa-celo.vercel.app/mcp`, then ask it about Kuasa's claims, an agent's ERC-8004 claims record, or to try the gate.

## How it works

```
shopping agent (Self Agent ID #295)
   │  GET /cover/buy   + Self Agent ID signature
   ▼
Kuasa ── Self gate: verified human, 18+?  no → 401, nothing paid
   │     yes → 402: pay 0.02 USD₮ over x402 → Kuasa's facilitator settles (tagged) → policy
   │
   │  the agent shops over x402 at the demo shop … and pays twice
   ▼
Kuasa sweep: two equal USD₮ transfers agent → shop within 600 blocks,
             or a transfer the agent sent to an address outside the allowlist
   → claim → IDRX to the beneficiary (rate from Textile FX; Altana session key when granted)
   → agent paused; claim written to its ERC-8004 record → next premium higher, shop limits it
```

| File | |
|---|---|
| `src/chain.mjs` | the one place the wallet client is built: `withAttribution('celo_d466f29d6df4')` tags every transaction |
| `src/register-8004.mjs` | ERC-8004 registration from the agent's own wallet |
| `src/server.mjs` | Self Agent ID gate, x402 seller and local facilitator, demo shop, the sweep (duplicate and unapproved-payee claims), IDRX payout, `/check`, `/mcp` |
| `src/textile.mjs` | Textile FX RFQ v2, keyless: EIP-712 `TakerControl` proof, approve, `transactions.swap`, submit |
| `src/agent.mjs` | the shopping agent: Self Agent ID signatures on every request, x402 payments under a spend cap |
| `src/demo.mjs` | the whole story, step by step |
| `src/reputation.mjs` | the shopping agent's ERC-8004 identity, and Kuasa's claims feedback on the Reputation Registry |
| `src/owner.mjs` | the owner resumes a paused agent with a signed message |
| `src/altana.mjs` | claims payouts from an Altana smart agentic wallet under a session key: grant, pay, revoke |
| `src/vault-signin.mjs` | the agent signs in to the policyholder portal through Agent Vault, never seeing the password |

## Run it

```bash
npm install
echo "AGENT_KEY=0x…" > .env; echo "SHOP_KEY=0x…" >> .env
node src/register-8004.mjs                       # once
node src/server.mjs                              # Kuasa on :4402
node src/demo.mjs <beneficiary address>          # reserve, fund, cover, shop twice, claim
curl localhost:4402/policies                     # policies, claims, refusals
```

The shopping agent's key comes from its Self Agent ID registration (`.self/agent.json`): `requestRegistration({ mode: 'wallet-free', network: 'mainnet', disclosures: { minimumAge: 18 } })` prints a QR for the Self app.

## Tracks

- **Self Agent ID: Verified Agent Payments.** Self Agent ID decides which agents Kuasa serves: only an agent with a fresh human proof (18+) is offered cover, and only then is it asked to pay over x402.
- **Stablecoin Corridors (Textile FX).** USD₮ → IDRX on Textile FX funds the claims reserve; claims reach the policy's beneficiary in IDRX.
- **Agent Vault: Online & Onchain Checkouts.** The shopping agent signs in to Kuasa's policyholder portal (`/portal`, a plain username and password page) through Agent Vault: it fills the form with mock tokens and the vault's proxy types the real password, which the agent never sees (`src/vault-signin.mjs`). It pays on-chain over x402 under a spend cap.

- **Altana Smart Agentic Wallets.** Claims payouts from an Altana smart agentic wallet (`0x79C3aE79B73335Fcb01D1aF9B0E0a49f3C85ECE3`, EIP-7702) under a session key the operator grants: allowlist = the IDRX contract only, cap = 5,000 IDRX per day, expiry = 30 days (`src/altana.mjs`). A claim was paid through the session key; a second payment past the cap was refused by Altana (`ExceededSpendLimit`); the key was revoked in one transaction. The sweep pays claims through the session key whenever one is granted; after the revoke, Altana refused the old key on claim 3. See EVIDENCE.md.

## Honest status

Built and run on 7 Dec 2026. Every wallet in the run is ours (listed on the live page); no outside user has bought cover yet. The x402 payments, the Textile swap, the claims and the reputation record are real mainnet transactions (EVIDENCE.md). Five claims were paid: four are valid, and claim 4 was our own false positive (Celo debits USD₮ gas as a transfer to a system address); it is marked void on /claims.html and revoked on ERC-8004. The sweep runs on our machine (`node src/server.mjs`), not on Vercel: the live app serves the gate, x402, the records and `/check`, and claims are paid while the sweep is running.

## Ask before paying

`GET /check?agent=&to=&amount=` and the MCP tool `kuasa_check_payment` tell an agent, before it pays, whether the payment would be a mistake Kuasa covers (the same amount to the same address within ten minutes, or a payee outside the policy allowlist). Read-only, from Celo mainnet.

## Roadmap

- **More kinds of mistake.** Done: a payment to an address outside the policy's allowlist (claim 5). It counts only payments the agent itself sent, never to the agent's or the beneficiary's own wallet, and pays at most 0.10 USD₮ a claim, because an agent could still pay a wallet its owner secretly controls (owner attestation before payout is the fix). Next: an allowlist the owner signs per policy, a payment above a per-order cap, a refund that never came. The first Kuasa, on Concordium, already covers these.
- **A market of insurers.** Several insurers quoting the same cover, each posting a bond that anyone can slash when an approved claim stays unpaid (built on Concordium; to port).
- **Shops that read the record.** The demo shop already refuses an agent with three or more claims on its ERC-8004 record; the same check is a few lines in any x402 seller.
- **The sweep as a hosted job**, so claims are paid without our machine on.
- **A fresh Altana session.** The sweep already pays every claim through the Altana session key when one is granted (`payIdrx` in `src/altana.mjs`), and falls back to the reserve wallet otherwise. Ours was revoked on purpose, and claim 3 shows the revoke holding: Altana refused the old key and the claim was paid from the reserve. A new grant needs about 11 CELO for Altana's key registration.
- **Local currencies beyond IDRX**: cNGN, wBRL and the other Textile corridors, chosen from the policyholder's country.

