// Compare the same blade in the same branch frame and camera at both
// endpoints. Measures local motion only, without a screen visibility mask.
import {TreeSimulation} from 'living-forest';
import {firstBreeze,crosswind,canopyRail} from '../crosswind.js';
import {placeLeaves} from '../lib/leaf-layout.js';
import {crownMotion} from '../forest/crown.js';
import {sampledContacts} from '../lib/leaf-stream.js';
import {assignSpecimens} from '../forest/branch.js';
import {Group,PerspectiveCamera,Vector3} from 'three';

const leafBreeze=Number(process.argv[2]??1);
const tree=new TreeSimulation({species:'maple',...firstBreeze,leafBreeze});
const camera=new PerspectiveCamera(39,16/9,.022,350),group=new Group();
for(let i=0;i<138;i++)tree.step();
const driver=crosswind(tree);
if(process.argv.includes('--wood')){
  const original=new TreeSimulation({species:'maple',...firstBreeze});
  for(let i=0;i<138;i++)original.step();
  const reference=crosswind(original);
  let checked=0;
  for(let frame=0;frame<1800;frame++){
    driver.advance(1/60);reference.advance(1/60);
    if(original.speed!==tree.speed)throw Error('Wind speed mismatch at '+frame);
    for(const n of tree.nodes){
      const prior=original.nodes[n.id];
      if(!n.end.equals(prior.end)||!n.frame.equals(prior.frame))throw Error('Branch mismatch at '+frame);
      checked++;
    }
  }
  console.log(JSON.stringify({species:tree.species,seed:tree.seed,frames:1800,spans:tree.nodes.length,checked,
    poses:'identical',speeds:'identical'}));
  process.exit(0);
}
const g=placeLeaves(tree),contact=g.userData.contact;
assignSpecimens(tree,g);
const a=g.attributes,motion=crownMotion(tree,g);
contact.update(tree);
const stream=sampledContacts(tree,contact,motion);
motion.reset();
motion.update(undefined,group);

const windows=process.argv.includes('--full')?[71,281,510,735,946,1283,1545,1720]:[71,281];
const quantile=(arr,p)=>arr[Math.floor(arr.length*p)];
const measure=arr=>{
  arr.sort((a,b)=>a-b);
  return {median:quantile(arr,.5),p90:quantile(arr,.9),p95:quantile(arr,.95),p99:quantile(arr,.99)};
};
const rad=180/Math.PI;
const offset=new Vector3(),first=new Vector3(),last=new Vector3(),prev=new Vector3();
// Midline at the outer edge of the mesh in canopy.js, before opacity cutouts.
function tip(out,n,b,angle,bend){
  const y=.76,z=-.16+.5*bend*y*y,cs=Math.cos(angle),sn=Math.sin(angle);
  return out.copy(offset).addScaledVector(b.axis,b.L*(y*cs-z*sn))
    .addScaledVector(b.normal,b.L*(y*sn+z*cs)).applyQuaternion(n.frame).add(n.end).project(camera);
}
const px=(a,b)=>Math.hypot(1920*(a.x-b.x),1080*(a.y-b.y));
const snapshot=()=>({speed:tree.speed,theta:a.hinge.array.slice(),curve:a.curvature.array.slice()});
let from,previous;
const probes=[];
for(let k=0;k<=windows.at(-1)+30;k++){
  driver.advance(1/60);
  motion.restore();
  stream.update(tree);
  motion.update(camera,group);
  canopyRail(camera,k/60,tree);
  if(windows.includes(k))from=snapshot();
  if(windows.includes(k-29))previous=snapshot();
  if(!windows.includes(k-30))continue;
  const distance=[],angle=[],length=[],step=[],stepAngle=[];
  let under=0;
  for(const b of contact.blades){
    const n=tree.nodes[b.node],i=b.id;
    offset.copy(b.stem).add(b.petiole);
    tip(first,n,b,from.theta[i*2],from.curve[i]);
    tip(prev,n,b,previous.theta[i*2],previous.curve[i]);
    tip(last,n,b,a.hinge.getX(i),a.curvature.getX(i));
    const delta=px(first,last);
    distance.push(delta);
    if(delta<1)under++;
    step.push(px(prev,last));
    stepAngle.push(rad*Math.abs(previous.theta[i*2]-a.hinge.getX(i)));
    angle.push(rad*Math.abs(from.theta[i*2]-a.hinge.getX(i)));
    length.push(px(offset.applyQuaternion(n.frame).add(n.end).project(camera),last));
  }
  probes.push({frames:[k-30,k],speed:[from.speed,tree.speed],tipPx:measure(distance),
    underOnePxPercent:100*under/distance.length,hingeDeg:measure(angle),sizePx:measure(length),
    lastFramePx:measure(step),lastFrameDeg:measure(stepAngle)});
}
motion.dispose();
stream.dispose();
g.dispose();
console.log(JSON.stringify({leafBreeze,species:tree.species,seed:tree.seed,leaves:contact.blades.length,
  width:3840,height:2160,fps:60,probes},null,2));
