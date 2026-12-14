import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Triangle} from '../lib/three.core.min.js';
import {Forest,Terrain,rng,rootMesh,rootReach,TreeSimulation} from 'living-forest/simulation';
import {clearance} from '../forest/terrain.js';
import {site} from '../valley/site.js';

function grid(height=()=>0){
  return new Terrain({bounds:[-30,-30,30,30],columns:120,height,tileSize:20});
}
const about=(a,b,tolerance=2e-6)=>assert.ok(Math.abs(a-b)<tolerance,a+' versus '+b);
const {forest,surface,rocks}=site();
test('The demo plants 10,000 stems, including all four species, with conservative rock clearance',()=>{
  assert.equal(forest.trees.length,10000);
  assert.equal(new Set(forest.trees.map(t=>t.species)).size,4);
  for(const t of forest.trees){
    for(const rock of rocks){
      const r=rock.radius+rootReach*t.radius;
      assert.ok((rock.x-t.x)**2+(rock.z-t.z)**2>=r*r);
    }
  }
});
test('Recover surface elevations from actual tile triangles, including both diagonals and edges',()=>{
  const rand=rng(278);
  const terrain=grid((x,z)=>Math.sin(1.4*x+z)+Math.cos(1.7*z));
  const a=new Vector3(),b=new Vector3(),c=new Vector3();
  for(const {positions:p,indices:k} of terrain.tiles){
    for(let i=0;i<k.length;i+=3){
      a.fromArray(p,k[i]*3);b.fromArray(p,k[i+1]*3);c.fromArray(p,k[i+2]*3);
      const point=new Triangle(a,b,c).getMidpoint(new Vector3());
      point.lerp(a,rand());
      about(terrain.heightAt(point.x,point.z),point.y);
      about(terrain.heightAt(a.x,a.z),a.y);
    }
  }
  assert.equal(terrain.heightAt(32,-30),null);
});
for(const [id,label] of ['slope','hollow','tile boundary'].entries()){
  test('Pinned roots in the valley — '+label,()=>{
    const t=forest.trees[id];
    const {x,y,z,radius}=t;
    const m=rootMesh(surface,t),p=m.positions;
    const gap=i=>y+p[i*3+1]-surface.heightAt(x+p[i*3],z+p[3*i+2]);
    for(let i=0;i<m.rim.length;i++){
      assert.ok(gap(i)<0);
      about(gap(m.rim.length+i),0);
      assert.ok(gap(2*m.rim.length+i)>0);
    }
    for(const [i] of m.contact){
      assert.ok(gap(i-4)<0 && gap(i+4)<0,'root edges must be embedded');
      for(let j=i-4;j<=i+4;j++)assert.ok(Math.hypot(p[j*3],p[j*3+2])<=rootReach*radius);
    }
    assert.ok(m.contact.length>160);
    if(id===2){
      assert.equal((x-surface.bounds[0])%surface.tileSize,0);
      assert.ok(m.rim.some(q=>q.u>0)&&m.rim.some(q=>q.u<0));
    }
    assert.equal(y,surface.heightAt(x,z));
    assert.deepEqual(rootMesh(surface,t).positions,m.positions);
  });
}
test('Sphere contact follows the slope normal and shoot constraints inherit the optional surface',()=>{
  const hill=grid((x,z)=>.62*x-.27*z);
  const n=new Vector3();
  about(clearance(hill,1,.62,0,.1,n),-.1);
  about(n.dot(new Vector3(-.62,1,.27).normalize()),1);
  const oak=new TreeSimulation({species:'oak',surface:hill});
  assert.equal(oak.contacts.surface,hill);
  const tip=oak.nodes.find(node=>node.order===4);
  tip.end.set(1,.52,0);
  tip.force.setScalar(0);oak.contacts.apply(oak);
  assert.ok(oak.contacts.floor>0&&tip.force.dot(n)>0);
});
test('Seed, density, exclusion, chronological rewind and cleanup',()=>{
  const opts={surface:grid((x,z)=>.04*x*z),count:90,seed:456,species:['birch','oak'],density:x=>x>0?1:0};
  const a=new Forest(opts),b=new Forest(opts);
  assert.equal(a.trees.length,90);
  assert.ok(a.trees.every(t=>t.x>0&&opts.species.includes(t.species)));
  assert.deepEqual(a.trees,b.trees);
  assert.notDeepEqual(a.trees,new Forest({...opts,seed:9}).trees);
  const end=JSON.stringify(a.trees);
  a.setYear(32);
  const young=JSON.stringify(a.trees);
  assert.notEqual(young,end);
  a.setYear(99).setYear(32);
  assert.equal(young,JSON.stringify(a.trees));
  a.setYear(100);
  assert.equal(end,JSON.stringify(a.trees));
  assert.throws(()=>new Forest({...opts,plants:[{x:10,z:0}],rocks:[{x:10,z:0,radius:1}]}),RangeError);
  a.dispose();a.dispose();
  assert.equal(a.trees.length+a.cells.size+a.gusts.length,0);
});
test('Wind front propagates, shelters downwind, rings down and has identical trunk phase at every LOD',()=>{
  const f=new Forest({surface:grid(),wind:0,count:3,plants:[0,5,10].map(x=>({x,z:0,birth:0,species:'oak',size:1}))});
  const [a,b,c]=f.trees;
  assert.ok(a.exposure>b.exposure);
  f.gust(0,0,{speed:10,at:0});
  assert.equal(f.motion(a).x,0);
  f.seek(.26);
  const m=f.motion(a);
  assert.ok(m.pulse>.4);
  assert.equal(f.motion(c).pulse,0);
  f.seek(1.26);
  assert.ok(f.motion(c).pulse>0);
  assert.equal(f.motion(c,0).x,f.motion(c,1).x);
  assert.notEqual(f.motion(c).flex,0);
  f.seek(8);
  about(f.motion(c).x,0);about(f.motion(c).flex,0);
  assert.deepEqual(f.seek(.26).motion(a),m);
  f.setWind(3,180);
  assert.ok(c.exposure>a.exposure);
  assert.equal(f.nearest(4.8,0),b);
});
