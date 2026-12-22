import {swell} from './kanagawa.js?v=continuity1'
import * as T from './vendor/three.module.js'

// Coordinates follow the prints. Each point is placed on its opening
// sightline, so the first frame and the moving geometry share one lens.
export function hokusai(art,id,ship){
  const wave=id===15, ratio=art.naturalWidth/art.naturalHeight
  const {smoothstep,lerp}=T.MathUtils
  const scene=new T.Scene(), focus=new T.Vector3(0,0,-40), opening=new T.Matrix4()
  scene.userData.levelEntry=true
  scene.background=new T.Color(0x080b10)
  const paper=new T.Texture(art)
  paper.colorSpace=T.SRGBColorSpace
  paper.anisotropy=4
  paper.needsUpdate=true
  const water=wave?swell():null, meshes=[]
  // Send the simulated grid once per solver tick. All moving sections sample
  // the same cell values without streaming the entire mesh every frame.
  const field=water?new T.DataTexture(new Float32Array(96*48*2),96,48,T.RGFormat,T.FloatType):null
  let sampledTime=-1
  if(field)field.needsUpdate=true
  const lens=Math.tan(Math.PI*29/180)
  function section(nx,ny,sample){
    const geo=new T.PlaneGeometry(1,1,nx,ny)
    const {position,uv}=geo.attributes, tint=[]
    let cells=null
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const n=j*(nx+1)+i
      const [u,v,d,s=u,r=v,light=1,flow=0]=sample(i/nx,j/ny)
      const x=(2*u-1)*ratio*lens*d,y=(1-2*v)*lens*d
      position.setXYZ(n,x,y,-d)
      uv.setXY(n,s,1-r)
      tint.push(light,light,light)
      if(flow && field){
        cells??=new Float32Array(position.count*3)
        cells.set([(i%96+.5)/96,(j%48+.5)/48,flow],3*n)
      }
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(tint,3))
    const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({map:paper,vertexColors:true,side:T.DoubleSide,toneMapped:false}))
    if(cells){
      geo.setAttribute('waterCell',new T.BufferAttribute(cells,3))
      mesh.material.onBeforeCompile=shader=>{
        shader.uniforms.swellGrid={value:field}
        shader.vertexShader='attribute vec3 waterCell; uniform sampler2D swellGrid;\n'+
          shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
            transformed.xy += texture2D(swellGrid,waterCell.xy).rg * vec2(.12,1.) * waterCell.z;`)
      }
    }
    meshes.push(mesh)
    scene.add(mesh)
    return mesh
  }
  if(!wave){
    // Keep Fuji and the golden ridge distant. The narrowing lake has
    // a shallow horizon and progressively nearer wooded banks.
    section(360,220,(u,v)=>{
      const channel=.5-.16*smoothstep(v,.56,.93)
      const bank=smoothstep(Math.abs(u-channel),.08,.21)
      const slope=smoothstep(v,.48-.14*bank,1)
      const ridge=Math.exp(-((u-.73)**2/.045+(v-.26)**2/.04))
      const depth=98-22*ridge-lerp(0,76,slope)-bank*15*Math.sin(slope*Math.PI)
      return [u,v,depth]
    })
  }else{
    // Upper and lower outlines of the breaking lip in 500 x 336 print units.
    const top=[[0,119],[32,121],[72,81],[106,57],[150,34],[188,27],[206,33],[244,51],[252,78],[281,85],[299,108]]
    const bottom=[[0,260],[120,268],[229,252],[226,221],[202,185],[197,153],[202,121],[218,112],[251,135],[277,152],[299,108]]
    function at(path,x){
      for(let i=1;i<path.length;i++){
        const [a,b]=path[i-1],[c,d]=path[i]
        if(x<=c)return lerp(b,d,(x-a)/(c-a))
      }
      return path.at(-1)[1]
    }
    // Distant paper, Fuji and far sea. Continue the adjacent sky behind
    // the curl so moving around it cannot expose a second crest.
    section(420,220,(a,b)=>{const u=1.4*a-.4,v=1.2*b-.2
      const x=500*u,y=336*v
      const side=Math.max(0,.6-u)
      const back=u+side*(1.55-.79*smoothstep(v,.49,.62))
      if(u<0&&v<.327)return [u,v,105,.80-.22*u,Math.abs(v)]
      const signature=u<.114&&v<.327?1:0
      const sea=Math.max(signature,smoothstep(v,.61,.705))
      return [u,v,105,lerp(back,Math.abs(u),sea),Math.abs(v)+(1-signature)*side*.011*Math.sin(85*u+13*v)*smoothstep(v,.32,.5)]
    })
    // Sweep the inked cross section into the distance. The inside wall
    // turns back out under the lip and closes against the foaming rim.
    const outline=top.concat(bottom.slice(0,-1).reverse(),[[0,119]])
    function edge(a){
      const q=a*(outline.length-1),i=Math.min(outline.length-2,Math.floor(q))
      return outline[i].map((n,k)=>lerp(n,outline[i+1][k],q-i))
    }
    function depth(x,y){
      return 44+5*Math.sin(x*.017)-5*Math.exp(-((y-94)**2)/2100)+6*smoothstep(y,118,190)
    }
    // Fan from an interior spine with separate tracks for the stem and lip.
    const stem=[[0,119],[32,121],[72,81],[106,57],[150,34],[188,27],[206,33]]
    const inner=[[0,260],[120,268],[229,252],[226,221],[202,185],[197,153],[202,121]]
    for(const [upper,lower] of [[stem,inner],[[[206,33],...top.slice(7)],bottom.slice(6)]]){
      const count=upper.length-1
      section(count*36,100,(a,b)=>{
        const q=a*count,i=Math.min(count-1,Math.floor(q))
        const point=k=>lerp(lerp(upper[i][k],upper[i+1][k],q-i),lerp(lower[i][k],lower[i+1][k],q-i),b)
        const x=point(0),y=point(1)
        return [x/500,y/336,depth(x,y),x/500,y/336,1,.28]
      })
    }
    section((outline.length-1)*36,64,(a,b)=>{
      const [x,y]=edge(a),d=depth(x,y)
      const angle=b*Math.PI
      const roll=(1-smoothstep(x,201,235))*smoothstep(x,105,163)
      const claws=smoothstep(x,214,270)
      const s=x+roll*12*Math.sin(angle)-(20+35*claws)*b
      const r=y+roll*5*Math.sin(angle)+2*b+claws*4*Math.sin(480*a)*Math.sin(angle)
      const underside=a>.64&&a<.78
      const t=smoothstep(b,0,.53)
      const stripe=.5+.5*Math.sin(290*a+3*Math.sin(13*b+26*a))
      const shade=underside ? lerp(1,.6+.4*stripe,t) : 1-.16*Math.sin(angle)
      return [s/500,r/336,d+20*b,lerp(x,underside?158-65*b:x-20*b,t)/500,
        lerp(y,underside?98+28*b+12*stripe:y+10*b,t)/336,shade,.28]
    })
    const front=[[0,222],[40,251],[100,243],[140,219],[169,186],[193,196],[247,242],[285,257],[348,256],[402,231],[450,183],[481,146],[500,132]]
    section(432,98,(a,b)=>{const u=1.2*a-.2
      const v=lerp(at(front,Math.abs(u)*500)/336,1,b)
      return [u,v,36-15*b+2*Math.sin(9*u)*Math.sin(Math.PI*b),Math.abs(u),v,1,.38*Math.sin(Math.PI*b)]
    })
  }
  const size=new T.Vector2()
  const quiet=matchMedia('(prefers-reduced-motion: reduce)')
  let last=performance.now()
  function draw(guide,t){
    const u=smoothstep(t,0,1)
    guide.position.set(wave?10.5*u:5.3*Math.sin(2.5*u),wave?3*u:-u,-(wave?13:14)*u)
    guide.lookAt(guide.position.x+(wave?14-27*smoothstep(u,.45,1):7-12*u),guide.position.y+(wave?5:0),guide.position.z-30)
    guide.far=250
    guide.updateProjectionMatrix()
  }
  function beforeRender(camera,t,renderer,manual){
    const u=smoothstep(t,0,1)
    if(!manual){
      const yaw=wave ? .271*u : .066*u
      camera.position.set(0,.36,2.6).applyAxisAngle(camera.up,yaw).add(ship.position)
      camera.quaternion.identity()
      camera.rotateY(yaw)
      camera.fov=2*Math.atan(lens*Math.max(1,ratio/camera.aspect)*(1-(wave?0:.055)*u))*180/Math.PI
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld(true)
      renderer.getSize(size)
      const w=Math.min(size.x,size.y*ratio),h=w/ratio
      renderer.setScissorTest(false)
      renderer.setScissor((size.x-w)/2,(size.y-h)/2,w,h)
      renderer.setScissorTest(true)
    }
    if(!t||!opening.elements[11]){
      opening.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
      opening.premultiply(new T.Matrix4().makeScale(Math.max(1,camera.aspect/ratio),Math.max(1,ratio/camera.aspect),1))
    }
    if(water&&!quiet.matches){
      const now=performance.now()
      water.advance((now-last)/1000)
      last=now
      if(water.time!==sampledTime){
        sampledTime=water.time
        const data=field.image.data
        for(let k=0;k<water.level.length;k++){
          data[2*k]=water.east[k]
          data[2*k+1]=water.level[k]
        }
        field.needsUpdate=true
      }
    }
  }
  function dispose(){
    for(const mesh of meshes){mesh.geometry.dispose();mesh.material.dispose()}
    field?.dispose()
    paper.dispose()
  }
  return {nativePrint:true,scene,focus,draw,beforeRender,opening,reach:5,dispose}
}
