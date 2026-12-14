import {glint,glintTime} from './glint.js';
import {breeze,breezeOrder,breezeWeather} from './breeze.js';

const clip=7;
const horizontal={maple:0,oak:.54,birch:-.24,willow:-.38};
const vertical={maple:0,oak:.18,birch:0,willow:-.24};
const push={maple:.16,oak:.19,birch:.18,willow:.17};
const start=kind=>clip*breezeOrder.indexOf(kind);

// Pair the approach on maple and birch with the retreat on oak and willow.
// Move the eye along the optical axis, keeping the same lens, horizon and
// direction to the sun. The wide views still include the entire tree.
function rail(camera,time,tree){
  const kind=tree.species;
  const local=(time+(breezeOrder.indexOf(kind)%2)*clip)%glint.seconds;
  const pose=glint.rail(camera,local,tree);
  const near=.5-.5*Math.cos(Math.PI*glintTime(local)/breeze.clip);
  // Translate the eye and aim together in the camera's horizontal frame.
  // Pass between the hanging sprays of the willow, frame the oak fork and
  // leave the sun visible through the birch. Keep both wide endpoints fixed.
  const move=near*near*(.34+.66*tree.settings.age);
  const shift=camera.matrixWorld.elements;
  const reveal=kind==='willow'?10*near*(1-near):0;
  const across=(horizontal[kind]-reveal)*move;
  const rise=(vertical[kind]-.74*reveal)*move;
  for(const p of [camera.position,pose.target]){
    p.x+=across*shift[0];
    p.z+=across*shift[2];
    p.y+=rise;
  }
  const travel=push[kind]*near*near;
  camera.position.lerp(pose.target,travel);
  camera.updateMatrixWorld();
  pose.focus=camera.position.distanceTo(pose.target);
  return pose;
}
export const drift={
  ...glint,name:'drift',clip,rail,order:breezeOrder,clouds:true,
  settings:(params,kind)=>({...glint.settings(params,kind),...breezeWeather(start(kind)-138/60)}),
  weather:(tree,offset=0)=>breeze.weather(tree,offset+start(tree.species)-breeze.clip*breezeOrder.indexOf(tree.species)),
  skyTime:tree=>tree.time+start(tree.species)
};
