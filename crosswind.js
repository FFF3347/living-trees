import {Vector3} from 'three';

export const canopyLight=Object.freeze({bearing:-64,elevation:15,exposure:-.12,haze:.45,rays:.49});
export function canopyShot(params){
  return params.get('flight')==='canopy'||(!params.has('flight')&&!params.has('ground')&&!params.has('slope'));
}

// The tree reads the score once per mechanical tick, independent of the
// display clock. Turn in lighter air, letting the branches unload first.
// Seconds, background speed (m/s), heading (degrees), turbulence.
const weather=[
  [0,5.4,-70,.34],[1.6,10.4,-84,.42],[3.4,6.2,-99,.54],
  [4.7,1.2,-122,.23],[5.8,2.8,-204,.33],[7.1,9.3,-237,.46],
  [8.7,15,-269,.32],[9.8,14.2,-287,.41],[10.9,6,-265,.54],
  [12.3,1.5,-215,.20],[13.4,3,-135,.37],[14.5,7.1,-115,.6],
  [15.7,12.6,-85,.64],[17,7.8,-42,.62],[18.9,14.4,-69,.4],
  [20,7.5,-90,.65],[21.5,1.4,-121,.24],[22.5,3.8,-215,.38],
  [23.7,11,-259,.32],[24.8,17,-279,.45],[26.2,16.3,-265,.4],
  [27.2,12.7,-248,.35],[28.6,2.6,-190,.26],[29.3,2,-122,.29],
  [30,5.4,-70,.34]
];
// A pulse peaks 0.83 s after launch at the trunk. On either side of the
// crown the simulation adds the projected span distance divided by 19 m/s.
const pulses=new Map([
  [52,13],[171,7],[455,14],[563,9],
  [799,10],[912,14],[1064,11],[1361,8],[1518,16]
]);
const ease=x=>x*x*(3-2*x);
const mix=(a,b,s)=>a+(b-a)*s;

export function canopyWeather(time){
  const t=(time%30+30)%30;
  let k=1;
  while(weather[k][0]<t)k++;
  const a=weather[k-1],b=weather[k],s=ease((t-a[0])/(b[0]-a[0]));
  return {wind:mix(a[1],b[1],s),heading:mix(a[2],b[2],s),turbulence:mix(a[3],b[3],s)};
}
export const firstBreeze=canopyWeather(0);
export function canopySettings(params){
  const amount=Number(params.get('leafBreeze')??1);
  return {...firstBreeze,leafBreeze:Number.isFinite(amount)?amount:1};
}

export function crosswind(tree,offset=0){
  let tick=Math.round(offset*60);
  function drive(){
    const frame=((tick++%1800)+1800)%1800;
    tree.configure(canopyWeather(frame/60));
    if(pulses.has(frame))tree.gust(pulses.get(frame));
  }
  return {advance(seconds){tree.advance(seconds,drive);},get time(){return tick/60;}};
}

// A fixed point in the crown gives a reference for sway and spring-back.
// Only the camera moves on the arc. No part of the wind drives its pose.
export function canopyRail(camera,time,sim){
  const t=Math.max(0,Math.min(1,time/30));
  const pan=.32*t+.68*ease(t);
  const az=(76+34*pan)*Math.PI/180;
  const span=Math.sin(t*Math.PI)**2;
  const age=.34+.66*sim.settings.age;
  const [center,radius,eye,offset]={
    maple:[6.61,18.6,2.43,.14],oak:[5.94,23.4,3.1,-.2],
    birch:[7.02,20.4,3,.15],willow:[4.07,21.8,2.3,.02]
  }[sim.species];
  const aim=new Vector3(0,center*(.12+.88*sim.settings.age),offset*age);
  const dist=radius*(1-.054*span)*Math.max(1,(sim.species==='oak'?1.62:1.43)/camera.aspect)*age;
  camera.position.set(dist*Math.sin(az),(eye+.8*span-1.02*pan)*age,dist*Math.cos(az));
  camera.fov=30;
  camera.up.set(0,1,0);
  camera.lookAt(aim);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  return {target:aim,focus:dist,macro:0};
}
