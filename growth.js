import {Vector3} from 'three';
import {breeze} from './breeze.js';
import {glint} from './glint.js';

const seconds=15;
const phase=t=>Math.max(0,Math.min(1,t/seconds));
// The studio already maps its illustrative 100 years to this age interval.
// Keep the topology, leaf identifiers and running weather intact while seeking.
export const growthAge=t=>.1+.9*phase(t);
const views={
  // Height, orbit radius, mid-growth lift, minimum aspect for the crown.
  maple:[9.9,21.5,0,1.12],oak:[10.9,24.1,-.05,1.46],
  birch:[11.8,25.4,.18,.76],willow:[8.7,19.5,.045,1.17]
};
function rail(camera,time,tree){
  const [height,outer,lift,aspect]=views[tree.species];
  const t=phase(time),u=(tree.settings.age-.1)/.9;
  const f=.031+(.45+lift)*u+(.519-lift)*u*u;
  const yaw=(55+104*t)*Math.PI/180;
  const d=(outer*f+(1.25+15*u)*(1-u)**3)*Math.max(1,aspect/camera.aspect);
  const target=new Vector3(0,.505*height*f+.06*(1-u),0);
  camera.position.set(d*Math.sin(yaw),.045+height*.225*f,d*Math.cos(yaw));
  camera.up.set(0,1,0);
  camera.fov=34;
  camera.lookAt(target);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  return {target,focus:camera.position.distanceTo(target),macro:0,take:0};
}
export const growth={
  name:'growth',seconds,rail,clouds:true,skyToggle:true,light:glint.light,air:glint.air,
  settings:(params,kind)=>({...glint.settings(params,kind),sapling:true,age:growthAge(0)}),
  weather:breeze.weather
};
