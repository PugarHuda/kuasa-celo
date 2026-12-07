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
| x402 premium on the public app (kuasa-celo.vercel.app): Self Agent ID #295 buys policy 2, settled by the deployed facilitator | [0x0262e740…](https://celoscan.io/tx/0x0262e740ae974ee6a0743a3be1b8a52b0f5f17b43bc01b8f81d19e66ee88b34a) | success | celo_d466f29d6df4 |

Agents: Kuasa (ERC-8004 #10310) `0x46Fd29A2fF04AC7cD49f8ffebed296052e4C1a56`; shopping agent (Self Agent ID #295) `0xA65E861b074c512Eb6EcDB328465fbB100c7072A`; demo shop `0x15ac67F37c196b593922187e352dd5D4B6E6082B`.

Gas: from the top-up on, Kuasa pays gas in USD₮ through Celo's fee-currency adapter, so its agent needs no CELO.
