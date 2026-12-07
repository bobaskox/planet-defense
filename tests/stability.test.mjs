import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
test('all scripts parse and static DOM references exist',()=>{
 for(const m of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))new Script(m[1]);
 const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(ids).size,ids.length);
 for(const m of html.matchAll(/getElementById\(['"]([^'"]+)['"]\)/g))assert.ok(ids.includes(m[1]),m[1]);
});
test('atomic save pair, legacy migration, quota failure and recovery',()=>{
 const helper=html.slice(html.indexOf('const savePairKey='),html.indexOf('const saveTabId'));
 const setup="const researchKey='research',checkpointKey='checkpoint';const map=new Map();let fail=false;const localStorage={getItem:k=>map.get(k)??null,setItem:(k,v)=>{if(fail&&k===savePairKey)throw Error('quota');map.set(k,v)}};const parseResearchProfile=r=>{try{const p=JSON.parse(r);return p?.version===1&&Number.isInteger(p.balance)?p:null}catch(e){return null}};";
 const run=new Function('assert',setup+helper+`
 const r=b=>JSON.stringify({version:1,balance:b}),c=w=>JSON.stringify({version:22,phase:'next',wave:w});
 map.set(researchKey,r(10));map.set(checkpointKey,c(1));assert.equal(readSavePair().research,r(10));
 beginSaveTransaction();updateSavePair('research',r(15));updateSavePair('checkpoint',c(2));assert.equal(map.has(savePairKey),false);flushSaveTransaction();assert.equal(readSavePair().research,r(15));assert.equal(readSavePair().checkpoint,c(2));
 const oldBackup=map.get(saveBackupKey);updateSavePair('checkpoint',c(2));assert.equal(map.get(saveBackupKey),oldBackup);
 beginSaveTransaction();updateSavePair('research',r(20));updateSavePair('checkpoint',c(3));fail=true;assert.throws(flushSaveTransaction,/quota/);fail=false;assert.equal(readSavePair().research,r(15));assert.equal(readSavePair().checkpoint,c(2));
 map.set(savePairKey,'broken');assert.equal(readSavePair().research,r(15));assert.equal(readSavePair().checkpoint,c(2));assert.ok(saveRecoveryNotice);
 updateSavePair('checkpoint',null);assert.equal(readSavePair().checkpoint,null);assert.equal(readSavePair().research,r(15));
 map.set(savePairKey,'broken');map.set(saveBackupKey,'broken');assert.throws(readSavePair);assert.throws(()=>persistSavePair({version:1,research:r(99),checkpoint:null}));persistSavePair({version:1,research:r(99),checkpoint:null},true);assert.equal(readSavePair().research,r(99));
 `);run(assert);
});
