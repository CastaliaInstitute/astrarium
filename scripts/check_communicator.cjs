// Run against a disposable projector_host instance only. Creates a temporary room.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const p=await browser.newPage({viewport:{width:500,height:600}});
  await p.addInitScript(()=>{
   window.webkitSpeechRecognition=window.SpeechRecognition=class {
    start(){this.onresult({results:[[{transcript:'Mars please'}]]});this.onend()}
   };
   speechSynthesis.speak=m=>window.spoken=m.text;
  });
  const pilot=await browser.newPage(), guest=await browser.newPage();
  await pilot.goto('http://127.0.0.1:18951/ballot.html');
  await pilot.click('button');
  await pilot.waitForSelector('a:visible');
  const url=await pilot.locator('strong + a').evaluate(a=>a.href);
  await Promise.all([p.goto(url),guest.goto(url)]);
  await p.click('#next');
  assert.equal(await p.textContent('figcaption'),'Neptune');
  await p.click('#talk');
  await p.click('#hear');
  assert.match(await p.evaluate(()=>window.spoken),/Phobos/);
  await Promise.all([p.click('#send'),guest.click('#send')]);
  const check=(page,text)=>page.waitForSelector('text='+text,{timeout:4500});
  await check(p,'Voted · Mars');
  await check(pilot,'Saturn · 1');
  await check(pilot,'Mars · 1');
  await guest.reload();
  await guest.click('#prev');
  await guest.click('#send');
  await check(guest,'Voted · Mars');
  await check(pilot,'Mars · 2');
  await check(pilot,'Saturn · 0');
  await pilot.click('button');
  await check(pilot,'Final tally');
  await guest.click('#send');
  await check(guest,'Voting closed');
  await p.route('**/api/nautilus-ballot',r=>r.abort());
  await p.click('#send');
  await p.waitForSelector('text=No receipt',{timeout:4000});
  assert.equal(await p.isEnabled('#send'),true);
  await pilot.check('input:not(#heritage)');
  await pilot.click('body > button');
  await pilot.waitForSelector('a[href*="story.html"]');
  const story=await pilot.locator('strong + a').evaluate(a=>a.href);
  const children=await Promise.all(Array.from({length:6},()=>browser.newPage({hasTouch:true})));
  await Promise.all(children.map(async child=>{
    await child.addInitScript(()=>speechSynthesis.speak=()=>{});
    await child.goto(story);
    await check(child,'Whale');
  }));
  const first=children[0];
  const {x,y,width}=await first.locator('button').boundingBox();
  await first.mouse.move(x+width*.7,y+width*.5);
  await first.mouse.down();
  await first.mouse.move(x+width*.25,y+width*.5,{steps:6});
  await first.mouse.up();
  await check(first,'Fox');
  await first.waitForTimeout(1700);
  await check(pilot,'Fox · 0');
  await Promise.all(children.map(child=>child.tap('b')));
  await check(pilot,'Whale · 5');
  await check(pilot,'Fox · 1');
  await pilot.getByText('Follow Fox').click();
  await Promise.all(children.map(child=>check(child,'Forest')));
  await first.tap('b');
  await pilot.getByText('Follow Forest').click();
  await Promise.all(children.map(child=>check(child,'Fox found Dad')));
  await pilot.check('#heritage');
  await pilot.click('body > button');
  await pilot.waitForSelector('#screen:visible');
  const screen=await browser.newPage();
  await screen.goto(await pilot.locator('#screen').evaluate(a=>a.href));
  const tour=await pilot.locator('strong + a').evaluate(a=>a.href);
  await Promise.all(children.map(child=>child.goto(tour)));
  await check(screen,'Pisa');
  await Promise.all(children.map(child=>check(child,'Pisa')));
  for(const [site,id,detail] of [['Pisa',395,'Leaning tower'],['Borobudur',592,'Little bells'],['Machu Picchu',274,'Green terraces'],['Tikal',64,'Tall temple']]){
   await check(first,'Pisa');
   for(let i=0;i<['Pisa','Borobudur','Machu Picchu','Tikal'].indexOf(site);i++)await first.locator('button').press('ArrowRight');
   await check(first,site);
   await first.tap('b');
   await pilot.getByText('Follow '+site,{exact:true}).click({timeout:5000});
   await check(first,detail);
   await screen.waitForSelector('a[href$="='+id+'"]',{timeout:4000});
   await first.tap('b');
   await pilot.getByText('Follow '+detail,{exact:true}).click({timeout:5000});
   await check(screen,detail);
   assert.ok(await screen.locator('img').evaluate(img=>img.naturalWidth>0));
   await check(first,'Fly again');
   await first.tap('b');
   await pilot.getByText('Follow Fly again').click({timeout:5000});
   await check(screen,'Where shall we fly');
  }
 }finally{await browser.close()}
})();
