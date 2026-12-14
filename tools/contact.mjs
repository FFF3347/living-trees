import {writeFileSync} from 'node:fs';
import {rootMesh,rootReach} from 'living-forest/simulation';
import {site} from '../valley/site.js';

const {forest,surface,rocks}=site();
let closest=Infinity;
for(const t of forest.trees)for(const b of rocks){
  const dx=t.x-b.x,dz=t.z-b.z;
  if(Math.abs(dx)>10||Math.abs(dz)>10)continue;
  closest=Math.min(closest,Math.hypot(dx,dz)-b.radius-t.radius*rootReach);
}
const rows=[];
for(const t of forest.trees.slice(0,3)){
  const m=rootMesh(surface,t);
  const p=new Float32Array(m.positions);
  let maxError=0,skirt=-Infinity,highestLip=-Infinity,samples=0;
  function gap(i,j=i,f=0){
    const point=k=>p[3*i+k]*(1-f)+p[3*j+k]*f;
    samples++;
    return t.y+point(1)-surface.heightAt(t.x+point(0),t.z+point(2));
  }
  for(let i=0;i<m.rim.length-1;i++){
    maxError=Math.max(maxError,Math.abs(gap(i+m.rim.length)));
    for(let k=0;k<=12;k++)skirt=Math.max(skirt,gap(i,i+1,k/12));
  }
  // Both edges of every arched root strip, including spans crossing a
  // mesh triangle boundary. Fork and main root start at separate strips.
  for(let n=0;n<m.contact.length;n++){
    const [i]=m.contact[n];
    const start=n%27===0||n%27===17;
    for(const j of [i-4,i+4]){
      for(let k=0;k<=12;k++)highestLip=Math.max(highestLip,gap(j,start?j:j-9,k/12));
    }
  }
  const heights=m.rim.map(v=>v.h);
  rows.push({id:t.id,species:t.species,x:t.x,y:t.y,z:t.z,radius:t.radius,perimeterRelief:Math.max(...heights)-Math.min(...heights),
    samples,maxError,skirt,highestLip});
}
const result={count:forest.trees.length,rocks:rocks.length,minimumRockClearance:closest,rows};
console.log(JSON.stringify(result));
writeFileSync('evidence/contact.json',JSON.stringify(result,null,2)+'\n');
if(closest<0||rows.some(r=>r.maxError>1e-5||r.highestLip>0||r.skirt>0))process.exitCode=1;
