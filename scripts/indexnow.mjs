// Pings IndexNow (Bing, Yandex, ...) with every URL in the built sitemap.
// Never fails the deploy: logs the HTTP status and exits 0.
// Usage: node scripts/indexnow.mjs [--dry-run]
import { readFileSync } from 'node:fs';

const host = 'www.moshakha.com';
const key = 'ea61e45e62fa8b9b8ae4a6b3d83eba02';
const urlList = [...readFileSync('dist/sitemap-0.xml', 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)]
  .map((m) => m[1])
  .slice(0, 10000);
const payload = { host, key, keyLocation: `https://${host}/${key}.txt`, urlList };

if (process.argv.includes('--dry-run')) {
  console.log({ host, keyLocation: payload.keyLocation, urls: urlList.length, first3: urlList.slice(0, 3) });
} else {
  try {
    const res = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify(payload),
    });
    console.log(`IndexNow responded HTTP ${res.status} for ${urlList.length} URLs`);
  } catch (err) {
    console.log(`IndexNow ping failed: ${err.message}`);
  }
}
