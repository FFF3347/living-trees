// Reproduce the original 2.30 s display, send a pulse, then audit the actual
// triangle surfaces at pulse crest and recovery. The old/new layouts use
// identical seeds, leaf counts, atlas tiles and sampled branch poses.
import {TreeSimulation} from '../lib/tree.js';
import {placeLeaves as previous} from './baseline/leaf-layout.js';
import {placeLeaves} from '../lib/leaf-layout.js';
import {surfaceAudit,refinePair} from '../lib/surface-audit.js';
import {petioleAudit} from '../lib/petioles.js';
import {LeafContacts} from '../lib/leaf-contact.js';
import {applyResponse} from '../lib/leaf-stream.js';

const before=process.argv.includes('--old');
const tree=new TreeSimulation({seed:19,species:'maple'});
for(let i=0;i<138;i++)tree.step();
const g=(before?previous:placeLeaves)(tree);
const c=g.userData.contact;
const solver=before?null:new LeafContacts(Object.fromEntries(['baseOffset','across','forward','segment','stalk','petiole','shelter'].map(k=>[k,g.attributes[k].array])));
const pair={a:37905,b:37900},original={a:28259,b:28258};
const target=new Float32Array(c.flex.length);
const stats=[],timing=[];
let maxJump=0,macroHits=0,priorHits=0,originalAfter=0;
for(let tick=0;tick<=102;tick++){
  if(tick===1)tree.gust(14);
  if(tick>0)tree.step();
  if(before||tick===0){
    c.update(tree);
    for(const b of c.blades){target[2*b.id]=b.angle-b.base;b.retained=b.angle-b.base;}
  } else {
    if(tick%8===1) {
      solver.update(tree);
      for(const b of solver.blades)target[2*b.id]=b.angle-b.base;
    }
    const start=performance.now();
    applyResponse(tree,c,target,1/60);
    timing.push(performance.now()-start);
  }
  for(const b of c.blades){
    if(tick>0)maxJump=Math.max(maxJump,Math.abs(b.prev-b.angle));
    b.prev=b.angle;
  }
  if([0,50,102].includes(tick)){
    const pre=surfaceAudit(tree,g,{uncorrected:true,collect:true});
    const post=surfaceAudit(tree,g,{collect:true});
    let added=0;
    for(const p of post.pairs)if(!pre.pairs.has(p))added++;
    const row={tick,time:+tree.time.toFixed(2),wind:+tree.speed.toFixed(2),
      leaves:post.count,initial:pre.hits,after:post.hits,created:added,cleared:pre.hits-post.hits+added,
      petiole:petioleAudit(tree,g),touched:post.touched};
    stats.push(row);
    console.error((before?'previous':'current')+' audit',JSON.stringify(row));
  }
  priorHits+=surfaceAudit(tree,g,{ids:[28259,28258]}).hits;
  if(!before){
    c.refreshBlade(tree,original.a);c.refreshBlade(tree,original.b);
    refinePair(tree,g,original);
    c.refreshBlade(tree,pair.a);c.refreshBlade(tree,pair.b);
    refinePair(tree,g,pair);
  }
  originalAfter+=surfaceAudit(tree,g,{ids:[original.a,original.b]}).hits;
  macroHits+=surfaceAudit(tree,g,{ids:[pair.a,pair.b]}).hits;
}
timing.sort((a,b)=>a-b);
console.log(JSON.stringify({version:before?'previous':'current',stats,frames:103,maxAngleStepDegrees:maxJump*180/Math.PI,
  previousPairHits:priorHits,originalInspectedHits:originalAfter,inspectionPairHits:macroHits,medianPresentationMs:timing[Math.floor(timing.length*.5)]},null,2));
