// Replay both capture schedules independently of the camera. Compare
// integrated twig positions, post-contact hinge angles and aerodynamic twist.
import {TreeSimulation,windSequence} from '../forest/simulation.js';
import {placeLeaves} from '../lib/leaf-layout.js';
import {bladeTrack,cadence} from '../lib/study-leaves.js';
function stats(a){
  a.sort((x,y)=>x-y);
  return Object.fromEntries([['median',.5],['p95',.95],['peak',1]].map(([k,p])=>[k,+a[Math.floor((a.length-1)*p)].toFixed(3)]));
}
function record(newWeather){
  const tree=new TreeSimulation({wind:10,heading:-24});
  for(let k=0;k<138;k++)tree.step();
  const wind=windSequence(tree);
  const geo=placeLeaves(tree),solver=geo.userData.contact;
  const track=bladeTrack(geo);
  if(newWeather)solver.update(tree);
  const sample=solver.blades.filter((_,i)=>i%131===0);
  const tips=tree.branches.filter(chain=>chain[0].order>=3).filter((_,i)=>i%17===0).map(chain=>chain.at(-1));
  const top=tree.branches[0].at(-1),history=[];
  const speed=[],shift=[],bending=[],angle=[],torsion=[];
  for(let i=0;i<900;i++){
    if(newWeather)wind.advance(1/30);
    else{
      if([0,125,194,720].includes(i))tree.gust(10);
      tree.step();tree.step();
    }
    if(newWeather)solver.update(tree);
    else{
      if(!i)solver.update(tree);
      if(i%cadence===0)track.sample(tree);
      track.interpolate(tree,i);
    }
    speed.push(tree.speed);
    const state={top:top.end.clone(),tips:tips.map(n=>n.end.clone()),
      angles:sample.map(b=>solver.flex[b.id*2]),twists:sample.map(b=>solver.twist[b.id])};
    if(history.length===15){
      const first=history.shift();
      bending.push(state.top.distanceTo(first.top)*100);
      state.tips.forEach((p,j)=>shift.push(p.distanceTo(first.tips[j])*100));
      state.twists.forEach((a,j)=>torsion.push(Math.abs(a-first.twists[j])*180/Math.PI));
      state.angles.forEach((a,j)=>angle.push(Math.abs(a-first.angles[j])*180/Math.PI));
    }
    history.push(state);
  }
  return {twigCount:tips.length,bladeCount:sample.length,windMetresPerSecond:stats(speed),
    twigDeltaCm:stats(shift),stemTopDeltaCm:stats(bending),hingeDeltaDegrees:stats(angle),twistDeltaDegrees:stats(torsion)};
}
console.log(JSON.stringify({seed:19,species:'maple',seconds:30,samplesPerSecond:30,deltaSeconds:.5,previous:record(false),current:record(true)},null,2));
