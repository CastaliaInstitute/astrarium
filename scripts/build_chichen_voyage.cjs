const path = require('node:path'),
  fs = require('node:fs'),
  esbuild = require('esbuild')
const app = path.resolve('parent-pwa'), out = path.resolve('artifacts/chichen')
const read = (file) => fs.readFileSync(file, 'utf8')
const data = (file) => fs.readFileSync(file).toString('base64')
// Reuse the stage's actual articulated meshes, puppet materials and ship.
const source = read(app + '/nautilus-puppets.js')
const cast = source.slice(0, source.indexOf('const field = node(scene)'))
if (!cast.endsWith('\n')) throw Error('Could not locate puppet rig boundary')
const code = cast + `
import {startJourney} from './chichen-journey.js'
const boat=createNautilus({animateBoarding:true})
boat.setPaint('nautilus')
const modelURL=document.getElementById('survey').textContent.trim()
window.journey=startJourney({renderer,wingPose,recordings:{
  chichen:'data:audio/wav;base64,${data(app+'/voices/yua/chichen.wav')}',
  maaya:'data:audio/wav;base64,${data(app+'/voices/yua/maaya.wav')}'
},workshop:{node,cloth,ball,cord},boat,cast,lula,lulaLight,route:${
  read(out + '/route.json')
},modelURL,landscape:{
  image:'data:image/jpeg;base64,${data(app+'/terrain-data/chichen/satellite.jpg')}',
  heights:'${data(app+'/terrain-data/chichen/heights.bin')}'
},earthURL:'data:image/jpeg;base64,${
  data(app + '/sky/planets/earth-blue-marble.jpg')
}'})
window.journey.then(()=>document.body.dataset.ready='true').catch(e=>{console.error(e);window.showFailure(e.message)})
`
const bundle = esbuild.buildSync({
  stdin: { contents: code, resolveDir: app },
  minify: true,
  bundle: true,
  write: false,
}).outputFiles[0].text
const html = `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Astrarium · Nautilus at Chichén Itzá</title>
<style>body{margin:0;background:#152120;color:#fff;font:14px system-ui}canvas{display:block;touch-action:none}#status{position:fixed;z-index:3;top:45%;left:50%;transform:translateX(-50%);text-align:center;background:#152120ed;padding:18px;border-radius:14px;min-width:220px}button{padding:10px 18px;border-radius:8px;cursor:pointer}footer{position:fixed;bottom:0;right:0;font-size:11px;background:#142822c9;padding:3px 7px}a{color:inherit}</style>
<body><div id=status>Opening Nautilus…</div><footer hidden><a id="aerial-credit" hidden href="https://goto.arcgisonline.com/maps/World_Imagery">Esri World Imagery · </a><a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors · ODbL</a> · <a href="https://cloudless.eox.at/">EOXCloudless 2016</a> · <button id="sources" style="font:inherit;padding:0;border:0;background:none;text-decoration:underline;color:inherit">Credits</button></footer>
<dialog id="map-credits" style="max-width:min(80vw,450px);font:15px/1.5 system-ui;border:0;border-radius:12px">
<strong>Chichén Itzá map</strong>
<p>EOxCloudless by EOX IT Services GmbH. Contains modified Copernicus Sentinel data 2016. <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Cropped and color adjusted.</p>
<p>Relief produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.</p>
<div id="language-credit"></div><form method="dialog"><button>Close</button></form></dialog>
<dialog id="maya" lang="es" style="width:min(94vw,950px);max-height:88vh;border:0;border-radius:18px;background:#fdf9f0;color:#193c38;font:16px/1.5 system-ui">
<style>#maya th,#maya td{padding:9px;text-align:left;border-bottom:1px solid #d0ddd6}#maya td:nth-child(2){font-weight:700}#maya button{padding:9px 12px;border:0;border-radius:12px}#maya input{max-width:175px;display:block;margin-top:6px}#maya header{position:sticky;top:-16px;padding:14px;background:#fdf9f0}#maya table{width:100%;border-collapse:collapse}@media(max-width:650px){#maya td{display:block;border:none;padding:3px}#maya th{display:none}#maya tr{display:block;margin-bottom:16px;border-bottom:1px solid #9aa}#maya input{max-width:100%}}@media print{
 @page{margin:12mm;size:A4}
 html,body{background:white;color:#183831}
 body>:not(#maya),#maya button,#maya input,#maya td:last-child,#maya th:last-child,#maya>p,#maya audio{display:none!important}
 #maya[open]{display:block;position:static;width:auto!important;padding:0;margin:0;max-width:none;max-height:none!important;overflow:visible;inset:auto;font-size:10pt!important}
 #maya::backdrop{background:transparent}
 #maya header{position:static;padding:0 0 3mm}
 #maya table{display:table}#maya tr{display:table-row}#maya td,#maya th{display:table-cell;padding:1.4mm;border-bottom:1px solid #ccd}
 #maya-credit{font-size:8pt}
}</style>
<header><strong>Maaya t’aan · Guía para adultos</strong> <button id="start-maya" disabled style="background:#165e57;color:white">Con Mar</button> <button id="full-maya" disabled>Desde el inicio</button> <button id="print-maya">Imprimir · Print</button></header>
<p>Dos grabaciones de Aaron Tamay. Para las demás intervenciones, lee en vivo o añade audios con permiso. Se usan solo en esta pestaña. Si hay una voz yua instalada, se usa para las intervenciones sin grabación.</p>
<p>Two recorded pronunciations are included. Read the remaining cues live or choose short speech clips you have permission to use. They stay in this tab until you reload. A matching Yucatec Maya voice, if installed, reads cues without recordings.</p>
<audio></audio><table><thead><tr><th>Tiempo</th><th>Maaya t’aan</th><th>Español · English</th><th>Audio</th></tr></thead><tbody></tbody></table>
<div id="maya-credit"></div>
</dialog>
<script>
document.getElementById('sources').onclick=()=>document.getElementById('map-credits').showModal()
window.showFailure=function(reason){
 document.body.dataset.failed='true'
 const panel=document.getElementById('status')
 panel.hidden=false
 panel.textContent=reason||'The journey could not start.'
 const retry=document.createElement('button')
 retry.textContent='Try again'
 retry.onclick=()=>location.reload()
 panel.append(document.createElement('p'),retry)
}
addEventListener('error',()=>window.showFailure('The 3D scene could not start. Check WebGL support or try another browser.'))
document.addEventListener('webglcontextlost',()=>window.showFailure('The browser stopped rendering the scene.'),true)
</script>
<script id="survey" type="application/octet-stream">MODEL_URL</script><script>${bundle}</script></body></html>`
fs.writeFileSync(out + '/index.html', html.replace('MODEL_URL', 'site.bin'))
fs.copyFileSync(out + '/chichen-itza.glb.gz', out + '/site.bin')
fs.writeFileSync(
  out + '/nautilus.html',
  html.replace(
    'MODEL_URL',
    'data:application/octet-stream;base64,' + data(out + '/site.bin'),
  ),
)

// The demo waits for one deliberate boarding gesture to unlock narration.
// Reuse the deployed grounds file, or include it in the offline edition.
const demo = html.replace('<body>', '<body data-demo>').replace(
  '<title>Astrarium · Nautilus at Chichén Itzá</title>',
  '<title>Nautilus · The Serpent of Light | Astrarium</title>',
)
fs.mkdirSync(out + '/demo', {recursive:true})
fs.writeFileSync(out + '/demo/index.html', demo.replace('MODEL_URL','../site.bin'))
const offline='Nautilus-Chichen-Itza.html'
fs.writeFileSync(out+'/'+offline,demo.replace('MODEL_URL','data:application/octet-stream;base64,'+data(out+'/site.bin')))
require('node:child_process').execFileSync('zip',['-q','-j','-9','Nautilus-Chichen-Itza.zip',offline],{cwd:out})

// The projection edition keeps setup separate from the wordless stage.
const session = html.replace('<body>', '<body data-missions>'+read(app+'/expedition-desk.html'))
  .replace('<title>Astrarium · Nautilus at Chichén Itzá</title>', '<title>First Flights · Chichén Itzá</title>')
fs.mkdirSync(out+'/missions',{recursive:true})
fs.writeFileSync(out+'/missions/index.html',session.replace('MODEL_URL','../site.bin'))
fs.writeFileSync(out+'/First-Flights.html',session.replace('MODEL_URL','data:application/octet-stream;base64,'+data(out+'/site.bin')))

const listeningData=require('node:child_process').execFileSync(process.execPath,['--input-type=module','-e', "import {sounds} from './scripts/mission-samples.mjs';process.stdout.write(JSON.stringify(sounds))"],{encoding:'utf8',maxBuffer:4000000})
const little = html.replace('<body>', '<body data-little>'+read(app+'/little-stage.html')+'<script type="application/json" id="little-samples">'+listeningData+'</script>')
  .replace('<title>Astrarium · Nautilus at Chichén Itzá</title>', '<title>Lula and the Little Shadow · Astrarium</title>')
fs.mkdirSync(out+'/toddler',{recursive:true})
fs.writeFileSync(out+'/toddler/index.html',little.replace('MODEL_URL','../site.bin'))
fs.writeFileSync(out+'/Little-Shadow.html',little.replace('MODEL_URL','data:application/octet-stream;base64,'+data(out+'/site.bin')))
