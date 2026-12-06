import { readFile, writeFile, mkdir, copyFile, rm } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { Script } from 'node:vm';

const mobile = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const root = resolve(mobile, '..');
const out = resolve(mobile, 'www');
const require = createRequire(import.meta.url);
const phaser = require.resolve('phaser/dist/phaser.min.js');
const cdn = 'https://cdnjs.cloudflare.com/ajax/libs/phaser/3.90.0/phaser.min.js';
let html = await readFile(resolve(root, 'index.html'), 'utf8');
if (html.split(cdn).length !== 2) throw Error('Expected exactly one pinned Phaser CDN script');
html = html.replace(cdn, './vendor/phaser.min.js');
// Validate inline scripts and the local renderer before creating the native bundle.
for (const match of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)) {
  if (match[1].trim()) new Script(match[1], {filename:'index.html'});
}
new Script(await readFile(resolve(root,'phaser-renderer.js'),'utf8'), {filename:'phaser-renderer.js'});
if (/<(?:script|link|img|audio|video|source)\b[^>]*(?:src|href)\s*=\s*["']https?:\/\//i.test(html)) throw Error('Remote runtime asset in mobile bundle');
await rm(out,{recursive:true,force:true});
await mkdir(resolve(out,'vendor'),{recursive:true});
await writeFile(resolve(out,'index.html'),html);
for(const file of ['phaser-renderer.js','legacy-v4.2.html']) await copyFile(resolve(root,file),resolve(out,file));
await copyFile(phaser,resolve(out,'vendor/phaser.min.js'));
await copyFile(resolve(dirname(phaser),'../LICENSE.md'),resolve(out,'vendor/PHASER-LICENSE.md')).catch(async()=>{
  await copyFile(resolve(dirname(phaser),'../LICENSE'),resolve(out,'vendor/PHASER-LICENSE.md'));
});
console.log('Prepared offline mobile web bundle:',out);
