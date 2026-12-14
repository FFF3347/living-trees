import {readFileSync,writeFileSync} from 'node:fs';
import {Vector3} from 'three';
import assert from 'node:assert/strict';

const raw=readFileSync('dist/Living-Forest-Relief-160mm.stl');
const faces=raw.readUInt32LE(80),ids=new Map(),edges=new Set();
const min=new Vector3(Infinity,Infinity,Infinity),max=min.clone().negate();
let volume=0,area=Infinity;
const vector=offset=>new Vector3(raw.readFloatLE(offset),raw.readFloatLE(offset+4),raw.readFloatLE(offset+8));
assert.equal(raw.length,84+50*faces);
for(let i=84;i<raw.length;i+=50){
  const [n,a,b,c]=[0,12,24,36].map(v=>vector(i+v));
  const normal=b.clone().sub(a).cross(c.clone().sub(a));
  area=Math.min(area,normal.length()/2);
  assert.ok(normal.normalize().dot(n)>.999);
  volume+=a.dot(b.clone().cross(c))/6;
  const corners=[a,b,c].map(v=>{
    min.min(v);max.max(v);
    const key=v.toArray().join(',');
    if(!ids.has(key))ids.set(key,ids.size);
    return ids.get(key);
  });
  for(let j=0;j<3;j++){
    const from=corners[j],to=corners[(j+1)%3];
    const key=from*1e6+to;
    assert.ok(!edges.has(key),'Duplicate oriented edge');
    edges.add(key);
  }
}
for(const edge of edges)assert.ok(edges.has((edge%1e6)*1e6+Math.floor(edge/1e6)),'Open edge');
const euler=ids.size-edges.size/2+faces;
assert.equal(euler,2);
assert.ok(area>0&&volume>0);
assert.equal(min.z,0);
assert.equal(max.z,160);
const report={faces,vertices:ids.size,edges:edges.size/2,euler,openEdges:0,
  minimumFaceAreaMm2:area,volumeCm3:volume/1000,sizeMm:max.sub(min).toArray()};
console.log(report);
writeFileSync('evidence/relief-solid.json',JSON.stringify(report,null,2)+'\n');
