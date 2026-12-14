// Compare the same four poses, on the actual leaf clock of each film.
// Project (x=0, y=1) of every folded mesh before alpha test or occlusion.
// A frozen initial mesh isolates camera motion. Moving both poses into
// the final camera isolates wind, spring motion and contact response.
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {TreeSimulation} from 'living-forest';
import {PerspectiveCamera,Group} from 'three';
import {sunlit} from '../sunlit.js';
import {glint,glintTime} from '../glint.js';
import {placeLeaves} from '../lib/leaf-layout.js';
import {crownMotion} from '../forest/crown.js';
import {sampledContacts} from '../lib/leaf-stream.js';
import {assignSpecimens} from '../forest/branch.js';

const width=3840,height=2160,fps=60,interval=15;
const px=(a,b)=>Math.hypot(width*.5*(a.x-b.x),height*.5*(a.y-b.y));
const median=a=>a.sort((a,b)=>a-b)[Math.floor(a.length*.5)];
const frames=[240,270,300,330],retimed=[270,320,370,420];
function sample(route,starts){
  const species='maple',tree=new TreeSimulation({species,...route.settings(new URLSearchParams(),species)});
  const warm=route.weather(tree,-138/fps);
  for(let i=0;i<138;i++)warm.advance(1/fps);
  const driver=route.weather(tree);
  const camera=new PerspectiveCamera(30,width/height,.022,350),group=new Group();
  const g=placeLeaves(tree),contact=g.userData.contact;
  assignSpecimens(tree,g);
  const a=g.attributes,motion=crownMotion(tree,g);
  contact.update(tree);
  const stream=sampledContacts(tree,contact,motion);
  motion.reset();
  motion.update(undefined,group);
  function tip(b){
    const n=tree.nodes[b.node],angle=a.hinge.getX(b.id),bend=a.curvature.getX(b.id);
    const y=.76,z=-.16+.5*bend*y*y,cs=Math.cos(angle),sn=Math.sin(angle);
    const size=Math.sqrt(n.thickness*tree.settings.foliage);
    return b.stem.clone().multiplyScalar(n.length/n.fullLength).addScaledVector(b.petiole,size)
      .addScaledVector(b.axis,size*b.L*(y*cs-z*sn))
      .addScaledVector(b.normal,size*b.L*(y*sn+z*cs)).applyQuaternion(n.frame).add(n.end);
  }
  const measurements=[];
  let before,cam;
  for(let i=0;i<=starts.at(-1)+interval;i++){
    driver.advance(1/fps);
    motion.restore();
    stream.update(tree);
    motion.update(camera,group);
    route.rail(camera,i/fps,tree);
    if(starts.includes(i)){
      before=contact.blades.map(tip);
      cam=camera.clone();
      cam.updateMatrixWorld();
    }
    if(!starts.includes(i-interval))continue;
    const wind=[],pan=[];
    for(const b of contact.blades){
      const p=before[b.id],q=tip(b),v0=p.clone().project(cam),v1=q.project(camera),v2=p.project(camera);
      if(Math.max(Math.abs(v0.x),Math.abs(v0.y),Math.abs(v1.x),Math.abs(v1.y))>.95)continue;
      wind.push(px(v1,v2));
      pan.push(px(v0,v2));
    }
    const record={seconds:(i-interval)/fps,leafTips:pan.length,cameraPx:median(pan),leafPx:median(wind)};
    console.log(route.name,record);
    measurements.push(record);
  }
  motion.dispose();
  stream.dispose();
  g.dispose();
  return measurements;
}
for(let i=0;i<frames.length;i++)assert.ok(Math.abs(glintTime(retimed[i]/fps)-frames[i]/fps)<1e-10);
const original=sample(sunlit,frames),current=sample(glint,retimed);
const comparison=current.map((now,i)=>({sunlit:original[i],glint:now}));
for(const {sunlit:a,glint:b} of comparison){
  assert.ok(b.cameraPx<a.cameraPx*.72&&b.leafPx>0&&b.leafTips>10000);
}
const result={width,height,fps,interval,statistic:'median',occlusionTest:false,comparison};
writeFileSync('evidence/glint-motion.json',JSON.stringify(result,(k,v)=>typeof v==='number'?+v.toFixed(3):v,2)+'\n');
