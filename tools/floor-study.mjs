import {TreeSimulation,windSequence,plantTree,Terrain} from 'living-forest';
import {Vector3} from 'three';
import {clearance} from '../forest/terrain.js';
const norm=new Vector3();
for(const [species,grade,seed] of [['willow',0,19],['willow',.25,19],['birch',0,19],['oak',0,19],['maple',0,19],['willow',0,42],['willow',0,7]]){
 const surface=grade?new Terrain({bounds:[-16,-16,16,16],columns:128,height:(x,z)=>grade*x+.05*Math.sin(z*4)}):null;
 const s=surface?plantTree({species,seed,surface,wind:10,heading:-24}):new TreeSimulation({species,seed,wind:10,heading:-24});
 let prev=s.nodes.map(n=>n.end.clone()),vel=prev.map(()=>new Vector3()),max=0,min=100,maxSpeed=0,total=0,contact=0,maxDelta=0,id;
 const d=new Vector3();
 const w=windSequence(s);
 for(let k=-138;k<360;k++){
   if(k<0)s.step();else w.advance(1/60);
   let bad=0,low=20;
   for(const n of s.nodes){
     if(!n.order)continue;
     const {x,y,z}=n.end;
     const gap=clearance(s.surface,x,y,z,n.r1*n.thickness,norm);
     low=Math.min(low,gap);
     if(gap<0)bad++;
     d.copy(n.end).sub(prev[n.id]);
     if(k>=0&&gap<.25){
       maxSpeed=Math.max(d.length(),maxSpeed);
       if(d.distanceTo(vel[n.id])>maxDelta){maxDelta=d.distanceTo(vel[n.id]);id=n.id;}
     }
     prev[n.id].copy(n.end);vel[n.id].copy(d);
   }
   if(k>=0){min=Math.min(low,min);total+=bad;max=Math.max(max,bad);contact+=s.contacts.floor;}
 }
 console.log(JSON.stringify({species,grade,seed,min,total,max,contact,maxSpeed,maxDelta,id}));
}
