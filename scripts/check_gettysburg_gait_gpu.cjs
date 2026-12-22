// Sample the production deformation shaders at the hip and ankle pivots.
// WebGL transform feedback returns the positions before camera projection.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({reducedMotion:'reduce'})
    const base=process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/'
    await page.goto(base+'?place=cemetery-ridge&day=3&detail=crowd')
    await page.waitForFunction(()=>document.querySelector('#focus').value==='crowd',null,{timeout:90000})
    const result=await page.evaluate(async()=>{
      const {field,animateFigures}=await import('./scenery.js')
      const crowd=field.getObjectByName('Distant figures')
      const close=field.getObjectByName('Field walkers 0')
      const gl=document.createElement('canvas').getContext('webgl2')
      function compile(kind,src){
        const shader=gl.createShader(kind)
        gl.shaderSource(shader,src)
        gl.compileShader(shader)
        if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
        return shader
      }
      function pass(material,define,leg,gear=false,boots=false){
        const shader={uniforms:{},fragmentShader:'',vertexShader:`
          #define ${define}
          in mat4 instanceMatrix;
          out vec3 pivotPoint;
          void main(){
            vec3 normal=vec3(0.,1.,0.);
            ${boots?'vec3 position=vec3(.1*sign(joint.x),gl_VertexID<2?.12:.184,0.);':gear?`
            // Probe both sides of each attachment independently.
            vec3 position=gl_VertexID<2?vec3(.172,1.453,.007):
              gl_VertexID<4?vec3(.235,1.5,-.19):
              gl_VertexID<6?vec3(.235,1.03,-.14):
              gl_VertexID==6?vec3(.235,1.26,-.16606):
              gl_VertexID==7?vec3(.202-.031*.9,.854-.081*.9,0.):
              vec3(gl_VertexID<10?-.202:.202,1.432,.01);`:
              'vec3 position=vec3(.1*sign(joint.x),abs(joint.x)==3.?.12:.92,0.);'}
            ${define==='DEPTH'?'':'#include <beginnormal_vertex>'}
            #include <begin_vertex>
            pivotPoint=${boots?'transformed':'(instanceMatrix*vec4(transformed,1.)).xyz'};
            gl_Position=vec4(pivotPoint,1.);
          }`}
        material.onBeforeCompile(shader)
        const program=gl.createProgram()
        gl.attachShader(program,compile(gl.VERTEX_SHADER,'#version 300 es\n#define attribute in\n#define varying out\n'+shader.vertexShader))
        gl.attachShader(program,compile(gl.FRAGMENT_SHADER,'#version 300 es\nprecision highp float;out vec4 color;void main(){color=vec4(0.);}'))
        gl.transformFeedbackVaryings(program,['pivotPoint'],gl.INTERLEAVED_ATTRIBS)
        gl.linkProgram(program)
        if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
        const vao=gl.createVertexArray()
        gl.bindVertexArray(vao)
        const update=[]
        function input(key,data,columns=1){
          const location=gl.getAttribLocation(program,key)
          if(location<0)return
          const buffer=gl.createBuffer()
          gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
          gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW)
          for(let col=0;col<columns;col++){
            gl.enableVertexAttribArray(location+col)
            gl.vertexAttribPointer(location+col,4,gl.FLOAT,false,16*columns,16*col)
            gl.vertexAttribDivisor(location+col,key==='joint'?0:1)
          }
          if(key!=='joint')update.push(()=>{
            gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
            gl.bufferSubData(gl.ARRAY_BUFFER,0,data)
          })
        }
        const count=gear?12:4
        input('joint',new Float32Array(boots?[-3,2,0,0,3,2,0,0,-3,2,0,0,3,2,0,0]:gear?[-14,11,0,0,0,1,0,0,-14,11,0,0,14,9,0,0,
          -14,11,0,0,14,9,0,0,14,9,0,0,15,4,0,0,
          -12,1,0,0,0,1,0,0,12,1,0,0,0,1,0,0]:[-3,2,0,0,3,2,0,0,-leg,1,0,0,leg,1,0,0]))
        input('instanceMatrix',crowd.instanceMatrix.array,4)
        for(const key of ['leftPose','rightPose','posture','gesture','bearing'])
          input(key,crowd.geometry.attributes[key].array)
        const buffer=gl.createBuffer()
        const points=new Float32Array(crowd.count*count*3)
        gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,buffer)
        gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,points.byteLength,gl.DYNAMIC_READ)
        return ()=>{
          gl.useProgram(program)
          gl.bindVertexArray(vao)
          update.forEach(fn=>fn())
          gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,buffer)
          gl.beginTransformFeedback(gl.POINTS)
          gl.drawArraysInstanced(gl.POINTS,0,count,crowd.count)
          gl.endTransformFeedback()
          gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,points)
          if(gl.getError()!==gl.NO_ERROR)throw Error('GPU gait readback failed')
          return points
        }
      }
      gl.enable(gl.RASTERIZER_DISCARD)
      const far=pass(crowd.material,'LAMBERT',1)
      const near=pass(close.material,'STANDARD',11)
      const shadow=pass(crowd.customDepthMaterial,'DEPTH',11)
      const gear=pass(close.material,'STANDARD',11,true)
      const shafts=pass(close.material,'STANDARD',11,false,true)
      let shaftError=0,checks=0
      let shoulderGap=0,attachment=0,slung=0,held=0
      let mismatch=0,slide=0,wrong=0,transfers=0,previous
      const left=new Uint8Array(crowd.count),right=left.slice()
      for(let f=0;f<=288;f++){
        animateFigures(f/24)
        if(f%12===0){
          // In body space the line from ankle to boot top must be
          // parallel to the shin within the leather's flex range.
          const boots=shafts()
          for(const [side,key] of ['leftPose','rightPose'].entries()){
            const angles=crowd.geometry.attributes[key]
            for(let i=0;i<crowd.count;i++){
              const a=angles.getX(i)+angles.getY(i)
              const delta=a-angles.getZ(i)
              if(Math.abs(delta)>.78)continue
              const j=12*i+3*side
              const dy=boots[j+7]-boots[j+1],dz=boots[j+8]-boots[j+2]
              shaftError=Math.max(shaftError,Math.abs(dz*Math.cos(a)-dy*Math.sin(a)),
                Math.abs(Math.hypot(dy,dz)*Math.cos(delta)-.064))
              checks++
            }
          }
          const tips=gear()
          for(let i=0;i<crowd.count;i++){
            const inHand=crowd.geometry.attributes.posture.getW(i)<.375
            for(const k of [i*36+24,i*36+30]){
              shoulderGap=Math.max(shoulderGap,Math.hypot(tips[k]-tips[k+3],
                tips[k+1]-tips[k+4],tips[k+2]-tips[k+5]))
            }
            if(inHand)held++
            else slung++
            for(let j=inHand?3:0;j<(inHand?4:3);j++){
              const k=i*36+j*6
              attachment=Math.max(attachment,Math.hypot(tips[k]-tips[k+3],
                tips[k+1]-tips[k+4],tips[k+2]-tips[k+5]))
            }
          }
        }
        const points=far(),detail=near(),depth=shadow()
        for(let j=0;j<points.length;j++)
          mismatch=Math.max(mismatch,Math.abs(points[j]-detail[j]),Math.abs(points[j]-depth[j]))
        if(previous)for(let i=0;i<crowd.count;i++){
          const j=12*i,k=16*i,m=crowd.instanceMatrix.array
          const distance=n=>Math.hypot(...[0,1,2].map(a=>points[n+a]-previous[n+a]))
          const l=distance(j),r=distance(j+3)
          slide=Math.max(slide,Math.min(l,r))
          const x=.5*(points[j+6]+points[j+9])-m[k+12]
          const z=.5*(points[j+8]+points[j+11])-m[k+14]
          const shift=(x*m[k]+z*m[k+2])/Math.hypot(m[k],m[k+2])
          if(shift<-.015)left[i]=1
          if(shift>.015)right[i]=1
          if(Math.max(l,r)>.035 && Math.abs(shift)>.015){
            transfers++
            if((l>r)!==(shift>0))wrong++
          }
        }
        previous=points.slice()
      }
      gl.getExtension('WEBGL_lose_context')?.loseContext()
      return {shoulderGap,shaftError,checks,attachment,held,slung,mismatch,slide,transfers,wrong,both:left.filter((v,i)=>v && right[i]).length,count:crowd.count}
    })
    console.log(result)
    assert.equal(result.count,1620)
    assert(result.shoulderGap<.00015)
    assert(result.checks>50000 && result.shaftError<.00001)
    assert(result.held>0 && result.slung>0 && result.attachment<.0001)
    assert(result.mismatch<.0001 && result.slide<.0002)
    assert(result.transfers>10000 && result.wrong===0)
    assert.equal(result.both,result.count)
  }finally{
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
