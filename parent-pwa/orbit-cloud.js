import * as T from './vendor/three.module.js'

// Accelerated two-body visualization from the catalog epoch, not tracking data.
export function orbitCloud(globe,home,add){
  const groups=[],start=performance.now()
  const scratch=new T.Vector3()
  const accelerated=!!window.NautilusGL
  const clock={value:0}
  let last=-Infinity
  function solve(row,t,out){
    const [, , ,a,e,inc,node,arg,m,n]=row
    const mean=(m+n*t)%(2*Math.PI)
    let E=mean
    for(let k=0;k<5;k++)E-=(E-e*Math.sin(E)-mean)/(1-e*Math.cos(E))
    const angle=Math.atan2(Math.sqrt(1-e*e)*Math.sin(E),Math.cos(E)-e)+arg
    const r=Math.max(1.001,a*(1-e*Math.cos(E)))
    const lon=node+Math.atan2(Math.sin(angle)*Math.cos(inc),Math.cos(angle))-t*7.292115e-5
    return out.setFromSphericalCoords(r,Math.acos(Math.sin(inc)*Math.sin(angle)),lon)
  }
  fetch('./atlas-data/orbits.json').then(r=>r.json()).then(({rows,epoch})=>{
    for(const payload of [true,false]){
      const list=rows.filter(row=>row[2]===payload)
      const positions=new T.BufferAttribute(new Float32Array(list.length*3),3)
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',positions)
      const points=new T.Points(geo,new T.PointsMaterial({color:payload?0xb1ffef:0xffb27b,
        transparent:true,opacity:payload ? .52 : .34,depthWrite:false,sizeAttenuation:false,size:1.15}))
      if(accelerated){
        const elements=new T.BufferAttribute(new Float32Array(list.length*4),4)
        for(let i=0;i<list.length;i++){
          const row=list[i]
          positions.setXYZ(i,row[3],row[4],row[5])
          elements.setXYZW(i,row[6],row[7],row[8],row[9])
        }
        geo.setAttribute('elements',elements)
        points.material.onBeforeCompile=shader=>{
          shader.uniforms.orbitTime=clock
          shader.vertexShader='attribute vec4 elements; uniform float orbitTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
            float ecc=position.y;
            float meanAnomaly=mod(elements.z+elements.w*orbitTime,6.28318530718);
            float anomaly=meanAnomaly;
            for(int j=0;j<5;j++){
              anomaly-=(anomaly-ecc*sin(anomaly)-meanAnomaly)/(1.-ecc*cos(anomaly));
            }
            float angle=atan(sqrt(1.-ecc*ecc)*sin(anomaly),cos(anomaly)-ecc)+elements.y;
            float radius=max(1.001,position.x*(1.-ecc*cos(anomaly)));
            float nodeAngle=elements.x-orbitTime*7.292115e-5;
            float east=sin(angle)*cos(position.z);
            float north=cos(angle);
            vec3 transformed=radius*vec3(north*sin(nodeAngle)+east*cos(nodeAngle),
              sin(position.z)*sin(angle),north*cos(nodeAngle)-east*sin(nodeAngle));
          `)
        }
      }
      points.name=payload?'Satellite payloads':'Other orbital objects'
      points.frustumCulled=false
      points.visible=false
      points.rotation.y=Math.PI/2
      globe.add(points)
      const check=document.getElementById(payload?'layer-satellite':'layer-debris')
      check.parentElement.append(' · '+list.length.toLocaleString())
      groups.push({positions,list,points,check})
      if(payload)for(const row of list){
        const [id,name]=row
        add({...home,name,kind:'Satellite',info:'NORAD '+id+' · Simulated from '+epoch.slice(0,10),
          point:seconds=>solve(row,(seconds*1000-start)*.025,new T.Vector3())},id===20580?'Hubble':String(id))
      }
    }
  }).catch(()=>{document.getElementById('atlasWarning').textContent='Orbit catalog unavailable.'})
  return (visible,now)=>{
    if(accelerated){
      clock.value=(now-start)*.025
      for(const {points,check} of groups)points.visible=visible&&check.checked
      return
    }
    const update=now-last>=180
    for(const {positions,list,points,check} of groups){
      const enabled=visible&&check.checked
      if(enabled&&(!points.visible||update)){
        for(let i=0;i<list.length;i++)solve(list[i],(now-start)*.025,scratch).toArray(positions.array,i*3)
        positions.needsUpdate=true
      }
      points.visible=enabled
    }
    if(update)last=now
  }
}
