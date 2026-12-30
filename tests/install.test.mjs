import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

test('Android install files stay inside the Pages app and provide both launcher icon sizes', () => {
  const root = new URL('https://pouria-mousavi.github.io/flashcards/');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  // Vite prefixes public assets with the Pages base path during the build.
  const href = html.match(/<link rel="manifest" href="\/([^"]+)"/)?.[1];
  assert.ok(href, 'Missing app manifest link');
  const url = new URL(href, root);
  const file = resource => {
    assert.ok(resource.href.startsWith(root.href), resource.href);
    return readFileSync(new URL('../public/' + resource.pathname.slice(root.pathname.length), import.meta.url));
  };
  const manifest = JSON.parse(file(url).toString('utf8'));
  assert.ok(manifest.name && manifest.short_name);
  assert.equal(manifest.display, 'standalone');
  assert.equal(new URL(manifest.start_url, url).href, root.href);
  assert.equal(new URL(manifest.scope, url).href, root.href);
  for (const size of [192, 512]) {
    const icon = manifest.icons.find(i => i.sizes === size + 'x' + size && i.type === 'image/png');
    assert.ok(icon, 'Missing ' + size + 'px icon');
    const png = file(new URL(icon.src, url));
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.equal(png.readUInt32BE(16), size);
    assert.equal(png.readUInt32BE(20), size);
  }
});
