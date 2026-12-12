// Full-canopy contact targets at fixed six-frame intervals, with a new wind
// response at every frame. The dedicated paired shot bypasses this level of detail.
import {windState,orientInWind} from './orientation.js';
import {ease} from './contact-motion.js';

export const cadence=6;
export function bladeTrack(g){
  const solver=g.userData.contact,solve=solver.update.bind(solver);
  const a=new Float32Array(solver.blades.length),b=a.slice();
  let older=a,newer=b,count=0;
  function sample(sim){
    if(count){
      // Make each sampled pose independent of how the film was sought.
      for(const leaf of solver.blades)leaf.retained=0;
      solver.lastTime=NaN;
      solve(sim);
    }
    [older,newer]=[newer,older];
    for(const leaf of solver.blades)newer[leaf.id]=leaf.angle-leaf.base;
    if(!count)older.set(newer);
    count++;
  }
  function interpolate(sim,f){
    const phase=ease(((f%cadence)+cadence)%cadence,0,cadence);
    const field=windState(sim);
    for(const leaf of solver.blades){
      const i=leaf.id;
      orientInWind(sim.nodes[leaf.node],leaf,field,solver.shelter);
      leaf.angle=leaf.base+(1-phase)*older[i]+phase*newer[i];
      solver.flex[2*i]=leaf.angle;
      solver.twist[i]=leaf.twist;
    }
    g.attributes.hinge.needsUpdate=true;
    g.attributes.windTwist.needsUpdate=true;
  }
  return {sample,interpolate};
}
