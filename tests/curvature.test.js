import assert from 'node:assert/strict';
import test from 'node:test';
import {refineLeaves} from 'living-forest';
import {bladeGrid} from '../forest/leaf-curvature.js';
import {Vector3,Quaternion} from 'three';

function sheet(height=0){
  const vertices=new Float64Array(36);
  for(let i=0;i<12;i++){
    const x=i%3-1,y=Math.floor(i/3)-1;
    new Vector3(x*.054,y*.06,height+.006*x*x+.004*y*y+.003*x*y).toArray(vertices,3*i);
  }
  return {sourceId:1,vertices};
}
const point=(s,i)=>new Vector3().fromArray(s.vertices,3*i);

test('The fine blade reproduces the bend, cup and twist and interpolates the original controls',()=>{
  const s=sheet(),original=s.vertices.slice(),[fine]=refineLeaves([s]);
  const {tri,uv}=bladeGrid(12);
  assert.equal(tri.length,1728);
  assert.equal(uv.length,925);
  assert.deepEqual(original,s.vertices);
  for(let c=0;c<12;c++)assert.ok(point(s,c).distanceTo(point(fine,12*(c%3)+300*Math.floor(c/3)))<1e-12);
  for(let j=12;j<=36;j++)for(let k=0;k<=24;k++){
    const x=k/12-1,y=j/12-1,z=.006*x*x+.004*y*y+.003*x*y;
    assert.ok(Math.abs(point(fine,25*j+k).z-z)<1e-12);
  }
  assert.throws(()=>refineLeaves([fine]),RangeError);
  for(const n of [0,-1,1.5,25])assert.throws(()=>refineLeaves([s],n),RangeError);
});

test('Curving stops at a neighbouring surface and does not change its side',()=>{
  const a=sheet(),b=sheet(.0002);
  b.sourceId=2;
  const pair=refineLeaves([a,b]),single=refineLeaves([a])[0];
  for(let i=0;i<bladeGrid(12).uv.length;i++){
    const {indices,linear}=bladeGrid(12).weights[i];
    const expected=new Vector3();
    indices.forEach((j,k)=>expected.addScaledVector(point(a,j),linear[k]));
    assert.ok(point(pair[0],i).distanceTo(expected)<1e-12);
    assert.ok(Math.abs(point(pair[1],i).z-expected.z-.0002)<1e-12);
  }
  assert.ok(point(pair[0],25*18+6).distanceTo(point(single,25*18+6))>.001);
});

test('Moving the observation frame does not change the curvature or its phase',()=>{
  const q=new Quaternion().setFromAxisAngle(new Vector3(1,2,3).normalize(),.82);
  const move=p=>p.applyQuaternion(q).add(new Vector3(-2,4,1));
  function transform(s){
    const result={...s,vertices:s.vertices.slice()};
    for(let i=0;i<s.vertices.length/3;i++)move(point(s,i)).toArray(result.vertices,3*i);
    return result;
  }
  const leaves=[sheet(),sheet(.014)];
  const before=refineLeaves(leaves).map(transform),after=refineLeaves(leaves.map(transform));
  for(const [i,s] of before.entries())assert.ok(s.vertices.every((x,j)=>Math.abs(x-after[i].vertices[j])<1e-11));
});
