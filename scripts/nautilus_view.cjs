const fs = require('node:fs')
const folder = 'artifacts/nautilus-model/'
const bundle = require('esbuild').buildSync({
  entryPoints: ['scripts/nautilus_view.js'],
  bundle: true,
  minify: true,
  write: false,
}).outputFiles[0].text
const boarding = process.argv.includes('--boarding')
const media = Object.entries(boarding ? {crew:'boarding.glb'} : {
  crew: 'crew.glb',
  plain: 'nautilus.stl',
  flight: 'nautilus-flight.stl',
  bar: 'flight-handle.stl',
}).map(([id, f]) =>
  '<script type="application/octet-stream" id="' + id + '">' +
  fs.readFileSync(folder + f).toString('base64') + '</script>'
).join('')
fs.copyFileSync(
  'parent-pwa/vendor/THREE-LICENSE.txt',
  folder + 'THREE-LICENSE.txt',
)
fs.writeFileSync(
  folder + (boarding ? 'boarding.html' : 'index.html'),
  `<!doctype html><html lang=en><meta charset=utf-8><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Nautilus · Model workshop</title><style>
body{margin:0;height:100dvh;background:radial-gradient(ellipse at 45% 48%,#244851,#091c25 75%);color:#fff2d8;font:15px system-ui;overflow:hidden}
canvas{position:absolute;inset:9% 0 auto;width:100%;height:77%;touch-action:none;cursor:grab}
header,nav{text-shadow:0 1px 4px #000;position:absolute;left:0;right:0;text-align:center;pointer-events:none}
header{top:4%}nav{bottom:4%}h1{font:normal clamp(28px,5vh,48px) Georgia;letter-spacing:.04em;margin:0 0 6px}output{color:#bcdad6}button{pointer-events:auto;background:#14323b;color:inherit;border:1px solid #658687;border-radius:25px;font:inherit;min-height:44px;padding:8px clamp(6px,1.9vw,22px)}button[aria-pressed=true]{background:#ffde9b;color:#192b32}p{margin:10px 0 0;color:#bbd2d4;font-size:13px}
@media(max-width:560px){button{padding-inline:5px}button,p{font-size:12px}}@media(max-height:480px){header{top:2%}nav{bottom:2%}p{display:none}}
</style><body><header><h1>Nautilus</h1><output>Opening the workshop…</output></header>
${boarding ? `<style>canvas{top:16%;height:64%}header{top:2%}nav{bottom:2%}a{pointer-events:auto;color:#ffde9b}nav{z-index:1}button{padding-inline:clamp(6px,1.6vw,20px)}@media(max-height:480px){h1{display:none}}</style>
<nav id="boarding" aria-label="Assembly steps"><button>Dogs</button> <button>Rear</button> <button>Mimo</button> <button>Perch</button> <button>Lula</button><p>Drag to rotate · <a href="Lula-perch.zip">Get the perch</a> · <a href="Nautilus.zip">Cabin kit</a></p></nav>` : `<style>#vector{pointer-events:auto;margin:0 auto 8px;color:#ffde9b;font-size:13px}#vector input{vertical-align:middle;width:min(22vw,130px);accent-color:#ffde9b}#vector button{min-height:32px;padding:4px 10px}</style>
<nav><div id="station" hidden style="margin-bottom:8px"><select aria-label="Interior viewpoint" style="pointer-events:auto;background:#14323b;color:#ffde9b;font:inherit;border:1px solid #658687;border-radius:18px;padding:6px 12px"><option value="0">Console overview</option><option value="-1">Rear left dashboard</option><option value="1">Rear right dashboard</option></select></div><div id="vector" hidden><label>Pitch <input type="range" value="0"></label> <label>Yaw <input type="range" value="0"></label> <button>Center</button><br><label>Glass transparency <input id="glass" type="range" min="0" max="100" value="70"></label></div><button>Crew</button> <button>Flight</button> <button>Miniature</button> <button>String rig</button> <button>Cockpit</button> <button>Inside</button><p>Drag to turn · Pinch or scroll to zoom · Double-click to reset</p></nav>`}
${media}<script type="application/json" id="holes">${
    fs.readFileSync(folder + 'suspension.json')
  }</script><script>${bundle}</script></body></html>`,
)
