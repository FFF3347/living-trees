// Re-simulate the exact shot for the stereo rustle and a separate test of the
// corrected mesh. A contact event and a residual crossing are different data.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {laminaTrack,fps,frameCount,sourceIds,profile} from '../lamina-track.js';

const {study,ids,next,sections}=laminaTrack();
const frames=[],intervals=[];
let contacts=0,sliding=0,crossings=0;
for(let f=0;f<frameCount;f++){
  const frame=next();
  crossings+=study.audit('surface',false,ids).hits;
  if(frame.hit){
    contacts++;
    sliding+=Number(frame.hit.sliding);
    if(!frames.at(-1)?.hit)intervals.push([f,f]);
    else intervals.at(-1)[1]=f;
  }
  frames.push(frame);
}
sections(frames);
const range=a=>[Math.min(...a),Math.max(...a)];
let planeError=0;
for(const {hit,cut,offset} of frames){
  const points=cut.flat(2);
  if(hit)points.push(hit.point);
  for(const p of points)planeError=Math.max(planeError,Math.abs(p.dot(profile.axis)-offset));
}
const result={seed:study.tree.seed,branch:study.branch,simulated:study.geometry.instanceCount,sourceIds,
  localIds:ids,fps,frames:frames.length,intervalsZeroBasedInclusive:intervals,contactFrames:contacts,
  slidingFrames:sliding,residualPairCrossings:crossings,maxSectionErrorM:planeError,
  controlVerticesPerLeaf:12,trianglesPerLeaf:12*frames[0].surface[0].subdivisions**2,
  camberMm:ids.map((_,j)=>range(frames.map(f=>f.camber[j]))),
  treeSpeedMps:range(frames.map(f=>f.speed)),hingeDegrees:ids.map((_,j)=>range(frames.map(f=>f.blades[j].angle*180/Math.PI)))};
assert.equal(crossings,0);
assert.ok(planeError<1e-12);
assert.ok(intervals.some(([a,b])=>b-a>=45));
const score=frames.map(({speed,hit})=>[speed,-.27,.35,Number(!!hit?.sliding)]);
study.dispose();
mkdirSync('/private/tmp/forest-qa',{recursive:true});
writeFileSync('/private/tmp/forest-qa/Lamina-motion.json',JSON.stringify(score));
writeFileSync('evidence/lamina-motion.json',JSON.stringify(result,null,2)+'\n');
console.log(result);
