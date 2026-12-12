// Run with node examples/gust.js > gust.csv
import { TreeSimulation } from '../lib/tree.js';

const tree = new TreeSimulation({ species:'maple', seed:19, wind:4, turbulence:0 });
const tip = tree.branches[0].at(-1);
console.log('t_s,wind_m_per_s,root_stress_MPa,leader_offset_m');
for(let i=0;i<360;i++) {
  if(i===75) tree.gust(14);
  tree.step();
  if(i%6===5) {
    const offset = tip.end.distanceTo(tip.rest);
    console.log([tree.time,tree.speed,tree.baseStress/1e6,offset].map(x=>x.toFixed(4)).join(','));
  }
}
