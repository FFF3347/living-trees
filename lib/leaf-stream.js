import {orientInWind,windState} from './orientation.js';
// A deterministic clock for capture and hosts without a module worker.
// Keep broad contact samples separate from the pose sent to the GPU.
export function sampledContacts(tree,solver,motion){
  const target=new Float32Array(solver.flex.length),prior=target.slice();
  let last=tree.time,submitted=last;
  function sample(){
    for(const b of solver.blades){
      target[2*b.id]=b.r>.001?b.angle-b.base:0;
      target[2*b.id+1]=solver.flex[2*b.id+1];
    }
    solver.solvedAt=submitted=tree.time;
  }
  sample();
  for(const b of solver.blades)b.retained=target[2*b.id];
  return {update(tree,pair){
    const dt=tree.time-last;
    if(tree.time-submitted>=.1-1e-8||dt<=0||dt>.2){
      for(const b of solver.blades){
        prior[2*b.id]=b.retained;
        prior[2*b.id+1]=solver.flex[2*b.id+1];
      }
      solver.update(tree);
      sample();
      for(const b of solver.blades){
        b.retained=prior[2*b.id];
        solver.flex[2*b.id+1]=prior[2*b.id+1];
      }
    }
    last=tree.time;
    applyResponse(tree,solver,target,Math.max(0,Math.min(dt,.085)),motion);
    if(pair)for(const id of [pair.a,pair.b])solver.refreshBlade(tree,id);
  },dispose(){}};
}

// Keep articulated wood and independent wind flutter at the display rate.
// Blend the last complete worker response toward the newest solved target.
export function contactStream(tree,geometry,solver,motion=null) {
  if(typeof Worker==='undefined')return null;
  let worker;
  try{worker=new Worker(new URL('./leaf-worker.js',import.meta.url),{type:'module'});}
  catch{return null;}
  const attrs=Object.fromEntries(['baseOffset','across','forward','segment','stalk','petiole','shelter'].map(key=>[key,geometry.attributes[key].array]));
  worker.postMessage({init:attrs,seed:tree.seed,nodes:tree.nodes.length,species:tree.species,phases:Float64Array.from(tree.nodes,n=>n.phase||0)});
  let packet={pose:new Float32Array(tree.nodes.length*9),feedback:new Float32Array(solver.flex.length)};
  let target=new Float32Array(solver.flex.length);
  let last=tree.time,submitted=-10,active=true,fallback=null;
  for(const b of solver.blades){
    target[2*b.id]=b.angle-b.base;
    target[2*b.id+1]=solver.flex[b.id*2+1];
    b.retained=target[2*b.id];
  }
  worker.onmessage=({data})=>{
    const spare=target;
    target=data.feedback;
    packet={pose:data.pose,feedback:spare};
    Object.assign(solver,data.metrics);
    solver.solvedAt=data.time;
  };
  worker.onerror=e=>{
    active=false;
    worker.terminate();
    console.warn('The leaf worker is unavailable. Using the synchronous solver.',e.message);
    e.preventDefault();
  };
  function update(tree,pair) {
    if(!active){
      if(fallback)return fallback.update(tree,pair);
      solver.update(tree);
      if(motion){
        fallback=sampledContacts(tree,solver,motion);
        motion.reset();
      }
      return;
    }
    if(packet&&(tree.time-submitted>.050||tree.time<submitted)){
      const {pose,feedback}=packet;
      for(const n of tree.nodes){
        const o=n.id*9;
        n.end.toArray(pose,o);
        n.frame.toArray(pose,o+3);
        pose[o+7]=n.thickness;
        pose[o+8]=n.length/n.fullLength;
      }
      submitted=tree.time;
      packet=null;
      worker.postMessage({time:tree.time,speed:tree.speed,foliage:tree.settings.foliage,gravity:tree.settings.gravity,heading:tree.settings.heading,leafBreeze:tree.settings.leafBreeze,windRipple:tree.settings.windRipple,pose,feedback},
                         [pose.buffer,feedback.buffer]);
    }
    const h=Math.min(.085,Math.max(0,tree.time-last));
    last=tree.time;
    applyResponse(tree,solver,target,h,motion);
    if(pair)for(const id of [pair.a,pair.b])solver.refreshBlade(tree,id);
  }
  return {update,dispose(){fallback?.dispose();worker.terminate();}};
}

export function applyResponse(tree,solver,target,h,motion){
    const mix=1-Math.exp(-h*14);
    const w=windState(tree);
    for(const b of solver.blades){
      const i=2*b.id,n=tree.nodes[b.node];
      orientInWind(n,b,w,solver.shelter);
      solver.twist[b.id]=b.twist;
      b.retained+=Math.max(-2.55*h,Math.min(2.55*h,(target[i]-b.retained)*mix));
      b.angle=b.base+b.retained;
      solver.flex[i]=b.angle;
      solver.flex[i+1]+=(target[i+1]-solver.flex[i+1])*mix;
      if(motion)motion.respond(b,h);
    }
}
