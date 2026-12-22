// Opened by an adult gesture. The stage never contains the controls.
let desk
export function openDesk(cue, guide) {
  if (desk && !desk.closed) {
    desk.focus()
    return
  }
  desk = window.open('', '_blank', 'popup,width=470,height=680')
  if (!desk) return
  const doc = desk.document
  doc.title = 'Nautilus • Puppet desk'
  doc.body.innerHTML = `
    <style>
      *{box-sizing:border-box}body{margin:0;padding:26px;background:#102630;color:#fff4da;font:16px system-ui}
      h1{font:32px Georgia;margin:0 0 16px}h2{font-size:12px;text-transform:uppercase;letter-spacing:2px;color:#9fd8d3;margin:22px 0 10px}
      section{display:grid;grid-template-columns:1fr 1fr;gap:8px}
      button{font:inherit;min-height:49px;cursor:pointer;color:inherit;background:#224653;border:1px solid #426572;border-radius:10px}
      button:hover,button:focus-visible{background:#316272}button:active{transform:translateY(1px)}
      button:first-child{color:#172e36;background:#f3bd72}
      #flight{display:grid;place-items:center;min-height:135px;touch-action:none;cursor:crosshair;user-select:none;border-radius:15px;background:radial-gradient(circle at 50% 100%,#c17d62,#31596a 70%,#244453)}
      small{display:block;color:#b7d0d4;margin-top:15px;line-height:1.5}
    </style>
    <h1>Nautilus</h1>
    <section><button data-cue="live">Live show</button><button data-cue="pause">Pause / resume</button>
    <button data-cue="meadow">Meadow</button><button data-cue="cabin">Cabin</button>
    <button data-cue="story">Story from start</button><button data-cue="drum">Drum room</button><button data-cue="chichen" >Chichén Itzá</button><button data-cue="spanish">Spanish on / off</button></section>
    <h2>Perform</h2>
    <section><button data-cue="pip">Pip hops</button><button data-cue="mimo">Mimo’s flower</button>
    <button data-cue="bruno">Bruno waves</button><button data-cue="tap">Tap drum</button></section>
    <h2>Fly Lula</h2><div id="flight">Drag here to guide Lula</div>
    <small>Live show varies the scenes and actions. Choose a room to stay there. The story follows its own timeline. Tap drum opens the drum room.</small>`
  doc.querySelectorAll('button').forEach((b) =>
    b.onclick = () => cue(b.dataset.cue)
  )
  if (
    location.pathname === '/puppets/' ||
    location.pathname === '/puppets/index.html'
  ) {
    const journey = doc.createElement('button')
    journey.textContent = 'Board Nautilus · Chichén Itzá'
    journey.style.gridColumn = 'span 2'
    journey.onclick = () => {
      window.location.assign('/puppets/chichen-itza/')
    }
    doc.querySelector('section').append(journey)
  }
  const flight = doc.getElementById('flight')
  function move(e) {
    const rect = flight.getBoundingClientRect()
    guide(
      (e.clientX - rect.left) / rect.width,
      (e.clientY - rect.top) / rect.height,
    )
  }
  flight.onpointerdown = (e) => {
    flight.setPointerCapture(e.pointerId)
    move(e)
  }
  flight.onpointermove = (e) => {
    if (flight.hasPointerCapture(e.pointerId)) move(e)
  }
  window.addEventListener('pagehide', () => desk.close(), { once: true })
}
