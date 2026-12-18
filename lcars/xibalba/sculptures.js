import * as T from '../vendor/three.module.js'
import {stoneMaterial} from './surfaces.js?v=masonry2'

// Sculptural studies after the supplied photographs. Retain the survey-frame
// pedestals and sculpture envelopes so the chamber flight clears both pieces.
export function restoreSculptures(temple){
  if(temple.userData.sculptures)return
  let jaguar,chac
  temple.traverse(node=>{
    if(node.name.includes('Red_Jaguar')||node.name.includes('Red Jaguar'))jaguar=node
    if(node.name.includes('sculpture_studies')||node.name.includes('sculpture studies'))chac=node
  })
  if(!jaguar||!chac)return
  temple.userData.sculptures=true
  const rounded=new T.SphereGeometry(1,26,18)
  const pos=rounded.attributes.position
  const power=n=>Math.sign(n)*Math.pow(Math.abs(n),.48)
  for(let i=0;i<pos.count;i++)pos.setXYZ(i,power(pos.getX(i)),power(pos.getY(i)),power(pos.getZ(i)))
  rounded.computeVertexNormals()
  const oval=new T.SphereGeometry(1,20,16)
  const disc=new T.CylinderGeometry(1,1,2,28)
  const red=stoneMaterial('rock',0xd54137)
  red.color.multiplyScalar(1.37)
  const jade=new T.MeshStandardMaterial({color:0x80bfaa,roughness:.31})
  const tooth=new T.MeshStandardMaterial({color:0xd9c99b})
  const groove=new T.MeshStandardMaterial({color:0x3e3027})
  const sand=stoneMaterial('rock',0xffe8b6)
  sand.color.multiplyScalar(1.13)
  const band=stoneMaterial('block',0xe3c391)
  function place(parent,material,x,y,z,w,h,d,rotation=0,geo=rounded){
    const m=new T.Mesh(geo,material)
    m.position.set(x,y,z)
    m.scale.set(w,h,d)
    m.rotation.z=rotation
    parent.add(m)
    return m
  }
  function replace(node,z){
    for(const m of node.children.slice(1))m.visible=false
    const group=new T.Group()
    node.add(group)
    group.position.set(0,17.26,z)
    return (mat,...args)=>place(group,mat,...args)
  }
  const cat=replace(jaguar,-1.65)
  cat(red,-.04,.62,0,.65,.131,.205)
  cat(groove,.015,.762,0,.48,.021,.168)
  for(const sign of [-1,1]){
    for(const x of [-.53,.49]){
      cat(red,x,.315,sign*.13,.096,.324,.083,.045*sign)
      cat(red,x-.032,.054,sign*.132,.142,.059,.091)
      for(let i=0;i<3;i++)cat(groove,x-.16,.052,sign*.13+(i-1)*.041,.012,.019,.007)
    }
    for(let j=0;j<8;j++)cat(jade,-.37+j*.126,.624+.05*Math.cos(j*3.14),sign*.206,.024,.024,.009,0,oval)
  }
  for(let j=0;j<4;j++)cat(jade,-.54,.16+j*.105,.214,.022,.022,.011,0,oval)
  cat(red,-.565,.816,.011,.168,.189,.192)
  cat(red,-.56,.773,.207,.14,.078,.071)
  cat(groove,-.56,.734,.267,.123,.027,.013)
  cat(groove,-.56,.825,.277,.047,.022,.012)
  for(const sign of [-1,1]){
    const x=-.56+sign*.085
    cat(red,-.56+sign*.148,.968,.012,.051,.053,.075,0,oval)
    cat(jade,x,.89,.205,.039,.028,.013,0,oval)
    cat(groove,x,.89,.217,.009,.011,.005,0,oval)
    cat(tooth,x,.73,.28,.014,.03,.008)
  }
  const figure=replace(chac,1.5)
  figure(sand,-.02,.155,0,.685,.167,.192)
  figure(sand,-.381,.344,0,.338,.176,.22,-1.1)
  figure(sand,-.525,.706,0,.139,.156,.163)
  figure(band,-.525,.87,0,.154,.037,.175)
  figure(sand,-.525,.681,.165,.021,.046,.036)
  figure(groove,-.525,.61,.165,.038,.006,.005)
  figure(band,-.036,.36,0,.187,.035,.168,0,disc)
  for(const sign of [-1,1]){
    figure(sand,-.525+sign*.17,.717,.008,.035,.083,.117)
    figure(groove,-.525+sign*.058,.737,.161,.029,.007,.005)
    figure(band,-.525+sign*.058,.758,.16,.041,.008,.009,-sign*.1)
    figure(sand,.197,.329,.105*sign,.304,.107,.097,.535)
    figure(sand,.448,.241,.105*sign,.083,.224,.094,.08)
    figure(sand,.526,.051,.105*sign,.154,.057,.093)
    for(const y of [.125,.163,.34,.376])figure(band,.45,y,.105*sign,.093,.016,.105)
    figure(sand,-.451,.367,sign*.198,.079,.247,.065,.397)
    figure(sand,-.244,.24,sign*.206,.203,.063,.065,.51)
    for(let i=0;i<3;i++)figure(band,-.232+i*.028,.252+i*.016,sign*.207,.012,.076,.075,.51)
    figure(sand,-.094,.331,sign*.157,.084,.045,.068,.21)
  }
}
