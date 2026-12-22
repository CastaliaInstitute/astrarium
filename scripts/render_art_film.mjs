// Render the current Reality View art flights. Requires Chrome, Playwright,
// Python 3 and FFmpeg. Run from the repository root with node.
// ART_FILM_LIMIT=1 renders just the opening chapter for a smoke test.
// ART_FILM_RESUME=1 reuses completed UI chapters from the same run.
// Output stays in ART_FILM_TMP so publication never overwrites the source.
import { chromium } from 'playwright';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import * as fs from 'node:fs/promises';
import path from 'node:path';
import works from '../parent-pwa/landscapes/works.js';

const out=path.resolve('parent-pwa/art-flight');
const tmp=path.resolve(process.env.ART_FILM_TMP || '/tmp/astrarium-art-film');
const width=1280,height=720,fps=15,seconds=16,frames=fps*seconds;
const port=Number(process.env.ART_FILM_PORT || 0);
await fs.mkdir(tmp,{recursive:true});
const previous=JSON.parse(await fs.readFile(path.join(out,'items.json'),'utf8'));

const items=previous.map(old=>{
  const work=works.find(({properties:p})=>p.image===`images/${old.id}.jpg`);
  if(!work)throw Error('Missing artwork '+old.id);
  const p=work.properties;
  return {...old,title:p.title,artist:p.artist,date:p.date};
});
if(items.length!==works.length || new Set(items.map(x=>x.id)).size!==works.length)
  throw Error('Film order does not cover the catalogue');
// Bind before navigating so another local server cannot supply the film.
const server=spawn('python3',['-u','-c',`
import http.server, sys
with http.server.ThreadingHTTPServer(('127.0.0.1',int(sys.argv[1])),http.server.SimpleHTTPRequestHandler) as server:
    print(server.server_port)
    server.serve_forever()
`,String(port)],{cwd:'parent-pwa',stdio:['ignore','pipe','ignore']});
let browser;
try {
  const lines=createInterface({input:server.stdout});
  const first=await lines[Symbol.asyncIterator]().next();
  if(first.done || !Number(first.value))throw Error('Unable to start local film server');
  const base='http://127.0.0.1:'+first.value+'/';
  browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--ignore-gpu-blocklist']});
  // Old canvas-only clips have no instruments. Never reuse them as UI footage.
  const clips=path.join(tmp,'reality-view-720p');
  await fs.mkdir(clips,{recursive:true});
  const limit=Number(process.env.ART_FILM_LIMIT || items.length);
  if(!Number.isInteger(limit)||limit<1||limit>items.length)throw Error('Invalid chapter count');
  for(const [index,item] of items.slice(0,limit).entries()){
    const dest=path.join(clips,item.id+'.mp4');
    if(process.env.ART_FILM_RESUME && await fs.stat(dest).catch(()=>null)){
      await fs.copyFile(dest,path.join(tmp,item.id+'.mp4'));
      continue;
    }
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(/shader error|invalid_operation/i.test(m.text()))errors.push(m.text())});
    await page.route('**/painting-flight.js*',async route=>{
      const response=await route.fetch();
      let body=await response.text();
      const marker='return {get active(){return Boolean(saved)}, step(dt){';
      if(!body.includes(marker))throw Error('Flight capture hook unavailable');
      // Isolate timing in the capture tab. The viewer still owns flight,
      // camera, navigation projection and the entire instrument panel.
      body=body.replace(marker,`const movie={get active(){return Boolean(saved)}, step(dt){
        if(!window.__capture)return;`);
      body=body.replace('    renderer.render(scene,camera);','    if(window.__draw)renderer.render(scene,camera);');
      body=body.replace('  }};\n}', '  }};window.__movie=movie;return movie;\n}');
      await route.fulfill({response,body});
    });
    await page.route('**/astrolabe-mirrors.js*',async route=>{
      const response=await route.fetch();
      const body=(await response.text()).replace('else setInterval(refresh,500)',
        "else window.addEventListener('film-frame',refresh)");
      if(!body.includes('film-frame'))throw Error('Missing dial refresh hook');
      await route.fulfill({response,body});
    });
    await page.route('**/saucer-world.js*',async route=>{
      const response=await route.fetch();
      await route.fulfill({response,body:(await response.text()).replaceAll('renderer.setPixelRatio(sceneRatio)','renderer.setPixelRatio(1)')});
    });
    await page.route('**/painted-score.js*',route=>route.fulfill({contentType:'text/javascript',body:'export function installArtScore(){return new Proxy({},{get(){return ()=>{}}})}'}));
    let ff;
    try{
      await page.goto(base+'saucer-world.html?mission='+item.key,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>window.__movie && document.querySelector('#world')?.artFlight &&
        document.querySelectorAll('#world > .astrolabeMirror').length===4,null,{timeout:60000});
      await page.evaluate(async ({title,width,height})=>{
        await document.fonts.ready;
        const view=document.getElementById('view');
        if(view.width!==width || view.height!==height || document.querySelector('#sceneTitle').textContent!==title)
          throw Error('Unexpected film viewport or mission');
        document.getElementById('renderStats')?.remove();
        let time=performance.now();
        const clock=performance.now.bind(performance);
        performance.now=()=>window.__capture ? time : clock();
        window.__captureFrame=()=>{
          window.__capture=true;
          try{
            // Compress the 24-second flight into 16 seconds at 30 fps.
            for(let i=0;i<2;i++){
              time+=1000/30;
              window.__draw=i===1;
              window.__movie.step(1/20);
            }
            window.dispatchEvent(new Event('film-frame'));
          }finally{window.__capture=false;}
        };
      },{title:item.title,width,height});
      const session=await page.context().newCDPSession(page);
      ff=spawn('ffmpeg',['-nostdin','-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-c:v','mjpeg','-i','-',
        '-an','-vf','scale=out_color_matrix=bt709,format=yuv420p,fps=30','-c:v','libx264','-preset','fast','-crf','20',
        '-maxrate','1110k','-bufsize','1440k','-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-threads','5','-g','60',dest+'.tmp.mp4'],{stdio:['pipe','ignore','inherit']});
      const done=once(ff,'close');
      for(let f=0;f<frames;f++){
        await page.evaluate(()=>window.__captureFrame());
        // Capture the browser compositor so DOM controls and dial canvases
        // appear in exactly the positions used by Reality View.
        const frame=await session.send('Page.captureScreenshot',{format:'jpeg',quality:92,optimizeForSpeed:true,
          captureBeyondViewport:true,clip:{x:0,y:0,width,height,scale:1}});
        const data=Buffer.from(frame.data,'base64');
        if(!ff.stdin.write(data))await once(ff.stdin,'drain');
        if(errors.length)throw Error(errors.join(' ').slice(0,500));
      }
      if(!await page.evaluate(()=>document.querySelector('#world').artFlight.progress>=.995))
        throw Error('Flight did not reach the final frame');
      ff.stdin.end();
      if((await done)[0]!==0)throw Error('Encoder failed');
      await fs.rename(dest+'.tmp.mp4',dest);
      console.log('Rendered',index+1,item.id,item.title);
    }finally{if(ff&&!ff.stdin.destroyed)ff.stdin.end();await page.close()}
    await fs.copyFile(dest,path.join(tmp,item.id+'.mp4'));

  }
  if(limit===items.length){
    await fs.writeFile(path.join(tmp,'items.json'),JSON.stringify(items,null,2));
    await fs.writeFile(path.join(tmp,'list.txt'),items.map(x=>`file '${x.id}.mp4'`).join('\n')+'\n');
    // A visual refresh preserves the current film's encoded audio and chapters.
    // Refuse to carry a soundtrack across a change in chapter order or timing.
    const source=path.join(out,'art-flight.mp4');
    const chapters=JSON.parse(execFileSync('ffprobe',['-v','error','-show_chapters','-of','json',source])).chapters;
    if(chapters.length!==items.length || chapters.some((ch,i)=>
        Number(ch.start_time)!==i*seconds || Number(ch.end_time)!==(i+1)*seconds ||
        !ch.tags?.title?.startsWith(items[i].title+' · '))){
      throw Error('Source film differs from the rendered catalogue. Assemble the new score separately.');
    }
    const film=path.join(tmp,'art-flight.mp4');
    if(film===source)throw Error('Use a separate ART_FILM_TMP directory');
    execFileSync('ffmpeg',['-nostdin','-v','error','-y','-f','concat','-safe','0',
      '-i',path.join(tmp,'list.txt'),'-i',source,'-map','0:v','-map','1:a',
      '-map_metadata','1','-map_chapters','1','-c','copy','-movflags','+faststart',film]);
    console.log('Film ready',film);
  }
}finally{await browser?.close();server.kill()}
