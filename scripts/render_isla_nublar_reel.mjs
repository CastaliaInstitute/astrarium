// Render the deterministic Three.js timeline to the park's playback MP4s.
// Set REEL_MASTER_PATH and REEL_AUDIO_PATH for a local ProRes/PCM master
// with linear-light shutter sampling and lossless PNG frame transfer.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createReadStream } from 'node:fs';
import { rename, rm, stat, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const { chromium } = await import('playwright');
const source = new URL('../parent-pwa/', import.meta.url);
const master = Boolean(process.env.REEL_MASTER_PATH);
const output = master ? pathToFileURL(resolve(process.env.REEL_MASTER_PATH))
  : new URL('dinosaurs/isla-nublar-reel.mp4', source);
const staging = new URL(output.href + (master ? '.partial.mov' : '.partial.mp4'));
const masterAudio = process.env.REEL_AUDIO_PATH;
if (master && !masterAudio) throw new Error('Set REEL_AUDIO_PATH to the stereo PCM mix for the master');
const webOutput = new URL('dinosaurs/isla-nublar-reel-1080p.mp4', source);
const webStaging = new URL(webOutput.href + '.partial.mp4');
const poster = new URL('dinosaurs/isla-nublar-reel.jpg', source);
const score = new URL('demo/music/mountain-king-orchestra.m4a', source);
const [width, height] = (process.env.REEL_SIZE || '3840x2160').split('x').map(Number);
if (![width,height].every(value => Number.isSafeInteger(value) && value > 0 && value % 2 === 0)) {
  throw new Error('REEL_SIZE must contain positive even dimensions, such as 3840x2160');
}
const fps = 24;
const mime = { '.js': 'text/javascript', '.glb': 'model/gltf-binary' };

const server = createServer(async (request, response) => {
  if (request.url === '/') {
    response.setHeader('Content-Type', 'text/html');
    response.end('<!doctype html><title>Isla Nublar capture</title>');
    return;
  }
  try {
    const file = new URL(request.url.slice(1), source);
    if (!file.href.startsWith(source.href) || !(await stat(file)).isFile()) {
      response.writeHead(404).end();
      return;
    }
    response.setHeader('Content-Type', mime[extname(file.pathname)] || 'application/octet-stream');
    createReadStream(file).pipe(response);
  } catch {
    response.writeHead(404).end();
  }
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
let browser, encoder;
try {
  browser = await chromium.launch({
    channel: 'chrome',
    args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:' + server.address().port + '/');
  const duration = await page.evaluate(async ({width,height,master}) => {
    const {createReel,duration} = await import('/dinosaurs/island-reel-scene.js');
    window.reel = await createReel(width,height,master ? { samples:3, shutterSeconds:1/48 } : {});
    return duration;
  }, {width,height,master});
  const frame = async time => Buffer.from(await page.evaluate(({time,master}) => new Promise((done,reject) => {
    reel.render(time).toBlob(blob => {
      if (!blob) { reject(new Error('Frame capture failed')); return; }
      const reader = new FileReader();
      reader.onload = () => done(reader.result.split(',')[1]);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    },master ? 'image/png' : 'image/jpeg',.96);
  }),{time,master}), 'base64');

  const engine = '.010*sin(2*PI*(49*t-.9*sin(1.4*t)))+.006*sin(2*PI*(96*t+.55*sin(2.2*t)))';
  const engineInput = 'aevalsrc=' + engine + '|' + engine.replaceAll('1.4*t','1.4*t+.12') + ':s=48000:d=' + duration;
  const mix = '[1:a]volume=.64[score];[2:a]highpass=f=86,lowpass=f=1200,volume=.085[wind];' +
    '[score][wind][3:a]amix=inputs=3:duration=shortest:normalize=0,' +
    'afade=t=in:st=0:d=0.65,afade=t=out:st=' + (duration-2) + ':d=2[audio]';
  const masterCodec = process.platform === 'darwin'
    ? ['-c:v','prores_videotoolbox','-profile:v','4','-pix_fmt','p416le']
    : ['-c:v','prores_ks','-profile:v','4','-pix_fmt','yuv444p10le'];
  const args = master ? ['-hide_banner','-loglevel','warning','-y','-f','image2pipe','-framerate',String(fps),
    '-vcodec','png','-i','pipe:0','-i',resolve(masterAudio),'-map','0:v:0','-map','1:a:0',
    '-vf','scale=out_color_matrix=bt709:out_range=tv',...masterCodec,
    '-color_range','tv','-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709',
    '-c:a','pcm_s24le','-ar','48000','-t',String(duration),'-movflags','+write_colr+faststart',
    '-metadata','title=Isla Nublar - Cinematic Master',fileURLToPath(staging)]
    : ['-hide_banner','-loglevel','warning','-y','-f','image2pipe','-framerate',String(fps),
    '-vcodec','mjpeg','-i','pipe:0','-i',decodeURIComponent(score.pathname),
    '-f','lavfi','-i','anoisesrc=color=pink:amplitude=.3:r=48000:d='+duration+':seed=1825',
    '-f','lavfi','-i',engineInput,'-filter_complex',mix,'-map','0:v:0','-map','[audio]',
    '-c:v','libx264','-preset','veryfast','-crf','17','-maxrate','27M','-bufsize','30M','-pix_fmt','yuv420p','-c:a','aac','-b:a','256k',
    '-shortest','-movflags','+faststart',decodeURIComponent(staging.pathname)];
  encoder = spawn('ffmpeg',args,{stdio:['pipe','ignore','inherit']});
  const ended = once(encoder,'exit');
  encoder.stdin.on('error', error => { if (error.code !== 'EPIPE') console.error(error); });
  // Warm the shaders, then save a title frame from the same master.
  if (!master) await writeFile(poster, await frame(7.3));
  const frames = Math.round(duration*fps);
  for(let i=0;i<frames;i++){
    if (encoder.exitCode !== null) throw new Error('FFmpeg exited before all frames were written');
    if (!encoder.stdin.write(await frame(i/fps))) await Promise.race([
      once(encoder.stdin,'drain'), ended.then(() => { throw new Error('FFmpeg stopped accepting frames'); }),
    ]);
    if ((i+1)%120 === 0) console.log(`Rendered ${i+1}/${frames} frames`);
  }
  encoder.stdin.end();
  const [code] = await ended;
  if (code) throw new Error('FFmpeg exited with code '+code);
  await rename(staging,output);
  console.log('Wrote '+output.pathname);
  if (!master) {
    const conversion = spawn('ffmpeg', ['-hide_banner','-loglevel','warning','-y',
      '-i',decodeURIComponent(output.pathname),'-vf','scale=1920:1080:flags=lanczos',
      '-c:v','libx264','-preset','fast','-crf','19','-pix_fmt','yuv420p','-c:a','copy',
      '-movflags','+faststart',decodeURIComponent(webStaging.pathname)], {stdio:'inherit'});
    const [webCode] = await once(conversion, 'exit');
    if (webCode !== 0) throw new Error('Playback encode exited with code '+webCode);
    await rename(webStaging,webOutput);
    console.log('Wrote '+webOutput.pathname);
  }
} finally {
  if (encoder && encoder.exitCode === null) encoder.kill();
  await browser?.close();
  server.close();
  await Promise.all([rm(staging,{force:true}),rm(webStaging,{force:true})]);
}
