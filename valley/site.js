import {Terrain, Forest, rng, clamp} from 'living-forest';

export const sun=[.265,.228,-.938];
export const mist=[.606,.702,.738],haze=.0085;
export const bounds=[-256,-320,256,192];
const sq=x=>x*x;
const sat=x=>clamp(x,0,1);
export const stream=z=>13+6*Math.sin(z*.072)+2.6*Math.sin(z*.153)+11*Math.sin(z*.031);
export const bank=(x,z)=>Math.abs(x-stream(z))-(2.37+.70*Math.cos(.13*z));
function elevation(x,z){
  const d=bank(x,z);
  const k=Math.max(0,d);
  const side=sat((k-5)/65);
  const ridge= .54*Math.sin(x*.046+2.35*Math.sin(z*.025))+.29*Math.cos(z*.073)+.21*Math.sin(x*.075+z*.113);
  const high=side*(22+ridge*12)+.005*sq(Math.max(0,k-90))*.15;
  const roll=(Math.sin(x*.29+z*.19)+Math.cos(x*.17-z*.37))*.48
    +.13*Math.sin(x*.75+z*.28)+.087*Math.cos(1.44*z-x*.66)+.048*Math.sin(2.7*x+2*z);
  const talus=3.2*Math.exp(-sq((x+4)/7.3)-sq((z-1)/10));
  const hollow=2.8*Math.exp(-sq((x+13)/3)-sq((z+20)/3));
  return Math.min(0,.41*d)+.94*(1-Math.exp(-k*.41))+.052*k+high+talus-hollow+roll*sat(k*.45);
}
const plants=[
  {x:0,z:0,species:'oak',size:1.61,birth:-10,rotation:0},
  {x:-13,z:-20,species:'maple',size:1.21,birth:0},
  {x:-64,z:-32,species:'birch',size:1.33,birth:10}
];

export function finale(forest){
  forest.gust(-132,-48,{at:24.13,speed:38,strength:2.45,range:368});
}
export function site(count=10000){
  const surface=new Terrain({bounds,columns:512,height:elevation,tileSize:64});
  const random=rng(13078),rocks=[];
  for(let i=0;i<840;i++){
    const z=random()*260-187;
    const x=i%5===0?random()*200-93:stream(z)+(random()-.5)*10.5;
    const radius=.11+random()**3*1.08;
    if(plants.some(p=>Math.hypot(x-p.x,z-p.z)<radius+4))continue;
    rocks.push({x,z,radius,y:surface.heightAt(x,z)});
  }
  function habitat(x,z,y){
    const d=bank(x,z);
    if(d<1.1)return null;
    if(Math.hypot(x,z)<7.8&&(x!==0||z!==0))return null;
    // Leave an open corridor over the wet meadow.
    const glade=Math.exp(-sq((z+14)/28)-sq((x-11)/22));
    const patch=Math.sin(x*.087+z*.095)*.2+.24*Math.sin(z*.17+Math.cos(x*.15)*2.1);
    const light=sat(.93-.013*y+.16*glade-patch*.54);
    const moisture=sat(Math.exp(-d*.086)+.15*patch);
    const density=d<4?.54:sat(.23+.51*sat((d-5)/16)+patch-.71*glade);
    const weights=d<4.8?{willow:6,birch:.45}:d<18?{birch:4,oak:.38,maple:.63}:
      {oak:1.68-patch,maple:.38+Math.max(0,patch)*1.4,birch:.14};
    return {moisture,light,density,weights};
  }
  const forest=new Forest({surface,seed:82915,count,plants,rocks,spacing:3.35,habitat,wind:4.5,heading:-14});
  finale(forest);
  return {surface,forest,rocks};
}
