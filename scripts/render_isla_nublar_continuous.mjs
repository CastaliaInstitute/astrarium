// Serve the repository over HTTP, then pass the park directory URL and
// a destination. The renderer streams frames directly into FFmpeg.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { chromium } from 'playwright';

const [base, output, preview] = process.argv.slice(2);
const quality = process.env.ISLA_NUBLAR_QUALITY === 'high'
  ? {width:1600,height:900,fps:24,maxrate:'4600k',buffer:'7000k',crf:'18'}
  : {width:1280,height:720,fps:18,maxrate:'1650k',buffer:'2500k',crf:'20'};
const {width,height,fps}=quality;
const exposureSamples=process.env.ISLA_NUBLAR_EXPOSURE==='single'?1:3;
const contactShadows=process.env.ISLA_NUBLAR_OCCLUSION!=='off';
const browser = await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-unsafe-swiftshader']});
let encoder;
try {
  const page = await browser.newPage({viewport:{width,height}});
  page.on('pageerror',error=>console.error(error.message));
  page.on('console',message=>{if(message.type()==='error')console.error(message.text());});
  const network=await page.context().newCDPSession(page);
  await network.send('Network.enable');
  await network.send('Network.setCacheDisabled',{cacheDisabled:true});
  await page.goto(new URL('island.html',base).href);
  const {duration,residentCount,flierCount,chapters} = await page.evaluate(async({width,height,fps,exposureSamples,contactShadows})=>{
    const {createReel}=await import('./island-reel-scene.js');
    window.reel=await createReel(width,height,{continuous:true,samples:exposureSamples,shutterSeconds:1/(2*fps),contactShadows});
    return {duration:reel.duration,residentCount:reel.residentCount,flierCount:reel.flierCount,chapters:reel.chapters};
  },{width,height,fps,exposureSamples,contactShadows});
  if(residentCount!==209) throw Error('Expected 209 assigned residents, got '+residentCount);
  console.log(JSON.stringify({duration,residentCount,flierCount,chapters}));
  async function frame(time,prepare) {
    return Buffer.from(await page.evaluate(async({time,prepare})=>{
      if(prepare) await reel.prepare(time);
      return reel.render(time).toDataURL('image/jpeg',.89).split(',')[1];
    },{time,prepare}),'base64');
  }
  if(preview){
    const fs=await import('node:fs/promises');
    for(const time of preview.split(',').map(Number)){
      await fs.writeFile(output+'-'+time+'.jpg',await frame(time,true));
    }
  }else{
    const startFrame=Number(process.env.ISLA_NUBLAR_FRAME_START??0);
    const endFrame=Number(process.env.ISLA_NUBLAR_FRAME_END??duration*fps);
    if(!Number.isInteger(startFrame)||!Number.isInteger(endFrame)||
      startFrame<0||endFrame<=startFrame||endFrame>duration*fps)throw Error('Invalid Isla Nublar frame range');
    encoder=spawn('ffmpeg',['-nostdin','-hide_banner','-loglevel','error','-y',
      '-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0',
      '-an','-c:v','libx264','-preset','veryfast','-crf',quality.crf,'-maxrate',quality.maxrate,'-bufsize',quality.buffer,
      '-pix_fmt','yuv420p','-movflags','+faststart',output],{stdio:['pipe','inherit','inherit']});
    const completed=once(encoder,'exit');
    encoder.stdin.on('error',error=>{if(error.code!=='EPIPE')console.error(error);});
    for(let index=startFrame;index<endFrame;index++){
      if(encoder.exitCode!==null)throw Error('FFmpeg stopped during capture');
      const image=await frame(index/fps,index===startFrame||index%fps===0);
      if(!encoder.stdin.write(image)) await Promise.race([
        once(encoder.stdin,'drain'), completed.then(()=>{throw Error('FFmpeg stopped during capture');}),
      ]);
      if(index%180===0)console.log('Captured '+index+' / '+duration*fps+' frames');
    }
    encoder.stdin.end();
    const [code]=await completed;
    if(code)throw Error('FFmpeg exited with '+code);
  }
}finally{
  if(encoder?.exitCode===null)encoder.kill();
  await browser.close();
}
