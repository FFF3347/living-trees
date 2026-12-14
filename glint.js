import {sunlit} from './sunlit.js';

// Integrate a 1 -> .6 -> 1 speed ramp. One second of smooth acceleration
// on either side keeps both velocity and acceleration continuous. The rail
// takes three extra seconds but the weather and leaf solvers never slow down.
const ramp=x=>x*x*x*(1-.5*x);
export function glintTime(seconds){
  const x=Math.min(8.5,Math.max(0,seconds-2.75));
  const delay=x<1?ramp(x):x<7.5?x-.5:7.5-ramp(8.5-x);
  return seconds-.4*delay;
}

function rail(camera,time,tree){
  // Start at the wide end on every species, including the two which used
  // to start close for the reverse shot in the Sunlit edit.
  const exit=tree.species==='willow'||tree.species==='oak';
  return sunlit.rail(camera,glintTime(time)-(exit?sunlit.clip:0),tree);
}
export const glint={
  ...sunlit,name:'glint',rail,seconds:sunlit.seconds+3,clip:14,
  settings:(params,kind)=>({...sunlit.settings(params,kind),windRipple:.82}),
  air:{backlight:true,pollen:1250},
  light:{...sunlit.light,haze:.43,rays:1.16,exposure:-.36}
};
