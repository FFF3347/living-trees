import {rippleAt} from './ripple.js';
import {Vector3,Quaternion} from './three.core.min.js';

const V=(...args)=>new Vector3(...args);
const sky=V(0,1,0),east=V(1,0,0);
const fraction=i=>(Math.imul(i,0x9e3779b1)>>>0)/4294967296;
const rotate=new Quaternion();
export const leafHabit=Object.freeze({
  maple:{arrangement:'opposite',step:90,lead:.30,droop:.13,pitch:.36,torsion:.72},
  oak:{arrangement:'alternate',step:137.5,lead:.58,droop:.105,pitch:.33,torsion:.58},
  birch:{arrangement:'alternate',step:149,lead:.40,droop:.21,pitch:.39,torsion:.88},
  willow:{arrangement:'alternate',step:137.5,lead:.29,droop:.60,pitch:.28,torsion:1.06}
});

// Parallel transport along the twig prevents a jump when a span turns through
// the vertical. Never use the current view direction to orient a blade.
export function insertionFrames(tree) {
  const frames=new Array(tree.nodes.length),h=leafHabit[tree.species];
  for(const chain of tree.branches){
    const first=chain[0],right=V().crossVectors(first.dir,Math.abs(first.dir.y)>.975?east:sky).normalize();
    right.applyAxisAngle(first.dir,first.phase);
    let previous=first,rank=0;
    for(const node of chain){
      if(node!==first)right.applyQuaternion(rotate.setFromUnitVectors(previous.dir,node.dir));
      previous=node;
      const paired=h.arrangement==='opposite',count=paired?Math.ceil(node.leafCount/2):node.leafCount;
      frames[node.id]={right:right.clone(),up:V().crossVectors(node.dir,right).normalize(),rank,count,paired};
      rank+=count;
    }
  }
  return frames;
}
export function attachment(h,frame,node,j,radial) {
  const i=frame.paired?Math.floor(j/2):j;
  const spin=(frame.rank+i)*h.step*Math.PI/180+(frame.paired&&j%2?Math.PI:0);
  radial.copy(frame.right).multiplyScalar(Math.cos(spin)).addScaledVector(frame.up,Math.sin(spin));
  return (i+.5+.12*Math.sin(node.phase+i*3.2))/frame.count;
}

// Approximate upstream shielding in the rest crown. Four bins encode flow
// arriving along the positive/negative X and Z directions.
export function shelterField(centers) {
  const crowd=new Map(),key=p=>Math.floor(p.x*3)+Math.floor(p.y*3)*257+Math.floor(p.z*3)*66049;
  const field=new Float32Array(centers.length*4);
  for(const p of centers){const k=key(p);crowd.set(k,(crowd.get(k)||0)+1);}
  for(let i=0;i<centers.length;i++){
    const k=key(centers[i]);
    let j=0;
    for(const step of [-1,1,-66049,66049]){
      let count=0;
      for(let u=1;u<=6;u++)count+=(crowd.get(k+step*u)||0)/(1+u*.16);
      field[4*i+j++]=.28+.72*Math.exp(-.035*count);
    }
  }
  return field;
}
export function windState(tree) {
  const heading=(tree.settings.heading||0)*Math.PI/180;
  const speed=Math.abs(tree.speed),strength=Math.min(1.85,speed/9);
  // The smaller eddies get going in light air and saturate in a gust.
  // A still tree has no forced flutter, even with leafBreeze enabled.
  const breeze=(tree.settings.leafBreeze||0)*speed/Math.sqrt(.36+speed*speed)*(.58+.29*strength);
  return {x:Math.cos(heading),z:Math.sin(heading),strength,breeze,ripple:tree.settings.windRipple||0,
    seed:fraction(tree.seed)*2*Math.PI,
    gravity:(tree.settings.gravity??9.81)/9.81,clock:tree.time,
    habit:leafHabit[tree.species]||leafHabit.maple,area:tree.settings.foliage};
}
export function localWind(w,b,flow) {
  if(!flow)return 1;
  const u=4*b.id;
  return (Math.abs(w.x)*flow[u+(w.x<0?1:0)]+Math.abs(w.z)*flow[u+(w.z<0?3:2)])/
    (Math.abs(w.x)+Math.abs(w.z));
}
// A smooth, travelling air field sampled once per span in a contiguous
// leaf run. Keep the wave vectors in world space so turning the prevailing
// wind cannot suddenly reverse the phase at the far side of the crown.
function eddies(w,node){
  const {x,y,z}=node.end,t=w.clock,s=w.seed;
  const a=Math.sin(4.37*t-2.8*x+1.9*y-1.1*z+s);
  const b=Math.sin(6.73*t+1.4*x-2.3*y-3.7*z-2*s);
  const c=Math.sin(9.19*t+4.9*x+2.1*y-2.4*z+3*s);
  w.lift=.68*a+.48*b-.34*c;
  w.shear=.56*b+.42*c-.25*a;
  w.pocket=1+.29*Math.sin(1.91*t-1.73*x+.67*y-1.11*z+s)+.16*b;
  if(w.ripple){
    const wave=w.ripple*rippleAt(node.end,w.x,w.z,t);
    w.lift+=.64*wave;
    w.pocket*=1+.24*wave;
  }
  w.span=node;
}

// Perturb the unloaded hinge and torsion targets BEFORE contact and spring
// integration. A source ID survives extraction of a branch or a close-up.
function rustle(w,node,b,facing,vy,exposure){
  if(w.span!==node)eddies(w,node);
  const id=b.sourceId??b.id;
  const rate=(10.6+6.8*fraction(id))*Math.sqrt(.145/Math.max(.06,b.L));
  const phase=w.clock*rate+id*2.39996323+w.seed+.77*w.shear;
  const flutter=Math.sin(phase),roll=Math.sin(phase*1.371+.86*w.lift+id);
  const gain=w.breeze*w.pocket*(.36+.64*exposure);
  const lift=w.lift*(.66+.34*vy)+w.shear*(.46+.43*facing);
  const load=gain*(.28*lift+.19*flutter+.052*roll);
  // Soft stop on the extra deflection. Preserve the large-scale pressure,
  // gravity and contact offsets even under a peak gust.
  b.base+=load/Math.sqrt(1+2.6*load*load);
  b.twist+=w.habit.torsion*gain*(.13*w.shear+.19*roll-.095*flutter);
}

export function orientInWind(node,b,w,flow) {
  const exposure=localWind(w,b,flow),u=w.strength*exposure;
  const nx=b.normal.x,ny=b.normal.y,nz=b.normal.z,q=node.frame;
  const x=2*(q.y*nz-q.z*ny),y=2*(q.z*nx-q.x*nz),z=2*(q.x*ny-q.y*nx);
  const vx=nx+q.w*x+q.y*z-q.z*y,vy=ny+q.w*y+q.z*x-q.x*z,vz=nz+q.w*z+q.x*y-q.y*x;
  const facing=vx*w.x+vz*w.z;
  const front=.58*node.end.y-.83*(w.x*node.end.x+w.z*node.end.z);
  const phase=front+(node.phase??0)*.19;
  const wave=Math.sin(w.clock*4.1+phase), flutter=Math.sin(w.clock*8.3+phase+(b.sourceId??b.id)*.65);
  const pressure=.185*u*u*facing*Math.abs(facing);
  b.twist=w.habit.torsion*u*(.078*wave+.047*flutter+.088*facing);
  b.exposure=exposure;
  b.base=pressure+u*(.071*wave+.029*flutter)-w.habit.droop*w.gravity*w.area*vy*Math.min(1.28,b.L/.17);
  if(w.breeze)rustle(w,node,b,facing,vy,exposure);
  return b.base;
}
