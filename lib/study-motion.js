// Mechanical control track for the 24-second study. No renderer needed.
import {TreeSimulation} from './tree.js';
import {advanceTree,ease} from './contact-motion.js';

export const studyShots=[
  [0,   'crown',   'opening'],
  [70,  'macro',   'opening'],
  [110, 'pair',    'opening'],
  [140, 'winds',   'low','high'],
  [255, 'loads',   'low','high'],
  [320, 'curves',  'low','high'],
  [380, 'birch',   'birch'],
  [440, 'oak',     'oak'],
  [500, 'willow',  'willow'],
  [560, 'grove',   'birch','oak','willow'],
  [632, 'finale',  'finale']
];
export const shotAt=f=>studyShots[studyShots.findLastIndex(([at])=>f>=at)];
export const settings={
  opening:['maple',-30],low:['maple',98],high:['maple',98],
  birch:['birch',338],oak:['oak',338],willow:['willow',338],finale:['maple',590]
};
function advance(tree,name,f){
  if(name==='opening')return advanceTree(tree,f);
  if(name==='low'||name==='high'){
    const k=name==='low'?3:18;
    const heading=-42+92*ease(f,112,172)-119*ease(f,172,238)+82*ease(f,234,307)-43*ease(f,301,357);
    tree.configure({wind:k,heading,turbulence:.32});
    if(f===146)tree.gust(k*.27);
    if(f===216)tree.gust(k*.32);
    if(f===269)tree.gust(k*.48);
    if(f===337)tree.gust(k*.59);
  }else if(name==='finale'){
    tree.configure({wind:9+6*ease(f,614,688),heading:-65+110*ease(f,615,715),turbulence:.30});
    if(f===620)tree.gust(8);
    if(f===680)tree.gust(8);
  }else{
    // All three species run the same wind clock, including off-camera time.
    tree.configure({wind:9.5+3.5*Math.sin((f-350)*.058),
      heading:58*Math.sin((f-356)*.052),turbulence:.31});
    if([376,433,492,570].includes(f))tree.gust(8.5);
  }
  tree.step(1/30);
}
export function createTrack(name){
  const [species,first]=settings[name];
  const sim=new TreeSimulation({seed:19,species,age:1,wind:11,turbulence:.28,payload:0});
  const tips=sim.branches.map(branch=>branch.at(-1)).filter(n=>n.order===4);
  const previous=new Float64Array(tips.length*3);
  const history={wind:new Float32Array(720),base:new Float32Array(720),motion:new Float32Array(720)};
  let frame=first-1;
  function tick(){
    const f=++frame;
    for(let i=0;i<tips.length;i++)tips[i].end.toArray(previous,i*3);
    advance(sim,name,f);
    if(f<0)return;
    let sum=0;
    for(let i=0;i<tips.length;i++){
      const p=tips[i].end,j=i*3;
      sum+=(p.x-previous[j])**2+(p.y-previous[j+1])**2+(p.z-previous[j+2])**2;
    }
    history.wind[f]=sim.speed;
    history.base[f]=sim.baseStress/1e6;
    history.motion[f]=30*Math.sqrt(sum/tips.length);
  }
  return {name,sim,first,history,tick,get frame(){return frame;}};
}
