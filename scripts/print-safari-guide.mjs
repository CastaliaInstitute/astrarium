// Usage: node scripts/print-safari-guide.mjs <output.pdf>
import {chromium} from 'playwright';
import {fieldNotes} from '../parent-pwa/dinosaurs/field-notes.js';
import {flightChapters,flightDuration} from '../parent-pwa/dinosaurs/island-continuous-flight.js';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const guide=await readFile(new URL('../parent-pwa/dinosaurs/field-lab-guide.html',import.meta.url),'utf8');
const chapters=[...flightChapters(),{id:'gate',name:'Saurian Safari front gate',start:flightDuration}];
const show=chapter=>{
 const pairs=fieldNotes[chapter.id??'approach'];
 assert(pairs?.length);
 const stamp=Math.floor(chapter.start/60)+':'+String(chapter.start%60).padStart(2,'0');
 return '<h2>'+stamp+' &nbsp; '+chapter.name+'</h2>'+pairs.map(([q,a])=>'<p><b>'+q+'</b> '+a+'</p>').join('');
};
const supplement=`
<section><header><small>Saurian Safari &nbsp; / &nbsp; Teacher read-aloud &nbsp; / &nbsp; 1 of 2</small>
<h1>Evidence on the island</h1></header>
<aside>For the full flight, open <b>Warp</b>, select <b>Pacific approach</b> and choose <b>Warp here</b>. The trip takes about four minutes. For more discussion time use <b>Control → Pause</b>, then close the drawer. Switch field notes off in Control to lead the discussion yourself.</aside>
<p>Invite students to record one observation and one inference. Read each question before the matching explanation. Times are approximate, measured from the Pacific approach.</p>
${chapters.slice(0,5).map(show).join('')}
<footer>Teacher references &nbsp; <a href="https://www.nps.gov/subjects/fossilday/faq.htm">Dating fossils</a> · <a href="https://www.nps.gov/zion/learn/nature/another-kind-of-bigfoot.htm">Trackways</a> · <a href="https://www.nhm.ac.uk/discover/dino-directory/brachiosaurus.html">Brachiosaurus</a></footer></section>
<section><header><small>Saurian Safari &nbsp; / &nbsp; Teacher read-aloud &nbsp; / &nbsp; 2 of 2</small>
<h1>What can we conclude?</h1></header>
${chapters.slice(5).map(show).join('')}
<aside><b>Debrief</b> &nbsp; Ask partners to exchange notes. Can each partner identify the evidence behind the other person’s inference? Ask for a second possible explanation. Then open <b>Science → Field lab</b> for the three investigations on page 1.</aside>
<footer>Teacher references &nbsp; <a href="https://www.nps.gov/subjects/fossils/dinosaurs-in-the-fossil-record.htm">Fossil preservation and transport</a> · <a href="https://www.nhm.ac.uk/discover/what-are-dinosaurs.html">Dinosaur classification</a></footer></section>`;
const browser=await chromium.launch();
try{
 const page=await browser.newPage();
 await page.setContent(guide.replace('</html>',supplement+'</html>'));
 const pdf=await page.pdf({path:process.argv[2]||'Field-guide.pdf',printBackground:true,preferCSSPageSize:true});
 assert.equal(pdf.toString('latin1').match(/\/Type \/Page\b/g).length,4);
}finally{await browser.close()}
