// Sets the two placeholders of the Shopify app in one go:
//   node scripts/configure.mjs --host app.mirrorine.com --client-id 0123abcd...
//   APP_HOST=app.mirrorine.com SHOPIFY_API_KEY=0123abcd... node scripts/configure.mjs
// APP_HOST is the public host of the Mirrorine Worker (no https://, no path). The client id is the app's
// Client ID from the Dev Dashboard (the same value as the SHOPIFY_API_KEY secret).
// Safe to run again with new values: it rewrites the current values, not only the placeholders.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name) => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : undefined; };

let host = arg('host') || process.env.APP_HOST || '';
host = host.trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '').toLowerCase();
const clientId = (arg('client-id') || process.env.SHOPIFY_API_KEY || '').trim();

if (!host && !clientId) {
  console.error('Usage: node scripts/configure.mjs --host <host> [--client-id <id>]');
  process.exit(1);
}
if (host && !/^[a-z0-9.-]+(:\d+)?$/.test(host)) { console.error(`Not a host name: ${host}`); process.exit(1); }
if (clientId && !/^[A-Za-z0-9_-]+$/.test(clientId)) { console.error('The client id has unexpected characters.'); process.exit(1); }

function edit(rel, fn) {
  const file = join(root, rel);
  const before = readFileSync(file, 'utf8');
  const after = fn(before);
  if (after !== before) { writeFileSync(file, after); console.log(`updated ${rel}`); } else console.log(`unchanged ${rel}`);
}

edit('shopify.app.toml', (s) => {
  if (host) {
    // The App URL, the return URL and the webhook addresses, then our own entry (the first) in the network list.
    s = s.replace(/https:\/\/[^/"\s]+\/((?:api\/|v1\/)?shopify)(?=[/"])/g, `https://${host}/$1`);
    s = s.replace(/^(allowed_sources = \[ ")https:\/\/[^"]+"/m, `$1https://${host}"`);
  }
  if (clientId) s = s.replace(/^client_id = ".*"$/m, `client_id = "${clientId}"`);
  return s;
});

if (host) {
  edit('extensions/mirrorine-tryon/snippets/mirrorine-loader.liquid', (s) =>
    s.replace(/assign mirrorine_host = '[^']*'/, `assign mirrorine_host = '${host}'`));
}
