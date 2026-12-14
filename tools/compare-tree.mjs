// node tools/compare-tree.mjs PATH_TO_PREVIOUS_TREES [frames]
// Compare the entire mechanical state and the rendered leaf inputs with a
// separate, read-only checkout on the original 30 Hz flight clock.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readFile} from 'node:fs/promises';
import {TreeSimulation,bladeTrack,cadence,flightPose} from '../forest/index.js';
import {placeLeaves} from '../lib/leaf-layout.js';

const base=pathToFileURL(resolve(process.argv[2])+'/');
const reference=path=>import(new URL(path,base));
const frames=Number(process.argv[3]||900);
assert.ok(Number.isInteger(frames)&&frames>0);
const {TreeSimulation:Original}=await reference('lib/tree.js');
const {placeLeaves:originalLeaves}=await reference('lib/leaf-layout.js');
const {bladeTrack:originalTrack,cadence:oldCadence}=await reference('lib/study-leaves.js');
const {flightPose:originalCamera}=await reference('lib/canopy-flight.js');
assert.equal(cadence,oldCadence);
// An isolated branch preserves each original phase by using its whole-tree
// index. Check both implementations numerically on every blade below.
const orientationSourceEqual=(await readFile(new URL('lib/orientation.js',base))).equals(
  await readFile(new URL('../lib/orientation.js',import.meta.url)));
for(const file of ['leaf-worker.js','leaf-stream.js','petioles.js','leaf-contact.js']){
  assert.ok((await readFile(new URL('lib/'+file,base))).equals(await readFile(new URL('../lib/'+file,import.meta.url))),file);
}
function make(Model,layout,track){
  const tree=new Model({seed:19,species:'maple',wind:10,heading:-24});
  for(let i=0;i<138;i++)tree.step();
  return {tree,layout,track};
}
function init(model){
  const {tree,layout,track}=model;
  const geometry=layout(tree);
  const contact=geometry.userData.contact;
  contact.update(tree);
  const motion=track(geometry);
  Object.assign(model,{geometry,motion});
}
const before=make(Original,originalLeaves,originalTrack),after=make(TreeSimulation,placeLeaves,bladeTrack);
const bytes=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
function sameAttribute(name,f){
  const attr=model=>bytes(model.geometry.attributes[name].array);
  assert.ok(attr(before).equals(attr(after)),name+' changed in frame '+f);
}

const trees=[before.tree,after.tree];
const spans=before.tree.nodes.length,leaves=before.tree.leaves;
assert.equal(spans,6088);
assert.equal(leaves,42438);
const start=performance.now();
for(let f=0;f<frames;f++){
  if(f===0||f===125||f===194||f===720)for(const tree of trees)tree.gust(10);
  for(let substep=0;substep<2;substep++){
    for(const tree of trees)tree.step();
    for(let i=0;i<spans;i++){
      const a=before.tree.nodes[i],b=after.tree.nodes[i];
      if(!a.end.equals(b.end)||!a.frame.equals(b.frame)||!a.omega.equals(b.omega)||a.stress!==b.stress)
        assert.fail('Motion changed at span '+i+' in frame '+f);
    }
  }
  if(f===0){
    init(before);init(after);
    for(const name of Object.keys(before.geometry.attributes))sameAttribute(name,0);
  }
  for(const {tree,motion} of [before,after]){
    if(f%cadence===0)motion.sample(tree);
    motion.interpolate(tree,f);
  }
  sameAttribute('hinge',f);
  sameAttribute('windTwist',f);
  const a=originalCamera(f/30,16/9,before.tree),b=flightPose(f/30,16/9,after.tree);
  assert.ok(a.eye.equals(b.eye)&&a.target.equals(b.target)&&a.fov===b.fov&&a.bank===b.bank,'Camera at '+f);
  if(f%150===149)console.error('Compared '+(f+1)+' frames');
}
console.log(JSON.stringify({reference:'Cinq Mondes / Trees',seed:19,frames,steps:frames*2,leaves,spans,
  equalBranchTransforms:true,equalHingeAndTwistBuffers:true,equalLeafLayout:true,equalWorkerSource:true,orientationSourceEqual,equalFlightPose:true,
  seconds:(performance.now()-start)/1000}));
