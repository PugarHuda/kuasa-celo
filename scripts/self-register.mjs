// Registers the shopping agent with Self Agent ID on Celo mainnet: prints the link to open in the Self app, waits, saves the key locally.
import { writeFileSync } from 'node:fs';
import { requestRegistration } from '@selfxyz/agent-sdk';
const session = await requestRegistration({ mode: 'wallet-free', network: 'mainnet', disclosures: { minimumAge: 18 } });
console.log('DEEPLINK', session.deepLink);
console.log('SCAN', session.scanUrl ?? session.qrUrl ?? '');
writeFileSync('.self/session-link.txt', `${session.deepLink}\n${session.scanUrl ?? ''}\n`);
const done = await session.waitForCompletion();
console.log('DONE', JSON.stringify(done, (_, v) => (typeof v === 'bigint' ? v.toString() : v)));
const key = await session.exportKey();
writeFileSync('.self/agent.json', JSON.stringify({ ...done, privateKey: key }, (_, v) => (typeof v === 'bigint' ? v.toString() : v)));
console.log('saved .self/agent.json');
