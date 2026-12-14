import {Vector3} from 'three';
import {canopySettings} from './crosswind.js';

// One revolution. For the film each species picks up the next quarter.
// In the viewer the same tree stays on screen through every revolution.
export const breezeOrder=['maple','oak','birch','willow'];
const clip=5.5,seconds=clip*breezeOrder.length;
const phase=kind=>clip*breezeOrder.indexOf(kind);
export function breezeWeather(t){
  // Smooth changes in the prevailing flow. TreeSimulation adds spatial
  // turbulence at each joint and the leaves sample their own shelter.
  const wind=13.3+1.95*Math.sin(.89*t-.6)+1.04*Math.sin(1.72*t+.15)+.61*Math.cos(.38*t);
  const heading=-71+16*Math.sin(.46*t-.72)+7*Math.sin(1.12*t+.4);
  return {wind,heading,turbulence:.275+.044*Math.cos(.72*t)};
}
function settings(params,kind){
  return {...canopySettings(params),...breezeWeather(phase(kind)-138/60)};
}
function weather(tree,offset=0){
  let tick=Math.round((phase(tree.species)+offset)*60);
  const drive=()=>tree.configure(breezeWeather(tick++/60));
  return {advance(dt){tree.advance(dt,drive);},get time(){return tick/60;}};
}

// Full height at the cut. Move closer on the arc toward the lower fork,
// without tying the lens or horizon to a swaying joint.
const views={
  // radius, dolly travel, full and near aim height, eye rise
  maple:  [22.4,6.15,5.12,4.13,1.48],
  oak:    [24.8,6.90,5.63,4.57,1.85],
  birch:  [25.3,5.80,5.83,4.85,1.26],
  willow: [19.8,4.75,4.26,3.46,1.13]
};
function rail(camera,time,tree){
  const [radius,travel,high,low,lift]=views[tree.species];
  const t=(phase(tree.species)+time)/clip;
  const wave=Math.sin(t*Math.PI)**2;
  const yaw=(68+t*90)*Math.PI/180;
  const k=.34+.66*tree.settings.age;
  const d=(radius-travel*wave)*k*Math.max(1,1.54/camera.aspect);
  const h=(high+(low-high)*wave)*(.12+.88*tree.settings.age);
  const target=new Vector3(0,h,0);
  const eye=1.85+.68*Math.sin(yaw-.9)+lift*wave;
  camera.position.set(d*Math.sin(yaw),eye*k,d*Math.cos(yaw));
  camera.up.set(0,1,0);
  camera.fov=32;
  camera.lookAt(target);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  return {target,focus:camera.position.distanceTo(target),macro:0,take:0};
}
export const breeze={
  name:'breeze',seconds,clip,loop:true,rail,settings,weather,
  light:{bearing:-68,elevation:14.5,exposure:-.19,haze:.26,rays:.63,scattering:.93}
};
