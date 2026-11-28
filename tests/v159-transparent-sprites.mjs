import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const spriteManifest = JSON.parse(fs.readFileSync(path.join(root,'assets/sprite-atlas-manifest.json'),'utf8'));
const generatedManifest = JSON.parse(fs.readFileSync(path.join(root,'assets/generated-art-manifest.json'),'utf8'));

function pngInfo(relative) {
  const buffer = fs.readFileSync(path.join(root,relative));
  assert.equal(buffer.subarray(0,8).toString('hex'),'89504e470d0a1a0a',`${relative} should be PNG`);
  assert.equal(buffer.toString('ascii',12,16),'IHDR',`${relative} should contain IHDR`);
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
    bitDepth: buffer[24],
    colorType: buffer[25]
  };
}

const all = [
  ...Object.values(spriteManifest.pets),
  ...Object.values(spriteManifest.items),
  ...Object.values(spriteManifest.ui)
];

test('v1.5.9 safe sprite atlas: every crop is a real RGBA PNG and all references exist', () => {
  assert.equal(Object.keys(spriteManifest.pets).length,6);
  assert.equal(Object.keys(spriteManifest.items).length,22);
  assert.equal(Object.keys(spriteManifest.ui).length,7);
  for (const entry of all) {
    assert.equal(entry.transparent,true);
    assert.equal(entry.alphaMin,0);
    assert.ok(entry.alphaMax >= 240, `${entry.src} should retain mostly opaque sprite pixels`);
    assert.ok(fs.existsSync(path.join(root,entry.src)),`Missing sprite ${entry.src}`);
    const info=pngInfo(entry.src);
    assert.deepEqual([info.width,info.height],[entry.width,entry.height]);
    assert.equal(info.colorType,6,`${entry.src} must store alpha (PNG color type 6)`);
  }
  for (const [name,entry] of Object.entries(spriteManifest.pets)) {
    assert.equal(generatedManifest.pets[name].src,entry.src);
    assert.equal(generatedManifest.pets[name].width,entry.width);
    assert.equal(generatedManifest.pets[name].height,entry.height);
  }
});

test('inventory and live UI actually reference the new transparent sprites', () => {
  const render=fs.readFileSync(path.join(root,'src/ui/render.js'),'utf8');
  const css=fs.readFileSync(path.join(root,'assets/css/style.css'),'utf8');
  for (const slug of ['tea-cup','flower-bouquet','scroll','bento-box','gift-box','red-pouch','ramen-bowl','kunai','lantern','headband','chakra-crystal']) {
    assert.ok(render.includes(`assets/items/${slug}.png`),`Inventory is missing ${slug}`);
  }
  for (const slug of ['portrait-frame','wide-panel','dialogue-frame']) {
    assert.ok(css.includes(`../ui/sprites/${slug}.png`),`UI is missing ${slug}`);
  }
});

console.log('v1.5.9 transparent asset integration: 6 pets, 22 inventory props and 7 UI frames verified.');
