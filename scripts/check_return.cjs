const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:680,height:400}})
    if(!process.argv[2])await page.context().setOffline(true)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(()=>{
      window.lines=[];window.sounds=[]
      const speak=speechSynthesis.speak.bind(speechSynthesis)
      speechSynthesis.speak=line=>{
        const log={text:line.text,lang:line.lang,at:performance.now()}
        window.lines.push(log)
        line.addEventListener('end',()=>log.end=performance.now())
        speak(line)
      }
      const start=AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start=function(...args){
        window.sounds.push([this.buffer.duration,this.context.state])
        return start.call(this,...args)
      }
    })
    const base=process.argv[2]||pathToFileURL('artifacts/chichen/Nautilus-Chichen-Itza.html').href
    await page.goto(base+'?view=return&lang='+(process.argv[3]||'en'))
    await page.waitForSelector('#board-nautilus',{timeout:90000})
    await page.evaluate(async()=>{window.j=await window.journey})
    await page.click('#board-nautilus')
    const wait=t=>page.waitForFunction(t=>j.playback.time>=t,t,{timeout:70000})
    await wait(251)
    const airport=await page.evaluate(()=>[j.guide.root.visible,j.ship.position.toArray(),j.cast.filter(p=>p.root.visible).length])
    assert(airport[0] && airport[2]===3)
    await wait(263)
    assert(await page.evaluate(()=>!j.cast[0].root.visible && j.cast[2].root.visible))
    await wait(284)
    const report=await page.evaluate(()=>({
      lines,sounds,paused:j.playback.paused, ship:j.ship.position.toArray(),guide:j.guide.root.visible,
      seated:j.cast.map(p=>p.root.visible&&p.printed['left-shin'].rotation.x>1.35),
      cabin:j.ship.getObjectByName('Cockpit').visible,
      lula:j.world.getObjectByName('lula/body').getWorldPosition(j.camera.position.clone()).project(j.camera).toArray(),
      text:document.body.innerText
    }))
    const {lines,sounds}=report
    console.log(lines, sounds.length,report.seated)
    assert.equal(lines.length,3)
    assert(lines.every(l=>l.end>l.at))
    assert(sounds.every(([,state])=>state==='running'))
    assert(sounds.some(([d])=>d<.2)&&sounds.some(([d])=>d>.43&&d<.45))
    assert(sounds.some(([d])=>d>3)&&sounds.some(([d])=>d>1&&d<1.5))
    assert(report.paused&&report.cabin&&!report.guide&&report.seated.every(Boolean))
    assert(report.lula.every(v=>Math.abs(v)<1))
    assert.equal(report.text,'')
    assert.deepEqual(report.ship,airport[1])
    assert.deepEqual(errors,[])
    console.log('Airport, goodbye, crew, sound, parked 2x2 final hold passed')
  }finally{await browser.close()}
})()
