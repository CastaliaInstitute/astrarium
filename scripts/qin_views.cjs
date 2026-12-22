const {chromium}=require('playwright');
const fs=require('node:fs'), path=require('node:path');
const folder=path.resolve(__dirname,'../artifacts/flito/qin');
const root=path.resolve(__dirname,'../parent-pwa');
const [name='scan', yaw='0', tilt='0']=process.argv.slice(2);
(async()=>{
 const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
 try {
 const page=await browser.newPage();
 await page.route('**/*',r=>{
   const url=new URL(r.request().url()).pathname;
   if(url==='/')return r.fulfill({contentType:'text/html',body:'<body></body>'});
   return r.fulfill({path:url==='/object.glb'?(name==='scan'?path.join(root,'heritage/qin/warrior.glb'):path.join(folder,name+'.glb')):path.join(root,url)});
 });
 await page.goto('http://localhost/');
 const views=await page.evaluate(async({yaw,tilt})=>{
   const T=await import('/vendor/three.module.js');
   const {GLTFLoader}=await import('/vendor/GLTFLoader.js');
   const model=(await new GLTFLoader().loadAsync('/object.glb')).scene;
   const scene=new T.Scene(), holder=new T.Group(), pivot=new T.Group();
   scene.add(pivot); pivot.add(holder);holder.add(model);
   holder.rotation.x=Number(tilt)*Math.PI/180;
   const bounds=new T.Box3().setFromObject(holder,true);
   holder.position.sub(bounds.getCenter(new T.Vector3()));
   const size=bounds.getSize(new T.Vector3()), span=Math.max(...size.toArray())*0.55;
   const camera=new T.OrthographicCamera(-span,span,span,-span,0.001*span,20*span);
   camera.position.z=5*span;
   const light=new T.DirectionalLight(0xfff6ed,2.6);
   light.position.set(-3,5,4);
   scene.add(light,new T.HemisphereLight(0xfffaff,0xbab1aa,1.5));
   let triangles=0;
   model.traverse(m=>{if(m.isMesh){
     triangles+=(m.geometry.index||m.geometry.attributes.position).count/3;
     if(!m.geometry.attributes.color&&!m.material.map)m.material=new T.MeshStandardMaterial({color:0xb58665});
   }});
   const renderer=new T.WebGLRenderer({alpha:true,antialias:true});
   renderer.setSize(768,768);
   return {size,triangles,images:[0,90,180,270].map(a=>{
     pivot.rotation.y=(Number(yaw)+a)*Math.PI/180;
     renderer.render(scene,camera);
     return renderer.domElement.toDataURL().split(',')[1];
   })};
 },{yaw,tilt});
 console.log(views.size,views.triangles);
 fs.mkdirSync(folder,{recursive:true});
 views.images.forEach((data,i)=>fs.writeFileSync(path.join(folder,name+'-'+i*90+'.png'),Buffer.from(data,'base64')));
 } finally {await browser.close()}
})();
