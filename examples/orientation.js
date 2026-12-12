import {TreeSimulation} from '../lib/tree.js';
import {placeLeaves} from '../lib/leaf-layout.js';
import {leafHabit,windState,localWind} from '../lib/orientation.js';

const tree=new TreeSimulation({species:'maple',seed:19,wind:14,heading:-65});
const g=placeLeaves(tree);
const solver=g.userData.contact;
for(let i=0;i<138;i++)tree.step();
solver.update(tree);
const w=windState(tree),blade=solver.blades[37905];
console.log({
  habit:leafHabit[tree.species].arrangement,
  twig:blade.node,
  petioleLengthMm:Math.round(blade.petiole.length()*1000),
  exposure:localWind(w,blade,solver.shelter).toFixed(3),
  pitchDegrees:(blade.angle*180/Math.PI).toFixed(1),
  contactDegrees:((blade.angle-blade.base)*180/Math.PI).toFixed(1),
  twistCoefficient:blade.twist.toFixed(4),
  bladeCentre:blade.p.toArray(),
  bladeNormal:blade.n.toArray()
});
