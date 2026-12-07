// The agent's owner resumes it after the insurer paused it: a signed message, no transaction.
import { readFileSync } from 'node:fs';
import { privateKeyToAccount } from 'viem/accounts';
const owner = privateKeyToAccount(readFileSync(new URL('../.env', import.meta.url), 'utf8').match(/OWNER_KEY=(0x[0-9a-fA-F]{64})/)[1]);
const agent = process.argv[2] ?? '0xA65E861b074c512Eb6EcDB328465fbB100c7072A';
const sig = await owner.signMessage({ message: `Kuasa: resume ${agent}` });
const r = await fetch(`${process.env.KUASA_URL ?? 'http://localhost:4402'}/owner/resume?agent=${agent}&sig=${sig}`);
console.log(r.status, await r.text());
