// Replay the first close pair with and without neighbours. Use a single
// blade per control solver to preserve its shelter, ID and spring dynamics.
import {TreeSimulation,branchStudy,windSequence} from 'living-forest';
import {BladeSurfaceSolver} from '../forest/blade-physics.js';
import {canopySettings,crosswind} from '../crosswind.js';
import assert from 'node:assert/strict';

const tree=new TreeSimulation(canopySettings(new URLSearchParams()));
for(let i=0;i<138;i++)tree.step();
const legacy=process.argv.includes('--legacy-weather');
const wind=legacy?windSequence(tree):crosswind(tree);
const branch=branchStudy(tree,572),g=branch.geometry;
const ids=[13805,13808],local=ids.map(id=>g.attributes.sourceId.array.indexOf(id));
const control=local.map(id=>new BladeSurfaceSolver(tree,g,.42,[id]));
for(const solver of control)solver.step(tree,Infinity);
const signals=ids.map(()=>({contact:[],alone:[]}));
const frames=600;
let hits=0,touching=0;
for(let i=0;i<frames;i++){
  wind.advance(1/60);
  branch.update();
  if(branch.hasContact(...local))touching++;
  hits+=branch.audit('surface',false,local).hits;
  for(const [k,j] of local.entries()){
    control[k].step(tree,1/60);
    signals[k].contact.push(g.attributes.hinge.getX(j)*180/Math.PI);
    signals[k].alone.push(control[k].flex[0]*180/Math.PI);
  }
}
const delta=a=>a.slice(1).map((x,i)=>x-a[i]);
function distribution(a){
  const values=a.map(Math.abs).sort((x,y)=>x-y);
  const q=p=>values[Math.ceil(p*values.length)-1];
  return {median:q(.5),p95:q(.95),p99:q(.99),peak:q(1)};
}
function stats(a){
  const d=delta(a);
  return {degreesPerTick:distribution(d),changePerTick:distribution(delta(d))};
}
const motion=signals.map(({contact,alone},i)=>({id:ids[i],contact:stats(contact),alone:stats(alone)}));
console.log(JSON.stringify({weather:legacy?'windSequence':'crosswind',leafBreeze:tree.settings.leafBreeze,
  seed:tree.seed,branch:branch.branch,frames,touching,hits,motion},null,2));
for(const solver of control)solver.clear();
branch.dispose();
assert.ok(touching>0);
assert.equal(hits,0);
for(const {contact,alone} of motion){
  assert.ok(contact.changePerTick.p95<=alone.changePerTick.p95,'Contact amplified the upper tail');
  assert.ok(contact.degreesPerTick.p95<=alone.degreesPerTick.p95,'Increased hinge speed under load');
}
