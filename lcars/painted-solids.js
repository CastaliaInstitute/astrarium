import * as T from './vendor/three.module.js'

// Build fronts on the original painting rays, then carry their edges
// into the scene. Only a change of viewpoint exposes the return faces.
export function paintedSolids(scene,map,project,w,h){
  const nodes=[]
  function solid(points,depth,thickness,returnUV=(x,y)=>[x,y]){
    const path=new T.Shape()
    points.forEach(([x,y],i)=>i?path.lineTo(x,y):path.moveTo(x,y))
    path.closePath()
    const geo=new T.ExtrudeGeometry(path,{depth:1,bevelEnabled:false})
    const {uv,position}=geo.attributes
    const colors=[]
    for(let i=0;i<position.count;i++){
      const x=position.getX(i),y=position.getY(i),back=position.getZ(i)
      const p=project(x,y,depth(x,y))
      position.setXYZ(i,p.x,p.y,p.z-thickness*back)
      // Use the adjacent pigment for the thickness, so the return has
      // real texel area even where the original ray grazes the edge.
      const [tx,ty]=back?returnUV(x,y):[x,y]
      uv.setXY(i,tx/w,1-ty/h)
      const light=1-.33*back
      colors.push(light,light,light)
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geo.computeVertexNormals()
    const m=new T.Mesh(geo,new T.MeshBasicMaterial({map,vertexColors:true,side:T.DoubleSide,toneMapped:false}))
    scene.add(m);nodes.push(m)
  }
  function dispose(){for(const m of nodes){m.geometry.dispose();m.material.dispose()}}
  return {solid,dispose}
}

export function buildForeground(scene,id,map,project){
  const {solid,dispose}=paintedSolids(scene,map,project,400,300)
  if(id===19){
    // Rain cape and the pleated umbrella, with a raised central hub.
    const rim=[[259,206],[263,186],[270,181],[282,184],[298,197],[297,214],[292,230],[281,231],[268,224]]
    const hub=[291,201]
    const cone=(x,y)=>11.65+.037*Math.hypot(x-hub[0],y-hub[1])
    for(let i=0;i<rim.length;i++)solid([hub,rim[i],rim[(i+1)%rim.length]],cone,.05)
    solid([[213,226],[228,211],[243,214],[255,228],[239,238],[232,252]],x=>13.5-.025*(x-215),.12,(x,y)=>[x+2,y+1])
  }else if(id===22){
    // The bridge rises away toward the left. Set rail heights from the
    // painted curve, keeping the opening between the rails clear.
    const depth=x=>1/(.047+.000098*x)
    const height=x=>185+.00073*(x-42)**2
    for(let x=18;x<187;x+=13){
      const r=x+13
      for(const offset of [0,9]){
        const a=height(x)+offset,b=height(r)+offset
        solid([[x,a],[r,b],[r,b+2.6],[x,a+2.6]],depth,.1,(x,y)=>[x,y+1.4])
      }
    }
    for(const x of [45,82,124,166]){
      const y=height(x)
      solid([[x-2,y-5],[x+2,y-5],[x+2,y+22],[x-2,y+22]],q=>depth(q)-.08,.14,(x,y)=>[x+1.2,y])
    }
  }else if(id===0){
    // Recess the street behind the outer face of the gate.
    const depth=x=>14+.060*(x-166)
    solid([[173,126],[239,53],[263,180],[244,184],[221,102],[199,121],[214,204],[199,220]],depth,.83,(x,y)=>[x+9,y-4])
    solid([[92,51],[177,53],[177,99],[91,95]],x=>13.4+.003*x,.8,(x,y)=>[x+6,y-3])
    solid([[93,95],[177,99],[167,124],[79,120]],x=>13.5+.002*x,.28,(x,y)=>[x+4,y-2])
  }
  return dispose
}
