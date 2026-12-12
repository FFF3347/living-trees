import {TreeSimulation} from '../lib/tree.js';
import {placeLeaves as reference} from './baseline/leaf-layout.js';
import {placeLeaves} from '../lib/leaf-layout.js';
import {petioleAudit} from '../lib/petioles.js';
import {surfaceAudit} from '../lib/surface-audit.js';
const s=new TreeSimulation();
for(let i=0;i<138;i++)s.step();
const g=(process.argv.includes('--old')?reference:placeLeaves)(s);
const c=g.userData.contact;
c.update(s);
console.log("Wood",petioleAudit(s,g));
for(const uncorrected of [true,false]){
  const t=performance.now();
  const metrics=surfaceAudit(s,g,{uncorrected});
  console.log(uncorrected?'Before':'After',metrics,Math.round(performance.now()-t)+'ms');
  console.log('Macro',surfaceAudit(s,g,{uncorrected,ids:[28259,28258]}));
}
