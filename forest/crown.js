import {InstancedBufferAttribute,DynamicDrawUsage,Vector3} from '../lib/three.core.min.js';
import {BladeSurfaceSolver,integrate} from './blade-physics.js';

const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
const V=()=>new Vector3();

// Fold the spring integration into the same traversal as wind orientation.
// Rest offsets stay separate from the motion, including during a close-up.
function response(b,i,k,flex,twist,bend,state,h){
  const target=flex[2*i],roll=twist[i];
  const curve=.43*b.base+.26*roll+.9*(target-b.base);
  if(!h){
    state[k]=target;state[k+1]=curve;state[k+2]=roll;
    state[k+3]=state[k+4]=state[k+5]=0;
  }else{
    const pressure=flex[2*i+1],freq=state[k+6]*(1-.44*pressure);
    state[k+3]=integrate(state[k],state[k+3],target,freq,.65-.10*pressure,h);
    state[k+4]=integrate(state[k+1],state[k+4],curve,freq*1.42,.51-.16*pressure,h);
    state[k+5]=integrate(state[k+2],state[k+5],roll,freq*1.18,.53-.20*pressure,h);
    state[k]+=h*state[k+3];state[k+1]+=h*state[k+4];state[k+2]+=h*state[k+5];
  }
  b.angle=flex[2*i]=state[k];bend[i]=state[k+1];b.twist=twist[i]=state[k+2];
}

// Preserve the original instances. Distant leaves have three damped modes
// driven by local wind and the broad contact solve. One bounded neighbourhood
// shares the exact cutout, bending and sliding solver used by branchStudy.
export function crownMotion(tree,g,{budget=72,friction=.42}={}){
  const attrs=g.attributes,contact=g.userData.contact;
  const {blades,flex,twist}=contact,n=blades.length;
  const bend=new Float32Array(n),state=new Float32Array(n*7);
  g.setAttribute('curvature',new InstancedBufferAttribute(bend,1).setUsage(DynamicDrawUsage));
  g.setAttribute('sourceId',new InstancedBufferAttribute(Float32Array.from({length:n},(_,i)=>i),1));
  // placeLeaves writes one contiguous run per node in parent order.
  const first=new Int32Array(tree.nodes.length).fill(-1);
  for(let i=n-1;i>=0;i--){
    const b=blades[i];
    first[b.node]=i;
    state[7*i+6]=22/Math.sqrt(Math.max(.45,Math.min(1.8,(b.L/.166)**2)));
  }
  const spans=tree.nodes.filter(node=>first[node.id]>=0);
  const center=V(),point=V(),eye=V(),forward=V(),relative=V();
  function location(id,out){
    const b=blades[id],node=tree.nodes[b.node],size=Math.sqrt(tree.settings.foliage*node.thickness);
    return out.copy(b.stem).multiplyScalar(node.length/node.fullLength)
      .addScaledVector(b.petiole,size).addScaledVector(b.axis,.37*b.L*size)
      .applyQuaternion(node.frame).add(node.end);
  }
  const stats={count:0,focus:null,weight:0,contacts:0,sliding:0,changes:0};
  let active=null,ids=[],wanted=null,weight=0,last=-Infinity,check=-Infinity;
  const slots=new Map(),heat=new Float32Array(Math.min(n,budget));
  function activate(id){
    active?.clear();active=null;
    slots.clear();ids=[];
    stats.focus=id;
    if(id!==null){
      location(id,center);
      const candidates=[];
      for(const node of spans){
        if(node.thickness<=0||node.end.distanceToSquared(center)>(1.2+node.length)**2)continue;
        for(let i=first[node.id];i<n&&blades[i].node===node.id;i++){
          const d=location(i,point).distanceToSquared(center);
          if(d<.81)candidates.push({i,d});
        }
      }
      candidates.sort((a,b)=>a.d-b.d||a.i-b.i);
      ids=candidates.slice(0,budget).map(p=>p.i).sort((a,b)=>a-b);
      ids.forEach((i,k)=>slots.set(i,k));
      if(ids.length)active=new BladeSurfaceSolver(tree,g,friction,ids);
    }
    stats.count=ids.length;stats.changes++;
  }
  // A camera only affects the allocation of narrow-phase work. Read the
  // tree-local eye and sight line once, including transforms of its parent.
  function choose(camera,group){
    camera.getWorldPosition(eye);
    camera.getWorldDirection(forward).add(eye);
    group.worldToLocal(eye);group.worldToLocal(forward).sub(eye).normalize();
    let best=Infinity,index=null;
    for(const node of spans){
      if(node.thickness<=0||node.end.distanceToSquared(eye)>(2.3+node.length)**2)continue;
      for(let i=first[node.id];i<n&&blades[i].node===node.id;i++){
        relative.copy(location(i,point)).sub(eye);
        const z=relative.dot(forward),r2=relative.lengthSq();
        if(z<.01||z>1.95||r2>1.75*z*z+.0144)continue;
        const score=r2-.965*z*z;
        if(score<best){best=score;index=i;}
      }
    }
    // A gust moving across the centre of the lens should not reset the
    // contact history of all the neighbouring leaves.
    const prior=stats.focus;
    if(index!==null&&prior!==null&&location(prior,center).distanceToSquared(location(index,point))<.055)return prior;
    return index;
  }
  function update(camera,group,focusLeaf){
    const time=tree.time,dt=time-last,reset=dt<0||dt>.2;
    const h=reset?0:dt;
    if(focusLeaf!==undefined){
      if(focusLeaf!==null&&(!Number.isInteger(focusLeaf)||focusLeaf<0||focusLeaf>=n))throw RangeError('Invalid crown leaf');
      wanted=focusLeaf;check=-Infinity;
    }else if(!camera)wanted=g.userData.focus?.index??null;
    else if(reset||time-check>=.18){
      wanted=choose(camera,group);
      check=time;
    }
    if(!tree.settings.foliage)wanted=null;
    if(reset){
      activate(wanted);
      weight=active?1:0;
    }else if(wanted!==stats.focus){
      weight=Math.max(0,weight-h/.18);
      if(weight===0)activate(wanted);
    }else if(active)weight=Math.min(1,weight+h/.22);
    last=time;
    const mix=stats.weight=smooth(weight);
    if(active){
      if(!active.tick||dt!==0)active.step(tree,active.tick?dt:Infinity);
      for(let k=0;k<ids.length;k++){
        const i=ids[k],u=2*i;
        heat[k]=flex[u+1];
        flex[u]+=mix*(active.flex[2*k]-flex[u]);
        flex[u+1]+=mix*(active.flex[2*k+1]-flex[u+1]);
        bend[i]+=mix*(active.bend[k]-bend[i]);
        twist[i]+=mix*(active.twist[k]-twist[i]);
        blades[i].angle=flex[u];blades[i].twist=twist[i];
      }
    }
    stats.contacts=active?.contacts??0;stats.sliding=active?.sliding??0;
    attrs.curvature.needsUpdate=true;
  }
  function hasContact(i,j){
    return !!active&&slots.has(i)&&slots.has(j)&&active.hasContact(slots.get(i),slots.get(j));
  }
  function respond(b,h){response(b,b.id,b.id*7,flex,twist,bend,state,h);}
  function reset(){for(const b of blades)respond(b,0);}
  function restore(){
    // A detailed contact must not feed the background solver on the next tick.
    for(let k=0;k<ids.length;k++)flex[2*ids[k]+1]=heat[k];
  }
  return {stats,update,hasContact,respond,restore,reset,dispose(){active?.clear();active=null;slots.clear();ids=[];stats.count=0;}};
}
