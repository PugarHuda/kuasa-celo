# Evidence: Kuasa on Celo mainnet

Every row is a Celo mainnet transaction. "Tag" is what `verifyTx` from `@celo/attribution-tags` reads back from the transaction itself.

| Step | Transaction | Status | Tag |
|---|---|---|---|
| ERC-8004 registration of Kuasa's agent (#10310) | [0xbb087b90…](https://celoscan.io/tx/0xbb087b907f3f847b651fa86fca64ec6d2e1f49a67f39bab0767add3c12086aae) | success | celo_d466f29d6df4 |
| Textile FX RFQ swap, 1 USD₮ → 18,570.88 IDRX (claims reserve) | [0xac989f90…](https://celoscan.io/tx/0xac989f90c681400d9787c91fb4e7947a544ccc03e12c003353d5762f5e7e4a38) | success | celo_d466f29d6df4 |
| Kuasa funds the shopping agent (0.30 USD₮) | [0xa2438706…](https://celoscan.io/tx/0xa2438706e1af94aedaca3b45ca76f5de34361d677c024fe048f6c01fcb6d8d60) | success | celo_d466f29d6df4 |
| x402 settlement by Kuasa's own facilitator: a test loaf (before any policy) | [0xf1ec2e05…](https://celoscan.io/tx/0xf1ec2e054c47432438bbc33e39d6eaa0cf49d1c78bc888d4a2e5820ce90d4d9d) | success | celo_d466f29d6df4 |
| Top-up of the shopping agent (0.10 USD₮) | [0xeaa5552d…](https://celoscan.io/tx/0xeaa5552da7ded3afc60b4e4e18cc9b4e0e2f53a56e4b83cd0a697c79af7f7de5) | success | celo_d466f29d6df4 |
| x402 premium: Self Agent ID #295 buys policy 1 (0.02 USD₮) | [0x688806d8…](https://celoscan.io/tx/0x688806d8611ee87bdbdb5c307b93a97fceefbdbde154b08f80a863a051566803) | success | celo_d466f29d6df4 |
| x402: the agent pays for a loaf (0.10 USD₮) | [0x2df614c1…](https://celoscan.io/tx/0x2df614c14a646550408f5656574b9d9aebbbfecca3647be60a35c02eebe99cc6) | success | celo_d466f29d6df4 |
| x402: the agent pays for the same loaf again (the mistake) | [0x3835e4bc…](https://celoscan.io/tx/0x3835e4bc12ae67b5d7f4f5f3f7538e515505be83049a71564a1318788fcf071f) | success | celo_d466f29d6df4 |
| Claim 1 paid in IDRX (1,852.58) to the policy's beneficiary, found by Kuasa's sweep | [0xbc810eeb…](https://celoscan.io/tx/0xbc810eeb8cdd901ef35e89fa8b05a1ae82462b5ec2789b5862dee1f42585b13d) | success | celo_d466f29d6df4 |
| x402 premium on the public app (kuasa-celo.vercel.app), Self Agent ID #295, settled by the deployed facilitator | [0x0262e740…](https://celoscan.io/tx/0x0262e740ae974ee6a0743a3be1b8a52b0f5f17b43bc01b8f81d19e66ee88b34a) | success | celo_d466f29d6df4 |
| Shop returns 0.25 USD₮ to the agent (closed loop; gas in USD₮) | [0xdfdfce89…](https://celoscan.io/tx/0xdfdfce891f30b28edcf3153344f6f2ed24d3d5f18acf5d9ee42233a1ea1a310b) | success | celo_d466f29d6df4 |
| Round 2: risk-priced premium 0.03 USD₮ (×1.5 for one past claim), policy 2 | [0x72b12170…](https://celoscan.io/tx/0x72b121708983e4c8d0d2a546ed83f4b4e26d84a1d7a2d3821c4725fee7424da1) | success | celo_d466f29d6df4 |
| Round 2: a loaf (0.10 USD₮) | [0x4d02da98…](https://celoscan.io/tx/0x4d02da98b5ce077e3f03faeba88f3716ab55a8aa86c5f5aeb2bdbe634723e90b) | success | celo_d466f29d6df4 |
| Round 2: the same loaf again | [0xe559313c…](https://celoscan.io/tx/0xe559313cfda22faeaf1e3794afb8c038ed6b00c7cb94b057255f969176aaf41a) | success | celo_d466f29d6df4 |
| Claim 2 paid, 1,849.87 IDRX; the agent is then paused at the shop (a third loaf is refused, 403) until its owner signs to resume it | [0x3a14bc50…](https://celoscan.io/tx/0x3a14bc504b48607f324afce033356eda99385e5a47b4a67209b956995b570c57) | success | celo_d466f29d6df4 |
| The shopping agent registers its own ERC-8004 identity (#10314), gas in USD₮ | [0x938e4037…](https://celoscan.io/tx/0x938e4037667d566933dc1c735d0e0e4e4546e777d03cf298880e7a87430eca72) | success | celo_d466f29d6df4 |
| Kuasa writes the agent's claims record to the ERC-8004 Reputation Registry (2 claims paid, tag insurance-claims) | [0x3fb6a00b…](https://celoscan.io/tx/0x3fb6a00b0002c8fe9f6dd5a5f6f3b96559ec4f717635589811313c058cd81ffd) | success | celo_d466f29d6df4 |
| A paid call on buy (Reddit search, 0.005 USD₮ over x402 v1, settled by buy's gateway; untagged, as x402 payments are) | [0xd638e9f6…](https://celoscan.io/tx/0xd638e9f6a4e60b4b042f8bc5be56da33bf79c4f63766e897d77e2283b5f00a2a) | success | none |
| Altana: the operator grants the claims session key (allowlist IDRX, 5,000 IDRX/day, 30 days) and registers it in the KeyStore | [0x2a02c67d…](https://celoscan.io/tx/0x2a02c67d1473aaf1b5f9bdd532eb1067bb665fe91b24dca732aebb3b24cac509) | success | none |
| Altana: a claim paid through the session key, 1,000 IDRX to the agent's owner | [0xd97e3ccd…](https://celoscan.io/tx/0xd97e3ccd28692c4fcd24b9452e0d7370d4a11d936c4f6e7688a9647188f70722) | success | altana, celo_d466f29d6df4 |
| Altana: the operator revokes the session key in one transaction (a payment past the cap had been refused: ExceededSpendLimit) | [0xa70a2c83…](https://celoscan.io/tx/0xa70a2c83ec8b8b06368e99a6e1c0f0d5be13a81b9878aecf76f872096935ceb8) | success | none |
| x402 premium, round 3: agent #295 pays 0.04 USD₮ (2 claims on its ERC-8004 record doubled the price), policy 3 | [0xf006b124…](https://celoscan.io/tx/0xf006b1245cd785854d658c081de84d9fcf1bd6b9f8d6a419b1a60fb1a9651867) | success | celo_d466f29d6df4 |
| x402: a loaf (0.01 USD₮), round 3 | [0xd3445011…](https://celoscan.io/tx/0xd34450118fdc0ffd9bc7c4c31fcd3b3b2d34f3c69ddf9894fd7bf1fa4a9f8785) | success | celo_d466f29d6df4 |
| x402: the same loaf again (the mistake), round 3 | [0xf016f4c1…](https://celoscan.io/tx/0xf016f4c1f13194ba4269231d71ec89e530944fb578fbf6038e8cd91869e0ccd2) | success | celo_d466f29d6df4 |
| Claim 3 paid in IDRX (185.36) by the sweep; the revoked Altana key was refused first ("Key hash … is unknown"), so it fell back to the reserve | [0x740a2c1a…](https://celoscan.io/tx/0x740a2c1addb35a89b68f5f5139bf8a8fcae302ff275583ffaa001a987e9efdf9) | success | celo_d466f29d6df4 |
| Claim 3 on agent #10314 ERC-8004 reputation, written by the sweep; the shop now refuses the agent (403, 3 claims) | [0xbe2f848b…](https://celoscan.io/tx/0xbe2f848bffd315e6a7005a0bd2df4a762727300baedacc950ae697b83b6dc2cf) | success | celo_d466f29d6df4 |
| Mistake 2: the insured agent sends 0.004 USD₮ to an address its owner never allowed (our Altana wallet standing in for an unknown merchant) | [0x8c4d97df…](https://celoscan.io/tx/0x8c4d97df9c657f31f2de2d55c319a6cad287e610a4bc186654c91278e2d5a86d) | success | celo_d466f29d6df4 |
| Claim 4, VOID: a false positive (the gas the agent paid in USD₮ is debited as a transfer to a Celo system address); 23.56 IDRX paid before the fix | [0x6710e871…](https://celoscan.io/tx/0x6710e871852f4cdce95270951e316d9c45751e346d45d2b97aecc39ede482dd9) | success | celo_d466f29d6df4 |
| Claim 4 written to the ERC-8004 record (later revoked) | [0x6c9a48fa…](https://celoscan.io/tx/0x6c9a48fa10885c5d9b6f4f1a6525638569b815313933d9a5f668b72c1b1c5cfd) | success | celo_d466f29d6df4 |
| Kuasa revokes claim 4 on the agent ERC-8004 record (revokeFeedback, index 3) | [0x4bec84f1…](https://celoscan.io/tx/0x4bec84f12a1e7a460a44873e2c21121a6170345ee804dd0435f310824844a92c) | success | celo_d466f29d6df4 |
| Claim 5 paid in IDRX (73.85) for the unapproved payment, found by the sweep | [0x2b8a1ebb…](https://celoscan.io/tx/0x2b8a1ebb2959a3c9fe8329f213d2c2664cf092701968c72f07850e15efe2bbb6) | success | celo_d466f29d6df4 |
| Claim 5 on the agent ERC-8004 record (tag2 unapproved-payee) | [0x1378a33d…](https://celoscan.io/tx/0x1378a33dcb26b9672fee89f23e7274cb7247727deaab484e4f3a17e39b86773c) | success | celo_d466f29d6df4 |

Agents: Kuasa (ERC-8004 #10310) `0x46Fd29A2fF04AC7cD49f8ffebed296052e4C1a56`; shopping agent (Self Agent ID #295) `0xA65E861b074c512Eb6EcDB328465fbB100c7072A`; demo shop `0x15ac67F37c196b593922187e352dd5D4B6E6082B`.

Gas: from the top-up on, Kuasa pays gas in USD₮ through Celo's fee-currency adapter, so its agent needs no CELO.
