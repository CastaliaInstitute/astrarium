// Astrarium spatial audio: expands the Reality View mix to 7.1 surround and
// streams it to the projector launcher's SpatialLink over a local WebSocket,
// which sends raw 16-bit PCM over RTP/UDP to the Astrarium audio receiver on
// the Raspberry Pi (7.1 out of HDMI). Enable with saucer-world.html with
// astrariumSpatial=1 in the address. Receiver setup lives in
// scripts/astrarium_audio/pi-receiver-install.sh. Sources call
// window.astralTap(node, context) to join the stream.
(function(){
'use strict';
const params = new URLSearchParams(location.search);
if (!params.has('astrariumSpatial')) return;
const url = params.get('astrariumBridge') || 'ws://127.0.0.1:8907';
// One worklet per AudioContext: mixdown to mono, slow orbit around the
// 7.1 ring (FL FR FC LFE SL SR BL BR), low-passed LFE. Post interleaved
// float32 blocks; SpatialLink converts and packetizes.
const worklet = new Blob([
'class A8 extends AudioWorkletProcessor{',
' constructor(){super();this.t=0;this.lfe=0}',
' process(inputs,outputs){',
'  const ins=inputs[0];if(!ins||!ins[0])return true;',
'  const n=ins[0].length;const mono=new Float32Array(n);',
'  const chans=Math.min(ins.length,2);',
'  for(let c=0;c<chans;c++)for(let s=0;s<n;s++)mono[s]+=ins[c][s]/chans;',
'  const az=(this.t/SAMPLE_RATE*.35)%(Math.PI*2);this.t+=n;',
'  const ang=[-30,30,0,0,-110,110,-135,135].map(a=>a*Math.PI/180);',
'  const g=new Float32Array(8);let sum=0;',
'  for(let ch=0;ch<8;ch++){',
'   if(ch===3)continue;',
'   let d=az-ang[ch];d-=Math.PI*2*Math.round(d/(Math.PI*2));',
'   g[ch]=Math.exp(-d*d*.4);sum+=g[ch];',
'  }',
'  for(let ch=0;ch<8;ch++)if(ch!==3)g[ch]/=sum;',
'  const buf=new Float32Array(n*8);',
'  for(let s=0;s<n;s++){',
'   this.lfe=this.lfe*.985+mono[s]*.015;',
'   const src=mono[s],o=s*8;',
'   buf[o]=src*g[0];buf[o+1]=src*g[1];buf[o+2]=src*g[2]*.5;',
'   buf[o+3]=this.lfe*2.2;buf[o+4]=src*g[4];buf[o+5]=src*g[5];',
'   buf[o+6]=src*g[6];buf[o+7]=src*g[7];',
'  }',
'  this.port.postMessage(buf,[buf.buffer]);',
'  return true;',
' }',
"}registerProcessor('astrarium-a8',A8)"], {type:'text/javascript'});
const blobUrl = URL.createObjectURL(worklet);
let current = null;
window.astralTap = function(source, ctx){
  try{
    if (!ctx || !ctx.audioWorklet) return;
    if (current && current.ctx !== ctx) current = null;
    if (!current) {
      const mix = ctx.createGain();
      current = {ctx, mix};
      ctx.audioWorklet.addModule(blobUrl).then(() => {
        if (!current || current.mix !== mix) return;
        const w = new AudioWorkletNode(ctx, 'astrarium-a8',
          {numberOfInputs:1, numberOfOutputs:1, outputChannelCount:[1]});
        const silent = ctx.createGain();
        silent.gain.value = 0;
        w.connect(silent).connect(ctx.destination);
        mix.connect(w);
        const ws = new WebSocket(url);
        ws.binaryType = 'arraybuffer';
        ws.onopen = () => console.log('astrarium spatial: streaming to ' + url);
        ws.onerror = () => console.log('astrarium spatial: bridge unavailable');
        w.port.onmessage = e => { if (ws.readyState === 1) ws.send(e.data) };
      }).catch(e => console.log('astrarium spatial failed: ' + e));
    }
    source.connect(current.mix);
  }catch(e){ console.log('astrarium spatial tap failed: ' + e) }
};
})();
