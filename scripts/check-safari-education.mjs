import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fieldNotes,noteAt} from '../parent-pwa/dinosaurs/field-notes.js';
import {flightChapters,flightDuration} from '../parent-pwa/dinosaurs/island-continuous-flight.js';
import {landingDuration} from '../parent-pwa/dinosaurs/island-reel-landing.js';
import {animatedModels} from '../parent-pwa/dinosaurs/animated-models.js';
const chapters=[...flightChapters(),{id:'gate',name:'Saurian Safari front gate',start:flightDuration}];
const duration=flightDuration+landingDuration;
const expected=Object.values(fieldNotes).flat(2);
const seen=[];
for(let tick=0;tick<=duration*10;tick++){
  const t=tick/10;
  const i=chapters.findLastIndex(c=>c.start<=t);
  const note=noteAt(chapters,i,t,duration);
  assert.equal(note.title,chapters[i].name);
  if(seen.at(-1)!==note.text)seen.push(note.text);
}
assert.deepEqual(seen,expected);
if(process.argv[2]){
  const log=JSON.parse(await readFile(process.argv[2],'utf8'));
  const route=log.slice(log.findIndex(r=>r[2]===expected[0]));
  assert.deepEqual(route.map(r=>r[2]),expected);
  for(const [i,[ms,,text,top,bottom,width,height]] of route.entries()){
    assert.ok(top>0&&bottom<=height&&width>0,text);
    if(i+1<route.length)assert.ok(route[i+1][0]-ms>5000,text);
  }
  console.log('Device showed all prompts and responses within the viewport.');
}
const [facts,data]=await Promise.all(['tour-fossils','collections'].map(async name=>
 JSON.parse(await readFile(new URL('../parent-pwa/dinosaurs/'+name+'.json',import.meta.url),'utf8'))));
const collections=new Map(data.collections.map(c=>[c.id,c]));
const names=new Set(animatedModels.map(m=>m.taxon));
for(const [name,record] of Object.entries(facts)){
  const site=collections.get(record.example.id);
  assert.ok(names.has(name));
  assert.equal(site.name,record.example.name);
  assert.ok(site.occurrences.some(o=>o.id===record.example.occurrence&&
    [o.taxon,o.genus].some(s=>s?.toLowerCase()===name.toLowerCase())),name);
}
assert.equal(facts.Brachiosaurus.example.occurrence,632806);
console.log({chapters:chapters.length,cards:seen.length,matched:Object.keys(facts).length,
  noCollection:[...names].filter(n=>!facts[n])});
