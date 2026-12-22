const fs=require('node:fs'),path=require('node:path');
const dir=path.resolve(__dirname,'../artifacts/flito/lid-study');
process.chdir(dir);
require('esbuild').buildSync({entryPoints:[path.join(__dirname,'lid_compare.js')],bundle:true,minify:true,outfile:path.join(dir,'viewer.js')});
for(const [source,file] of [['544848.jpg','front.jpg'],['544848-alt.jpg','side.jpg'],['lid.glb','original.glb']])fs.copyFileSync('../thebes/'+source,file);
for(const id of ['original','refined'])fs.writeFileSync(id+'.js','window.'+id+'Data="'+fs.readFileSync(id+'.glb').toString('base64')+'";');
