// Optional participation follows the scene. The two downbeats marked hold
// wait for a pair of taps before the answering music and movement can begin.
export function festivalPart(s){
 const at=s.at
 if(at===1156)return {name:'dance',label:'Start the dance',hold:4.2}
 if(at===1410)return {name:'night',label:'Goodnight',hold:3.4}
 if(at>=264&&at<339)return {name:'sky',label:'Fly'}
 if(at>=440&&at<535)return {name:'water',label:'Plip'}
 if(at>=578&&at<650)return {name:'court',label:'Bounce'}
 if(at>=728&&at<780)return {name:'stairs',label:'Climb'}
 if(at>=799&&at<838)return {name:'cave',label:'Echo'}
 if(at>=1071&&at<1136)return {name:'wings',label:'Flutter'}
 if(at>=1171&&at<1243&&at!==1187)return {name:'dance',label:'Conduct'}
 if(at>=1366&&at<1410)return {name:'home',label:'Encore'}
 return null
}

export function orchestra(ctx){
 let last=-10,step=0,part='',interval=.45
 // K. 265 opening, repeated notes followed by the answering descent.
 const theme=[0,0,7,7,9,9,7,5,5,4,4,2,2,0]
 const wings=[7,7,5,5,4,4,2]
 function play(hz,when,duration,gain,type='sine'){
   const voice=ctx.createOscillator(),env=ctx.createGain()
   voice.type=type;voice.frequency.value=hz
   env.gain.setValueAtTime(.0001,when)
   env.gain.exponentialRampToValueAtTime(gain,when+.018)
   env.gain.exponentialRampToValueAtTime(.0001,when+duration)
   voice.connect(env).connect(ctx.destination)
   voice.start(when);voice.stop(when+duration+.01)
 }
 return (name,velocity=.75,when=ctx.currentTime)=>{
   const t=when
   if(t-last<.115)return
   if(name!==part){step=0;part=name;interval=.45}
   else if(t-last<1.6)interval=Math.max(.2,Math.min(.8,t-last))
   last=t
   const level=Math.max(.2,Math.min(1,velocity))
   const melody=['wings','dance','home'].includes(name)?wings:theme
   const pitch=name==='stairs'?[0,4,7][step%3]:melody[step%melody.length]
   const hz=261.6256*2**(pitch/12)
   const strength=.08+.07*level
   if(name==='invitation'||name==='festival'||name==='farewell'){
     const large=name==='festival'
     for(const [j,n] of wings.slice(0,4).entries()){
       const f=261.625565*2**(n/12)
       const start=t+j*(large?.36:.255)
       play(f*2,start,.38,large?.09:.067)
       if(large){
         play(f,start,.56,.088,'triangle')
         play(f/2,start,.65,.064,'triangle')
         play(f*1.5,start+.02,.48,.038)
       }
     }
   }else if(name==='water'){
     play(hz*2,t,.56,strength)
     play(hz*4,t+.07,.42,strength*.38)
   }else if(name==='cave'){
     for(let j=0;j<3;j++)play(hz,t+j*.32,.38,strength*.52**j,'triangle')
   }else if(['dance','wings','home'].includes(name)){
     play(hz*2,t,interval,strength)
     play(hz,t,interval*1.4,strength*.65,'triangle')
     if(step>0){
       play(hz/2,t,.8,strength*.56,'triangle')
       play(hz*1.5,t+.03,.64,strength*.29)
     }
   }else if(name==='night'){
     play(step?196:261.63,t,1.1,.07)
   }else{
     play(hz,t,.34,strength,'triangle')
     play(hz/2,t,.16,strength*.65)
   }
   const result={step,level,interval}
   step++
   return result
 }
}
