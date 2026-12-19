const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { launchHeadlessCdp, waitForCondition } = require('./test-helpers.cjs');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const siteDir = path.join(ROOT, 'site');
const siteIndexPath = path.join(siteDir, 'index.html');
const html = fs.readFileSync(siteIndexPath, 'utf8');

function checkCssBraceBalance(documentHtml) {
  const styleMatches = [...documentHtml.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)];
  assert(styleMatches.length > 0, 'site must contain at least one <style> block');

  for (const match of styleMatches) {
    const stripped = match[1]
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"/g, '""');
    let depth = 0;
    for (let i = 0; i < stripped.length; i++) {
      if (stripped[i] === '{') depth++;
      else if (stripped[i] === '}') depth--;
      assert(depth >= 0, `CSS has unexpected closing brace at index ${i}`);
    }
    assert.strictEqual(depth, 0, `CSS has unclosed brace(s) (final depth=${depth})`);
  }
}

async function runSiteTests() {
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
  assert(/\.footer-meta\s+a\s*\{[\s\S]*text-decoration:\s*underline/.test(html), 'footer inline links must have underline styling');

  // Verify JSON-LD parses cleanly and includes Sisstem88 publisher/author URL
  const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/i);
  assert(ldMatch, 'site must include JSON-LD script block');
  const ldJson = JSON.parse(ldMatch[1]);
  assert.strictEqual(ldJson['@type'], 'SoftwareApplication');
  assert.strictEqual(ldJson.author?.url, 'https://github.com/Sisstem88');
  assert.strictEqual(ldJson.publisher?.name, 'Sisstem88');

  // Verify CSS brace balance
  checkCssBraceBalance(html);

  // Verify self-hosted fonts, favicon, preview image & OG image exist on disk
  const requiredAssets = [
    path.join(siteDir, 'favicon.png'),
    path.join(siteDir, 'og-image.png'),
    path.join(siteDir, 'assets', 'apogee-preview.png'),
    path.join(siteDir, 'fonts', 'inter-400.woff2'),
    path.join(siteDir, 'fonts', 'jetbrains-mono-400.woff2'),
    path.join(siteDir, 'fonts', 'space-grotesk-700.woff2')
  ];
  for (const assetPath of requiredAssets) {
    assert(fs.existsSync(assetPath), `missing required site asset: ${path.relative(ROOT, assetPath)}`);
    assert(fs.statSync(assetPath).size > 0, `site asset must be non-empty: ${path.relative(ROOT, assetPath)}`);
  }
  assert(fs.statSync(path.join(siteDir, 'og-image.png')).size > 10000, 'site/og-image.png must exist');

  const cipherTags = html.match(/<h[12][^>]*data-cipher=[^>]*>/g) || [];
  assert(cipherTags.length >= 4, 'expected 4 cipher headings');
  for (const tag of cipherTags) {
    assert(/aria-label="/.test(tag), `cipher heading missing aria-label: ${tag}`);
  }

  // Verify site renders cleanly in headless Chromium without console errors or runtime exceptions
  const session = await launchHeadlessCdp({ port: 9339, profilePrefix: 'chrome-site-profile' });
  const { cleanup, send, evalScript, consoleErrors, runtimeExceptions } = session;
  try {
    await send('Page.navigate', { url: `file://${siteIndexPath}` });
    await waitForCondition(evalScript, 'document.readyState === "complete" && !!document.getElementById("hero-title")', 10000);

    const layoutCheck = await evalScript(`(() => {
      const hero = document.getElementById('hero-title');
      const footer = document.querySelector('.site-footer');
      const footerLink = document.querySelector('.footer-meta a');
      const heroRect = hero ? hero.getBoundingClientRect() : null;
      const footerRect = footer ? footer.getBoundingClientRect() : null;
      const linkStyle = footerLink ? getComputedStyle(footerLink) : null;
      const secondaryStyle = document.querySelector('.secondary-link') ? getComputedStyle(document.querySelector('.secondary-link')) : null;
      return {
        heroWidth: heroRect ? heroRect.width : 0,
        heroHeight: heroRect ? heroRect.height : 0,
        footerHeight: footerRect ? footerRect.height : 0,
        footerLinkDecoration: linkStyle ? linkStyle.textDecorationLine : '',
        secondaryLinkFontSize: secondaryStyle ? secondaryStyle.fontSize : ''
      };
    })()`);

    assert(layoutCheck.heroWidth > 0 && layoutCheck.heroHeight > 0, 'hero title must render with non-zero size');
    assert(layoutCheck.footerHeight > 0, 'footer must render with non-zero height');
    assert(layoutCheck.footerLinkDecoration.includes('underline'), `footer link must be underlined, got: ${layoutCheck.footerLinkDecoration}`);
    assert.strictEqual(layoutCheck.secondaryLinkFontSize, '13px', 'secondary-link CSS rule after media query must apply cleanly');

    const allErrors = [...consoleErrors, ...runtimeExceptions];
    assert.deepStrictEqual(allErrors, [], `Site rendered with browser errors: ${allErrors.join('; ')}`);
  } finally {
    cleanup();
  }

  console.log('✅ PASS: Apogee site privacy, SEO, CSS, assets & headless Chromium rendering checks');
}

runSiteTests().catch((err) => {
  console.error('❌ Site test failed:', err);
  process.exit(1);
});
