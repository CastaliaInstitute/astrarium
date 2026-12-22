const fs=require('node:fs'),path=require('node:path');
const dir=path.resolve(__dirname,'../artifacts/flito/lid-texture');
process.chdir(dir);
require('esbuild').buildSync({entryPoints:[path.join(__dirname,'lid_compare.js')],bundle:true,minify:true,outfile:path.join(dir,'viewer.js')});
for(const file of ['front.jpg','side.jpg','refined.glb'])fs.copyFileSync('../lid-study/'+file,file);
for(const [id,file] of [['original','refined'],['refined','textured']])fs.writeFileSync(id+'.js','window.'+id+'Data="'+fs.readFileSync(file+'.glb').toString('base64')+'";');
