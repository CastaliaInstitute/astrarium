import { readFile, writeFile } from 'node:fs/promises';
import { animatedModels } from '../parent-pwa/dinosaurs/animated-models.js';

const input=new URL('../parent-pwa/dinosaurs/collections.json',import.meta.url);
const {collections}=JSON.parse(await readFile(input,'utf8'));
const records=new Map();
const models=new Map(animatedModels.map(model=>[model.taxon.toLowerCase(),model.taxon]));
for(const site of collections){
  for(const occurrence of site.occurrences){
    const name=occurrence.taxon?.toLowerCase();
    const genus=occurrence.genus?.toLowerCase();
    for(const term of new Set([name,genus])){
      if(!models.has(term))continue;
      if(!records.has(term))records.set(term,{sites:new Set()});
      const record=records.get(term);
      record.sites.add(site.id);
      // Keep one traceable match. Collection bounds can be much broader
      // than an animal's actual time range.
      if(!record.example || (term==='brachiosaurus' && site.id===22648)){
        record.example={id:site.id,name:site.name,region:site.region,country:site.country,
          occurrence:occurrence.id,formation:site.formation};
      }
    }
  }
}
const facts=Object.fromEntries([...records].map(([term,record])=>[models.get(term),{
  sites:record.sites.size,
  example:record.example,
}]));
await writeFile(new URL('../parent-pwa/dinosaurs/tour-fossils.json',import.meta.url),JSON.stringify(facts)+'\n');
