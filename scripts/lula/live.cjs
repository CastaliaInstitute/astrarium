// Compile the existing puppet directors into offline Reality View modules.
const fs=require('node:fs'),path=require('node:path')
const root=path.resolve(__dirname,'../../parent-pwa')
const render=process.env.LULA_RENDER_ROOT||'/tmp/lula/paper'
const read=p=>fs.readFileSync(p,'utf8'), local=f=>read(path.join(__dirname,f)), pwa=f=>read(path.join(root,f))
function section(source,start,end){
 const a=source.indexOf(start),b=source.indexOf(end,a+start.length)
 if(a<0||b<0)throw Error('Missing Lula director section '+start)
 return source.slice(a,b)
}
const modules={}
const performances=path.resolve(root,'../player/projectorlauncher/build/episodeAssets/lula/festival-shots.json')
modules['/saucer-terrain.js']=pwa('saucer-terrain.js').replace(' : 256;', ' : 80;').replace('distance>350','distance>48')
modules['/actors.js']=pwa('nautilus-puppets.js').split('const wingPose=dressDragonfly')[0]
 .replace(/const renderer = new T.WebGLRenderer[^]*?document.body.append\(renderer.domElement\)/,'')+
 '\nexport {stage,cast,lula,wings,halo,ball,lulaLight}'
modules['/xibalba/episode.js']=pwa('xibalba/night.js').split('const pyramid=model')[0]
 .replace('camera.position.set(.26','camera.position.set(.08')+
 'return {scene,draw,go(u){if(room!==2){enter(2);props.clear()}solved=u>89;start=solved?89000:-2000}}}'
modules['/live-director.js']=`
import {script} from './episode.mjs'
export async function prepare(r){
 const shots=${read(performances)},faces=${read(path.join(path.dirname(performances),'festival-faces.json'))},phrases=${local('phrases.json')}
 ${['children','paper','theatre'].map(f=>'await ('+require('./'+f+'.cjs').toString().replace('res = 512','res = 160')+')();').join('\n')}
 ${section(local('feature.cjs'),'const T = await import','      },\n      JSON.parse').replace('renderer: r,','').replace('r.setSize(1280, 720);','')}
 ${section(local('actors.cjs'),'window.capture =','return r.domElement.toDataURL')}
 };
 // The driveway's instanced canopy intersects the live close cameras.
 for(const o of ground.group.children)if(o.userData.terrainForest)o.visible=false
 ground.group.updateMatrixWorld(true)
 site.updateMatrixWorld(true)
 for(const tree of [ground.group,site]){
    tree.traverse(o=>{o.matrixAutoUpdate=false;o.matrixWorldAutoUpdate=false})
 }
 const score=script(shots)
 return {score,draw(scene,seconds){
   window.restoreFlight()
   stage.visible=true
   const t=scene.offset+Math.min(scene.seconds-0.00001,seconds)
   if(scene.kind==='puppets')return ext(scene.index,Math.floor(t*24))
   day.children.forEach(o=>{if(o.name==='Lula set')o.visible=false})
   if(scene.kind==='travel')travel(t)
   else capture(Math.floor(t*24))
 }}
}`
modules['/live-extended.js']=local('extended.js').replace('return (idx, frame) => {',local('live-flight.js')+'\n return (idx, frame) => {set.visible=true;stage.visible=true;lula.visible=true;')
 .replace('new T.SphereGeometry(1, 32, 18)','new T.SphereGeometry(1, 12, 8)')
 .replace('radius,radius,height,48','radius,radius,height,20')
 .replace('if(water) waterSurface',`if(air)for(const cloud of clouds){
    cloud.position.x-=r.helm.turn*.85+(r.helm.lead||0)*1.15
    cloud.position.y-=r.helm.climb*.65
  }
  if(water) waterSurface`)
 .replace(/return r.domElement.toDataURL.*;/,'')
modules['/live-director.js']=modules['/live-director.js'].replace('/extended.js','/live-extended.js')
modules['/live-extended.js']=modules['/live-extended.js'].replace('/cenote.js','/live-cenote.js')

const dest=path.resolve(root,'../player/projectorlauncher/build/episodeAssets/lula')
const put=(key,value)=>{
 const target=path.join(dest,key)
 fs.mkdirSync(path.dirname(target),{recursive:true})
 fs.writeFileSync(target,value)
}
for(const key of ['live.js','festival.js','episode.mjs','cloth.js','native.html'])modules['/'+key]=local(key)
modules['/live-cenote.js']=local('cenote.js')
modules['/limestone.png']=fs.readFileSync(path.join(__dirname,'limestone.png'))
for(const [key,value] of Object.entries(modules))put(key,value)
console.log('Staged Reality View script in',dest)

import('./episode.mjs').then(({script})=>put('/score.json',JSON.stringify(script(JSON.parse(read(performances))))))
