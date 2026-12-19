// Synchronize scene readiness without replacing the camera or covering flight.
let trip, live=false
export const transit={
  get active(){return !!trip},
  get available(){return live&&!trip},
  // Hold the tour at its first waypoint until the ground below the
  // vehicle has rendered. Give a failed imagery service a bounded wait.
  terrain(ready){
    const t=trip
    if(!t?.loading||t.arrival)return false
    t.terrainStart??=performance.now()
    t.waiting=!ready&&performance.now()-t.terrainStart<45000
    return t.waiting
  },
  track(promise){
    const t=trip
    if(t?.loading&&!t.arrival){
      t.pending++
      const done=()=>{t.pending--}
      promise.then(done,done)
    }
    return promise
  },
  async go(name,load){
    const t=trip={pending:0,loading:true,loadStart:performance.now()}
    try{
      await load()
      t.loaded=true
    }catch(error){if(trip===t)trip=null;throw error}
  },
  frame(native=false){
    live=true
    const t=trip
    if(!t || (!native && (!t.loaded || t.waiting || (t.pending && performance.now()-t.loadStart<30000))))return
    trip=null
  },
  camera(camera){return camera}
}
