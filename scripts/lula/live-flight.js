// Short links between the longer puppet scenes. Share the terrain and ship.
set.name='Lula set'
// Native export reads the scene after render returns. Restore only on the next draw.
const flyby=group(set)
const banks=clouds.map(o=>{const bank=o.clone();flyby.add(bank);return bank})
flyby.visible=false
let priorSet=null
window.restoreFlight=()=>{
 if(!priorSet)return
 for(const [o,visible] of priorSet)o.visible=visible
 priorSet=null
 sky.position.y=0
 vessel.rotation.x=0
}
window.travel=t=>{
 priorSet=set.children.map(o=>[o,o.visible])
 const home=t<42||t>=199,plaza=t>=55&&t<86||t>=186&&t<193
 const u=home?(t>=199?1-(t-199)/9:t>=35?(t-35)/7:0):0
 set.visible=true
 set.position.set(0,0,0);set.rotation.y=0
 for(const o of set.children)o.visible=o===vessel
 stage.visible=false
 ground.group.visible=home;site.visible=plaza
 day.background.set(home?0xffefcc:0x81ceff);day.fog.color.copy(day.background);day.fog.density=plaza?.002:.012;sun.intensity=2
 vessel.scale.setScalar(3.6/span)
 vessel.rotation.z=.05*sin(t*2)
 boat.boarding.setDeployed(false)
 const h=ground.ground(0,17)
 if(home){
   vessel.position.set(0,h+1.7+u*9+.05*sin(2*t),17)
   c.position.set(7+u*4,h+3+u*7,19+sin(t*.28)*2)
 }else if(plaza){
   const p=t<62?(t-55)/7:t>=186?(193-t)/7:1
   vessel.position.set(-32,2+9*(1-p),78)
   c.position.set(-34,3+6*(1-p),85)
 }else{
   vessel.position.set(0,4+.4*sin(t),0)
   c.position.set(4*sin(t*.5),5,7)
   flyby.visible=true
   banks.forEach((o,i)=>{
     o.position.set(-9+((i*5+t*.9)%18),2.1+Math.sin(i*7)*1.25,-2-i*.85)
     o.scale.setScalar(1.3+.38*Math.sin(i))
   })
 }
 // Steer within the route and settle onto the scripted landing mark.
 const amount=t>=199?u:t>=55&&t<62?1-(t-55)/7:t>=35&&t<42?u:1
 const target=vessel.position.clone()
 // Establish the house and its tower before moving in to meet the crew.
 if(t<8){
   const push=S(t,0,8)
   c.position.set(14-3*push,h+4.8,10+2*push)
   target.set(-8,ground.ground(-14.7,17.6)+5.55-1.05*push,17)
 }
 const right=new T.Vector3().subVectors(target,c.position).cross(c.up).normalize()
 vessel.position.addScaledVector(right,r.helm.turn*amount*1.6)
 vessel.position.y+=r.helm.climb*amount*.96
 const lead=r.helm.lead||0
 vessel.position.x-=lead*.85
 vessel.position.y+=lead*(home?.74:.23)
 boat.updateGimbals(1/30,0,0,r.helm.thrust||0)
 vessel.rotation.z-=r.helm.turn*amount*.24
 vessel.rotation.x=r.helm.climb*amount*.14
 c.lookAt(target.lerp(vessel.position,.35));r.render(day,c)
}
