import {breeze,breezeOrder} from '../breeze.js';
import {drift} from '../drift.js';
import {glint} from '../glint.js';
import {sunlit} from '../sunlit.js';
import {gale,galeOrder} from '../gale.js';

// Shared cut list for mechanical replay, stereo cues, mux and packet checks.
// Variable shot lengths for the complete film. The chapter between maple
// and oak is an inspection of the maple, using the same wind parameters.
const chapters=drift.order.map((kind,i)=>({kind,name:'Drift',seconds:drift.clip,sourceStart:i*drift.clip}));
chapters.splice(1,0,{kind:'maple',name:'Mechanics',seconds:6,sourceStart:0});
const shorts=[
  {title:'Grove',route:{name:'grove'},chapters,order:chapters.map(c=>c.kind),speed:22},
  {title:'Drift-Study',route:{name:'study'},chapters,order:chapters.map(c=>c.kind),speed:22},
  {title:'Lamina',route:{name:'lamina',clip:6},order:['maple'],speed:22},
  {title:'Drift',route:drift,order:drift.order,speed:22},
  {title:'Glint',route:glint,order:['maple'],speed:22},
  {title:'Sunlit',route:sunlit,order:breezeOrder,speed:22},
  {title:'Breeze',route:breeze,order:breezeOrder,speed:22},
  {title:'Gale',route:gale,order:galeOrder,speed:45}
];
export const portrait=shorts.find(p=>process.argv.includes('--'+p.route.name));
if(portrait){
  portrait.score=portrait.title;
  if(!portrait.route.clouds&&portrait.route.skyToggle&&process.argv.includes('--clouds'))portrait.title+='-Clouds';
  portrait.seconds=portrait.route.clip??portrait.route.seconds;
  portrait.duration=portrait.chapters?.reduce((sum,c)=>sum+c.seconds,0)??portrait.seconds*portrait.order.length;
}
