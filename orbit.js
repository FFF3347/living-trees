import {Vector3} from 'three';
import {growth} from './growth.js';
import {gale} from './gale.js';
import {breeze} from './breeze.js';
import {drift} from './drift.js';
import {glint} from './glint.js';
import {sunlit} from './sunlit.js';
import {canopySettings,canopyShot,canopyWeather,crosswind} from './crosswind.js';

// The two 12-second camera takes keep the same running wind simulation.
// Leave the eye independent of the moving tips, including in the close pass.
export const takeSeconds=12, orbitSeconds=2*takeSeconds;
export const programme=['maple','birch','oak','willow'];
export const orbitLight={bearing:-67,elevation:18,exposure:-.16,haze:.36,rays:.54};
const offset=kind=>programme.indexOf(kind)*orbitSeconds;
export const orbitSettings=(params,kind)=>({...canopySettings(params),...canopyWeather(offset(kind)-138/60)});
export const orbitWind=(tree,t=0)=>crosswind(tree,offset(tree.species)+t);

// Each key holds [azimuth, horizontal distance, eye height, target x, y, z].
// The intermediate distance and height control the bow of the dolly path.
const score={
  maple:[
    {lens:30, a:[46,15.65,3.48, .36,6.72,.1], b:[115,16.85,1.72, 0,6.46,.1], bow:[1.25,-.52]},
    {lens:27, a:[85,5.35,4.53, 1.18,6.19,-3.38], b:[126,3.24,5.73, 1.64,6.68,-4.02],bow:[-.48,.16]}
  ],
  birch:[
    {lens:28, a:[57,3.75,5.4, 1.22,6.48,-2.17], b:[107,5.08,4.52, .96,6.18,-2.12],bow:[-.65,-.13]},
    {lens:31, a:[68,17.55,1.42, .1,7.04,.24], b:[142,16.85,5.6, -.26,7.5,-.06],bow:[1.97,-.58]}
  ],
  oak:[
    {lens:32, a:[150,21.36,5.15, -.5,5.94,-.44], b:[76,19.85,1.54, .26,6.14,-.32],bow:[2.45,-1.18]},
    {lens:28, a:[117,6.12,1.43, 1.47,3.46,-5.58], b:[68,3.68,3.22, 2.14,4.02,-6.22],bow:[-.54,.1]}
  ],
  willow:[
    {lens:29, a:[134,4.1,4.04, 2.16,5,-3.64], b:[88,5.32,1.63, 1.88,2.42,-3.06],bow:[-.54,.16]},
    {lens:31, a:[53,16.97,1.16, .5,4.38,.23], b:[133,20.4,2.25, -.42,4.24,.02],bow:[.38,1.14]}
  ]
};
export function orbitRail(camera,seconds,tree){
  const t=Math.max(0,Math.min(2,seconds/takeSeconds));
  const take=t<1?0:1,u=t-take;
  const {a,b,bow,lens}=score[tree.species][take];
  const pan=u*(.53+.47*u*(3-2*u)),lift=4*pan*(1-pan);
  const at=i=>a[i]+(b[i]-a[i])*pan;
  const yaw=at(0)*Math.PI/180,age=tree.settings.age,scale=.34+.66*age;
  const target=new Vector3(at(3)*scale,at(4)*(.12+.88*age),at(5)*scale);
  const radius=(at(1)+bow[0]*lift)*scale*Math.max(1,1.56/camera.aspect);
  camera.position.set(target.x+radius*Math.sin(yaw),(at(2)+bow[1]*lift)*scale,target.z+radius*Math.cos(yaw));
  camera.fov=lens;
  camera.up.set(0,1,0);
  camera.lookAt(target);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  return {target,focus:camera.position.distanceTo(target),macro:0,take};
}

// After the warm orbit, a slower camera gives the arm tips a stable frame
// of reference. The steady load builds, two fronts arrive and the wood
// unloads. Angles are measured from +Z for the lens and +X for the flow.
export const stormSeconds=8;
export const stormOrder=['oak','birch','willow','maple'];
const stormLight={lighting:'storm',bearing:-50,elevation:16,exposure:.62,haze:.42,rays:.36,scattering:1.36};
// Initial azimuth, arc, radius, eye height, target height, target Z,
// prevailing heading, background at the crest, peak pulse.
const storm={
  oak:   [91, 13,20.9,2.74,5.97,-.52, -96,21,22],
  birch: [97,-14,16.5,2.26,7.12, .40,  91,20,24],
  willow:[76, 13,17.9,1.94,4.33,-.21, -83,24,25],
  maple: [79, 15,17.2,2.14,6.68, .04, -95,23,26]
};
const ease=x=>x*x*(3-2*x);
const ramp=(t,a,b)=>ease(Math.min(1,Math.max(0,(t-a)/(b-a))));
export function stormWeather(kind,t){
  const [,,,,,,heading,peak]=storm[kind];
  const force=ramp(t,.28,2.78)*(1-ramp(t,5.15,6.95));
  const turn=15*ramp(t,.8,2.6)-29*ramp(t,2.65,4.46)+14*ramp(t,4.7,6.65);
  return {wind:2.2+(peak-2.2)*force,heading:heading+turn,turbulence:.21+.21*force};
}
function stormSettings(params,kind){
  return {...stormWeather(kind,0),leafBreeze:params.has('leafBreeze')?canopySettings(params).leafBreeze:1.32};
}
export function stormWind(tree,offset=0){
  let tick=Math.round(offset*60);
  const pulse=storm[tree.species][8];
  function drive(){
    const frame=tick<0?0:tick%(stormSeconds*60);
    tick++;
    tree.configure(stormWeather(tree.species,frame/60));
    if(frame===68)tree.gust(.52*pulse);
    if(frame===214)tree.gust(pulse);
  }
  return {advance(seconds){tree.advance(seconds,drive);},get time(){return tick/60;}};
}
export function stormRail(camera,time,tree){
  const u=Math.min(1,Math.max(0,time/stormSeconds));
  const [angle,arc,d,eye,height,z]=storm[tree.species];
  // Slow down at peak force, with no roll, shake or automatic reframing.
  const glide=u+.63*Math.sin(u*2*Math.PI)/(2*Math.PI);
  const yaw=(angle+arc*glide)*Math.PI/180;
  const age=tree.settings.age,k=.34+.66*age;
  const r=d*k*(1.03-.04*glide)*Math.max(1,1.6/camera.aspect);
  const target=new Vector3(0,height*(.12+.88*age),z*k);
  camera.position.set(r*Math.sin(yaw),(eye+.45*glide)*k,z*k+r*Math.cos(yaw));
  camera.fov=32;
  camera.up.set(0,1,0);
  camera.lookAt(target);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  return {target,focus:camera.position.distanceTo(target),macro:0,take:0};
}

export const routes={
  drift,growth,glint,sunlit,breeze,gale,
  orbit:{name:'orbit',seconds:orbitSeconds,rail:orbitRail,weather:orbitWind,settings:orbitSettings,light:orbitLight},
  storm:{name:'storm',seconds:stormSeconds,rail:stormRail,weather:stormWind,settings:stormSettings,light:stormLight}
};
export function orbitRoute(params){
  const name=params.get('flight');
  if(!params.has('flight')&&canopyShot(params))return routes.drift;
  return Object.hasOwn(routes,name)?routes[name]:null;
}
