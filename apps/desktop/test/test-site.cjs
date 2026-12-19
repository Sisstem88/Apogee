const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const html = fs.readFileSync(path.join(ROOT, 'site', 'index.html'), 'utf8');

assert(!/fonts\.googleapis\.com|fonts\.gstatic\.com/.test(html), 'site must not reference Google Fonts');
assert(!/api\.github\.com/.test(html), 'site must not fetch api.github.com from the browser');
assert(/fonts\/inter-400\.woff2/.test(html), 'site must reference self-hosted inter font');
assert(/fonts\/jetbrains-mono-400\.woff2/.test(html), 'site must reference self-hosted jetbrains-mono font');
assert(/fonts\/space-grotesk-700\.woff2/.test(html), 'site must reference self-hosted space-grotesk font');
assert(/<meta name="twitter:card" content="summary_large_image" \/>/.test(html), 'site must use summary_large_image twitter card');
assert(/"@type":\s*"SoftwareApplication"/.test(html), 'site must embed SoftwareApplication JSON-LD');
assert(/<button type="button"\s+id="apogee-iso-trigger"/.test(html), 'hero icon trigger must be a native <button>');
assert(!/<div id="apogee-iso-trigger"/.test(html), 'hero icon trigger must not be a <div>');
assert(!/addEventListener\('mouseenter'/.test(html), 'cipher headings must not replay on mouseenter');
assert(/assets\/apogee-preview\.png/.test(html), 'site must display Apogee screenshot preview');
assert(fs.statSync(path.join(ROOT, 'site', 'og-image.png')).size > 10000, 'site/og-image.png must exist');

const cipherTags = html.match(/<h[12][^>]*data-cipher=[^>]*>/g) || [];
assert(cipherTags.length >= 4, 'expected 4 cipher headings');
for (const tag of cipherTags) {
  assert(/aria-label="/.test(tag), `cipher heading missing aria-label: ${tag}`);
}

console.log('✅ PASS: Apogee site privacy, SEO & accessibility checks');
