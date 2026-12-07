// The shopping agent signs in to Kuasa's policyholder portal through Agent Vault (Self Labs) to read its policies:
// it fills the form with mock tokens, and Agent Vault's proxy types the real username and password, which the agent
// never sees. Needs SELF_AGENT_PAY_API_KEY, SELF_AGENT_PAY_PROXY_URL, SELF_AGENT_PAY_API_URL (in .env).
import { readFileSync } from 'node:fs';

for (const line of readFileSync(new URL('../.env', import.meta.url), 'utf8').split(/\r?\n/)) {
  const m = /^(SELF_AGENT_PAY_[A-Z_]+)=(.+)$/.exec(line);
  if (m) process.env[m[1]] ??= m[2];
}
// Node 26's built-in WebSocket dropped the proxy connection here; the SDK falls back to the ws package without it
delete globalThis.WebSocket;
const { chromium, tokensForUrl } = await import('@agentvault/playwright');

const PORTAL = process.env.KUASA_PORTAL ?? 'https://kuasa-celo.vercel.app/portal';
const { logins } = await tokensForUrl(PORTAL);
const login = logins[0];
if (!login) throw new Error('no vault login for the portal: add one on Agent Vault > Logins');
console.log('vault login', login.label ?? login.website, '-> username token', login.tokens.username, '(a mock token, not the real value)');

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.goto(PORTAL);
  await page.fill('#username', login.tokens.username); // mock tokens: the proxy types the real values
  await page.fill('#password', login.tokens.password);
  await page.click('#signin');
  await page.waitForSelector('#signed-in, #error', { timeout: 30_000 });
  const signedIn = await page.locator('#signed-in').count();
  console.log(signedIn ? 'signed in through Agent Vault: the portal shows "Welcome back" and the policies' : 'sign-in failed');
} finally {
  await browser.close(); // the free plan allows two sessions at a time: never leave one open
}
