import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {PerspectiveCamera,Vector3} from 'three';
import {Terrain,plantTree,TreeSimulation} from 'living-forest';
import {mapleStem,mapleFoot,rootContact,stemSides} from '../forest/stem.js';
import {reliefField,engrave} from '../forest/relief.js';
import {reliefRail} from '../relief-stage.js';

const tree=new TreeSimulation({seed:19});
const empty=()=>Object.fromEntries('position normal uv index segment woodAxis ageShade barkSkin'.split(' ').map(k=>[k,[]]));
const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);

test('The stem wraps, stays attached to the foot and uses only original joints',()=>{
  const g=empty(),rows=mapleStem(tree,g);
  assert.equal(tree.leaves,42438);
  assert.equal(tree.nodes.length,6088);
  assert.equal(g.index.length,6*stemSides*(rows.length-1));
  const v=new Vector3();
  for(const {start} of rows){
    for(let c=0;c<3;c++){
      approx(g.position[3*start+c],g.position[3*(start+stemSides)+c]);
      approx(g.normal[3*start+c],g.normal[3*(start+stemSides)+c]);
    }
    approx(g.uv[2*(start+stemSides)]-g.uv[2*start],1);
    approx(g.uv[2*start+1],g.uv[2*(start+stemSides)+1]);
    for(let i=start;i<=start+stemSides;i++){
      assert.ok(g.segment[i]>=0&&g.segment[i]<16);
      assert.ok(g.barkSkin[i*2]>=0&&g.barkSkin[i*2]<=1);
      approx(v.fromArray(g.normal,i*3).length(),1);
    }
  }
  const m=mapleFoot(tree,1);
  for(let i=0;i<3*(stemSides+1);i++)approx(m.positions[i],g.position[i]);
  for(let i=0;i<2*(stemSides+1);i++)approx(m.uv[i],g.uv[i]);
});

test('Physical displacement is periodic, deterministic and leaves a pinned vertex alone',()=>{
  const field=reliefField(new Uint8Array([24,189,18,204]),new Uint8Array([118,245,128,248]),2);
  for(let i=-100;i<=100;i++)approx(field(i*.07,i/13),field(1+i*.07,i/13));
  const original=new Float32Array([1,0,0,2,0,0]);
  const a=original.slice(),b=original.slice();
  const normals=[1,0,0,1,0,0],offset=[.060*field(.5,.5),0];
  engrave(a,normals,offset);
  engrave(b,normals,offset);
  assert.notEqual(a[0],1);
  assert.equal(a[3],2);
  assert.deepEqual(a,b);
});

for(const [label,height] of [
  ['bank',(x,z)=>.53*x-.22*z],
  ['hollow',(x,z)=>.3*(x*x+z*z)],
  ['four tiles',(x,z)=>.26*Math.sin(2*x+z)-.17*z]
])test('Engraved maple on '+label+' stays seated after growth and rewind',()=>{
  const surface=new Terrain({bounds:[-8,-8,8,8],columns:64,tileSize:32,height});
  const t=plantTree({surface,seed:19});
  let first;
  for(const age of [1,.38,.77,1]){
    t.configure({age});
    const scale=t.nodes[0].thickness,m=mapleFoot(t,scale);
    const gap=i=>{
      const x=m.positions[i*3]*scale,z=m.positions[i*3+2]*scale;
      return m.positions[i*3+1]*scale-surface.heightAt(x,z);
    };
    const width=2*stemSides+1;
    for(let i=m.shade.length-width;i<m.shade.length;i++){
      assert.ok(gap(i)<0);
      assert.equal(m.strength[i],0);
    }
    // Every radial strip on this triangulated ground crosses the soil.
    for(let i=0;i<=stemSides;i++)assert.ok(gap(i)>0);
    if(!first)first=m.positions;
    else if(age===1)assert.deepEqual(m.positions,first);
  }
  assert.throws(()=>plantTree({surface,rocks:[{x:1.72,z:0,radius:.025}]}),/Rock/);
});

test('Contact mask is anchored to the same seed and fades to zero beyond the foot',()=>{
  const map=rootContact(tree),next=rootContact(tree);
  assert.deepEqual(map.image.data,next.image.data);
  const {width,data}=map.image;
  assert.ok(data[(width+1)*width/2]>245);
  assert.equal(data[0],0);
  map.dispose();next.dispose();
});

test('The 30 s relief dolly is continuous and stays above the surface',()=>{
  for(const aspect of [16/9,9/16]){
    const c=new PerspectiveCamera(39,aspect,.022,350);
    let prev;
    for(let k=0;k<=1800;k++){
      const pose=reliefRail(c,k/60,tree,{});
      assert.ok(pose.focus>.2&&c.position.y>.18);
      if(prev)assert.ok(prev.distanceTo(c.position)<.25);
      prev=c.position.clone();
    }
  }
});

test('The bundled scan matches the image files attributed in the asset notice',()=>{
  for(const [name,hash] of Object.entries({
    diff:'6661ce5ba6acc2071f99d28b9bb8f1d6',arm:'5ff81ced228cdbf328a603263ab6d76d',
    nor_gl:'39db6c4574fb58de1ad164442e9d6287',disp:'88dbb65ff3ade168ab5bea53b035cf82'
  })){
    const bytes=readFileSync(new URL('../forest/assets/brown-'+name+'.jpg',import.meta.url));
    assert.equal(createHash('md5').update(bytes).digest('hex'),hash);
  }
});
