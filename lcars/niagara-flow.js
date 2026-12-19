// One open channel per radial sector, in metres, seconds and m²/s.
// Conservative Rusanov flux for shallow water with lateral depth exchange.
// The source DEM measures the surface, so bed depth and inflow are modeled.
export function channels(count,rows=32){
  const n=count*rows,h=new Float32Array(n),q=new Float32Array(n)
  const dh=new Float32Array(n),dq=new Float32Array(n)
  const step=.05,dx=3.5,g=9.81
  let time=0,accumulator=0
  for(let i=0;i<n;i++){h[i]=1.5;q[i]=6}
  function update(){
    time+=step
    dh.fill(0);dq.fill(0)
    for(let a=0;a<count;a++){
      const start=a*rows
      let left=1.55+.12*Math.sin(time*1.7+a*.31)+.06*Math.cos(a*1.4-time*.8)
      let flux=left*(4.3+.42*Math.sin(a*.22+time*.7))
      for(let j=0;j<=rows;j++){
        const k=start+j,end=j===rows
        const right=end?.08:h[k],out=end?0:q[k]
        const u=flux/left,v=out/right
        const speed=Math.max(Math.abs(u)+Math.sqrt(g*left),Math.abs(v)+Math.sqrt(g*right))
        const mass=.5*step/dx*(flux+out-speed*(right-left))
        const momentum=.5*step/dx*(flux*u+out*v+.5*g*(left*left+right*right)-speed*(out-flux))
        if(j){dh[k-1]-=mass;dq[k-1]-=momentum}
        if(!end){
          dh[k]+=mass;dq[k]+=momentum
          if(a){
            const exchange=.018*(h[k-rows]-right)
            dh[k]+=exchange;dh[k-rows]-=exchange
          }
        }
        left=right;flux=out
      }
    }
    for(let k=0;k<n;k++){
      h[k]=Math.max(.06,h[k]+dh[k])
      q[k]=(q[k]+dq[k]+step*g*h[k]*.003)/(1+step*.002*Math.abs(q[k])/(h[k]*h[k]))
    }
  }
  function advance(dt){
    accumulator+=Math.min(.25,Math.max(0,dt))
    while(accumulator>=step){update();accumulator-=step}
  }
  return {h,q,advance,rows,dx,get time(){return time}}
}
