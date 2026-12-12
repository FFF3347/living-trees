import { TreeSimulation, species } from '../lib/tree.js';

// Compare individuals in steady flow. Species differ in shape and mass as well
// as stiffness. To isolate one parameter, keep kind fixed and vary modulus.
for(const kind of Object.keys(species)) {
  const tree=new TreeSimulation({species:kind,seed:19,wind:6,turbulence:0});
  for(let i=0;i<150;i++)tree.step();
  console.log(kind, {
    totalMassKg:tree.mass.toFixed(2),
    effectiveFoliageAreaM2:(tree.leaves*tree.profile.area).toFixed(2),
    stressAtRootMPa:(tree.baseStress/1e6).toFixed(2)
  });
}
