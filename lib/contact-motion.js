import {clamp} from './tree.js';
import {orientInWind,windState} from './orientation.js';
import {refinePair} from './surface-audit.js';

export const pairIds=[37905,37900];
export const ease=(t,lo,hi)=>{const u=clamp((t-lo)/(hi-lo),0,1);return u*u*(3-2*u);};
export const paired=f=>f>=36&&f<450;
export const stressShot=f=>f>=627&&f<790;
export function advanceTree(tree,f){
  const t=f/30,s=ease;
  const wind=12-6*s(t,1,4)+7*s(t,6,9)-9*s(t,11,14)
    +10*s(t,14,16.5)-7*s(t,17,18.8)+8*s(t,19.5,21.7)-8*s(t,22.7,24.5)+4*s(t,25.1,27.4)-4*s(t,28,30);
  const heading=-42+84*s(t,0,2.5)-150*s(t,7,10.5)+170*s(t,14.8,17.6)-96*s(t,18.5,21.4)+64*s(t,23.8,27.8);
  tree.configure({wind,heading,turbulence:.28});
  if(f===-22)tree.gust(9);
  if(f===574)tree.gust(8);
  if(f===652)tree.gust(10);
  if(f===752)tree.gust(14);
  if(f===819)tree.gust(8);
  tree.step(1/30);
}
// Replay only this isolated pair. The support still follows all the branches.
// Start from zero neighbour response, then solve the two exact folded meshes.
export function stepPair(tree,g,pair){
  const contact=g.userData.contact,w=windState(tree);
  for(const id of pairIds){
    const b=contact.blades[id];
    orientInWind(tree.nodes[b.node],b,w,contact.shelter);
    b.angle=b.base;
    contact.twist[id]=b.twist;
    contact.refreshBlade(tree,id);
  }
  refinePair(tree,g,pair);
}
