import {Vector3} from 'three';
import {canopySettings} from './crosswind.js';

// Four full-length portraits. Keep each tree in its own mechanical time,
// including the 138 settling ticks before the first exposed frame.
export const galeOrder=['maple','oak','birch','willow'];
const seconds=4.5;
const score={
  // [compliance, damping, opening direction, first gust tick and speed,
  //  second gust tick and speed, sustained high wind, direction of turn]
  maple:  [11,.24, -80,  1,30, 112,23, 31, 1],
  oak:    [17,.22,  93, 13,25, 126,34, 34,-1],
  birch:  [12,.235,-98,  5,32,  98,25, 31, 1],
  willow: [20,.24,  84,  0,31, 121,33, 34,-1]
};
const smooth=x=>x*x*(3-2*x);
const ramp=(t,a,b)=>smooth(Math.min(1,Math.max(0,(t-a)/(b-a))));
export function galeWeather(kind,t){
  const [,,az,first,,second,,peak,turn]=score[kind];
  const a=first/60+.83,b=second/60+.83;
  const u=Math.max(0,t);
  const push=ramp(u,0,a-.15)*(1-ramp(u,a+.12,a+.73));
  const pull=ramp(u,b-.84,b-.09)*(1-ramp(u,b+.1,b+.77));
  // Veer in the saddle between pressure fronts. The return is continuous
  // across the loop even when the camera is held.
  const cross=ramp(u,a+.34,b-.5)*(1-ramp(u,b+.47,seconds));
  const eddy=Math.sin(u*4*Math.PI/seconds);
  return {wind:16+(peak-16)*(push+pull),heading:az+turn*(172*cross+8*eddy),
    turbulence:.3+.07*eddy+.06*pull};
}
function galeSettings(params,kind){
  const [trunkFlex,damping]=score[kind];
  return {...galeWeather(kind,0),trunkFlex,damping,
    leafBreeze:params.has('leafBreeze')?canopySettings(params).leafBreeze:1.38};
}
function galeWind(tree,offset=0){
  const [,,,first,left,second,right]=score[tree.species];
  let tick=Math.round(offset*60);
  function drive(){
    const frame=tick<0?-1:tick%(seconds*60);
    tick++;
    tree.configure(galeWeather(tree.species,frame/60));
    if(frame===first)tree.gust(left);
    if(frame===second)tree.gust(right);
  }
  return {advance(dt){tree.advance(dt,drive);},get time(){return tick/60;}};
}

// Azimuth and arc in degrees, distance, dolly travel, eye height,
// centre height and horizontal bias. Camera motion is independent of load.
const lens={
  maple:  [83, 10,24.2,2.50,1.94,5.23, .32],
  oak:    [101,-9,26.8,2.80,2.48,5.55, .05],
  birch:  [94,-11,26.8,2.85,1.58,5.88, .22],
  willow: [80, 11,21.8,2.14,1.54,4.36,-.06]
};
function galeRail(camera,time,tree){
  const [start,arc,radius,travel,eye,height,z]=lens[tree.species];
  const t=Math.min(1,Math.max(0,time/seconds)),glide=.42*t+.58*smooth(t);
  const angle=(start+arc*glide)*Math.PI/180;
  const close=ramp(t,0,.63)*(1-ramp(t,.67,1));
  const age=tree.settings.age,k=.34+.66*age;
  const d=(radius-travel*close)*k*Math.max(1,1.56/camera.aspect);
  const target=new Vector3(0,height*(.12+.88*age),z*k);
  camera.position.set(d*Math.sin(angle),(eye+.48*glide)*k,z*k+d*Math.cos(angle));
  camera.up.set(0,1,0);
  camera.fov=32;
  camera.lookAt(target);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  return {target,focus:camera.position.distanceTo(target),macro:0,take:0};
}
export const gale={
  name:'gale',seconds,rail:galeRail,weather:galeWind,settings:galeSettings,
  light:{bearing:-76,elevation:15.6,exposure:-.28,haze:.16,rays:.85,scattering:.94}
};
