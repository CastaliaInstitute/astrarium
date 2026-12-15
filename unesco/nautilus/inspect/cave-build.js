// CPU-side preparation only. Nothing here owns a canvas or changes the active scene.
export function caveBuffer(modules,panel,release){
  let pending;
  function discard(){
    const old=pending;
    pending=undefined;
    if(old?.value)release(old.value);
  }
  function prepare(site){
    const id=String(site);
    if(pending?.id===id)return pending.ready;
    discard();
    if(!Object.hasOwn(modules,id))return;
    const job=pending={id};
    job.ready=modules[id]().then(async module=>{
      if(pending!==job)return;
      const generator=(module.createCarlsbad??module.createMammoth)(panel);
      while(pending===job){
        const until=performance.now()+(job.requested?8:3);
        do{
          const result=generator.next();
          if(result.done)return job.value=result.value;
        }while(performance.now()<until);
        if(job.requested)await new Promise(resolve=>setTimeout(resolve,0));
        else await new Promise(resolve=>requestAnimationFrame(resolve));
      }
      generator.return();
    }).catch(error=>{
      if(pending===job){
        pending=undefined;
        console.warn('Cave preparation failed',error);
      }
    });
    return job.ready;
  }
  return {
    prepare,discard,
    async take(id,current){
      const ready=prepare(id);
      const job=pending;
      if(!job)return;
      job.requested=true;
      const value=await ready;
      if(job!==pending||!current())return;
      pending=undefined;
      return value;
    },
    waiting(){return !!pending&&!pending.value}
  };
}

// Area-weighted vertex normals in bounded sections for the large indexed shells.
export function* normals(mesh){
  const p=mesh.attributes.position.array,index=mesh.index.array;
  const n=new Float32Array(p.length);
  for(let k=0;k<index.length;k+=3){
    if(k%24576===0)yield;
    const a=3*index[k],b=3*index[k+1],c=3*index[k+2];
    const ux=p[c]-p[b],uy=p[c+1]-p[b+1],uz=p[c+2]-p[b+2];
    const vx=p[a]-p[b],vy=p[a+1]-p[b+1],vz=p[a+2]-p[b+2];
    const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
    for(let i=k;i<k+3;i++){
      const j=3*index[i];
      n[j]+=x;n[j+1]+=y;n[j+2]+=z;
    }
  }
  for(let i=0;i<n.length;i+=3){
    if(i%24576===0)yield;
    const inv=1/(Math.sqrt(n[i]**2+n[i+1]**2+n[i+2]**2)||1);
    n[i]*=inv;n[i+1]*=inv;n[i+2]*=inv;
  }
  return n;
}
