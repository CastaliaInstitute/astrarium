const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{
 const base='http://127.0.0.1:18951';
 const client=(await b.newContext()).request; const api=async(action,extra={})=>(await client.post(base+'/api/nautilus-ballot',{data:{action,...extra}})).json();
 const session=await api('open',{heritage:true});
 const view=()=>api('view',session);
 async function follow(choice){
  const scene=(await view()).scene;
  await api('vote',{...session,device:'child',choice,scene});
  return api('advance',{...session,choice,scene});
 }
 const screen=await b.newPage({viewport:{width:640,height:400}});
 const helm=await b.newPage({viewport:{width:466,height:466}});
 screen.on('pageerror',e=>console.error(e.message));
 await screen.goto(base+'/heritage-screen.html?room='+session.room);
 for(const site of ['Pisa','Borobudur','Tikal','Machu Picchu']){
  const state=await follow(site);
  await helm.goto(base+'/heritage-helm.html?room='+session.room);
  await helm.getByText(site,{exact:true}).waitFor({timeout:4000});
  const rect=await helm.locator('#pad').boundingBox();
  const hold=async()=>{
   await helm.mouse.move(rect.x+.82*rect.width,rect.y+.4*rect.height);
   await helm.mouse.down();
   await helm.waitForTimeout(420);
  };
  await hold();
  const flying=(await view()).pose;
  assert.equal(flying.mode,'fly');
  assert.ok(flying.angle>.52&&flying.height>.55);
  const other={...session,scene:state.scene,device:'second',mode:'drive',x:0,y:1};
  assert.equal((await api('steer',other)).error,'In use');
  await helm.mouse.up();
  await screen.locator('canvas:not([hidden])').waitFor({timeout:22000});
  assert.ok(await screen.locator('canvas').evaluate(c=>Number(c.dataset.tiles)>0));
  assert.match(await screen.locator('canvas').getAttribute('data-terrain'),/streaming|detailed/);
  await screen.waitForTimeout(300);
  await screen.screenshot({path:'/tmp/ride-'+state.siteId+'.png'});
  const still=(await view()).pose;
  await helm.waitForTimeout(600);
  assert.deepEqual((await view()).pose,still);
  assert.ok((await api('steer',other)).ok);
  await api('steer',{...other,mode:'stop'});
  await helm.getByLabel('Drive').click();
  await hold();await helm.mouse.up();
  const drive=await view();
  assert.equal(drive.pose.mode,'drive');
  if(site==='Machu Picchu')assert(drive.instruments.altitude>270);
  await screen.waitForTimeout(500);
  await screen.screenshot({path:'/tmp/drive-'+state.siteId+'.png'});
  await follow(state.choices[0]);
  assert.deepEqual((await view()).pose,{});
  assert.equal((await api('steer',other)).error,'Scene changed');
  await follow('Fly again');
  await screen.locator('canvas').waitFor({state:'detached',timeout:5000});
  console.log(site,'passed');
 }
 }finally{await b.close()}
})();
