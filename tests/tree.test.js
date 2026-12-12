import test from 'node:test';
import assert from 'node:assert/strict';
import {TreeSimulation, species, flexuralRigidity, bendingStress, windForce} from '../lib/tree.js';
import {Vector3} from '../lib/three.core.min.js';

function close(a,b,tol=1e-8) {
  assert.ok(Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),a+' ≠ '+b);
}
const still={wind:0,turbulence:0,gravity:0};
function run(s,count) {
  for(let i=0;i<count;i++)s.step();
  return s;
}
test('Beam section obeys fourth and third power laws. Drag is signed and quadratic.',()=>{
  close(flexuralRigidity(1e9,.2)/flexuralRigidity(1e9,.1),16);
  close(bendingStress(-2,.1)/bendingStress(2,.2),8);
  close(windForce(-2,1),-4*windForce(1,1));
  close(windForce(0,500),0);
  close(windForce(12,2),141.12);
});
test('A seed reproduces geometry independently of the wind.',()=>{
  const a=new TreeSimulation({seed:93}), b=new TreeSimulation({seed:93,wind:3});
  assert.deepEqual(a.nodes.map(n=>n.rest.toArray()),b.nodes.map(n=>n.rest.toArray()));
  assert.notDeepEqual(a.nodes.at(-1).rest.toArray(),new TreeSimulation({seed:44}).nodes.at(-1).rest.toArray());
});
test('Without loads or initial momentum the reference configuration is an equilibrium.',()=>{
  const sim=run(new TreeSimulation(still),20);
  for(const a of sim.nodes){
    close(a.end.distanceTo(a.rest),0);
    close(a.angle.lengthSq(),0);
    close(a.omega.lengthSq(),0);
  }
  close(sim.peakStress,0);
});
test('Root moment equals the sum of independent gravity torques, including leaf mass.',()=>{
  const sim=new TreeSimulation({wind:0});
  const moment=new Vector3(),offset=new Vector3(),gravity=new Vector3();
  let mass=0,J=0;
  for(const n of sim.nodes){
    mass+=n.mass;
    offset.copy(n.end).addScaledVector(n.vector,-.5);
    J+=n.mass*(offset.lengthSq()+n.length**2/12);
    gravity.set(0,-sim.settings.gravity*n.mass,0);
    moment.add(offset.cross(gravity));
  }
  close(sim.mass,mass);
  close(sim.nodes[0].force.y,-sim.mass*9.81);
  close(sim.nodes[0].moment.distanceTo(moment),0,1e-6);
  close(sim.nodes[0].inertia,J);
});
test('Removing foliage reduces both weight and initial wind force.',()=>{
  const a=new TreeSimulation();
  const weight=a.mass,drag=a.nodes[0].force.x;
  a.configure({foliage:0});a.evaluate();
  assert.ok(a.mass<weight);
  assert.ok(a.nodes[0].force.x<drag);
  assert.equal(a.leaves,0);
});
test('A stiffer tree at low wind bends less. Heading reverses horizontal load.',()=>{
  const opts={wind:2,turbulence:0,gravity:0};
  const a=run(new TreeSimulation({...opts,modulus:2}),75);
  const b=run(new TreeSimulation({...opts,modulus:18}),75);
  assert.ok(a.nodes[0].angle.length()>b.nodes[0].angle.length()*2);
  const neg=new TreeSimulation({...opts,heading:180});
  assert.ok(neg.nodes[0].force.x<0);
  close(neg.nodes[0].force.z,0,1e-6);
});
test('A moving pulse bends a still canopy, then damped motion decays.',()=>{
  const a=run(new TreeSimulation(still).gust(13),52);
  const tip=a.branches[0].at(-1);
  const initial=tip.end.distanceTo(tip.rest);
  assert.ok(initial>.01);
  const peak=a.baseStress;
  run(a,230);
  assert.ok(tip.end.distanceTo(tip.rest)<initial*.1);
  assert.ok(a.baseStress<peak*.01);
});
test('A larger damping ratio attenuates free motion.',()=>{
  const damped=new TreeSimulation({...still,damping:.95});
  const free=new TreeSimulation({...still,damping:.025});
  for(const sim of [damped,free]){
    sim.nodes[0].angle.set(0,0,.01);
    sim.pose();
    run(sim,24);
  }
  const energy=s=>s.nodes[0].inertia*s.nodes[0].omega.lengthSq()+s.nodes[0].spring*s.nodes[0].angle.lengthSq();
  assert.ok(energy(damped)<energy(free));
});
test('Growth creates shoots in parent order and conserves each segment length.',()=>{
  const a=new TreeSimulation({age:.1});
  let count=0,mass=0;
  for(const age of [.1,.28,.57,.75,1]){
    a.configure({age});run(a,4);
    assert.ok(a.mass>=mass&&a.segmentCount>=count);
    mass=a.mass;count=a.segmentCount;
    for(const n of a.nodes){
      if(n.parent){
        assert.ok(n.parent.id<n.id);
        assert.ok(n.parent.growth+1e-12>=n.growth);
        close(n.end.distanceTo(n.parent.end),n.length);
        assert.ok(n.r0<=n.parent.r1+1e-9);
      }
      assert.ok(n.r0>=n.r1);
      close(n.frame.length(),1);
    }
  }
  assert.equal(a.segmentCount,a.nodes.length);
});
test('A fixed step gives matching trajectories for 30 Hz and 60 Hz callers.',()=>{
  const a=new TreeSimulation(),b=new TreeSimulation();
  for(let i=0;i<14;i++){a.advance(1/30);b.advance(1/60).advance(1/60);}
  close(a.time,b.time);
  close(a.height,b.height);
  close(a.baseStress,b.baseStress);
});
test('All species remain finite under severe loading and enforce the angular bound.',()=>{
  for(const kind of Object.keys(species)) {
    const s=new TreeSimulation({species:kind,wind:35,modulus:.5,foliage:2,damping:.01,gravity:20});
    run(s.gust(30),70);
    assert.ok(Number.isFinite(s.height+s.baseStress+s.mass+s.rootMoment+s.peakStress));
    for(const n of s.nodes) {
      assert.ok(n.angle.length()<=.2200001);
      assert.ok(Number.isFinite(n.end.length()));
    }
  }
});
test('Parameters are range checked atomically.',()=>{
  const a=new TreeSimulation();
  const wind=a.settings.wind;
  assert.throws(()=>a.configure({wind:4,gravity:Infinity}),TypeError);
  assert.equal(a.settings.wind,wind);
  assert.throws(()=>new TreeSimulation({species:'missing'}),RangeError);
  assert.throws(()=>a.configure({wood:'steel'}),TypeError);
  assert.throws(()=>a.step(0),RangeError);
  assert.throws(()=>a.advance(NaN),TypeError);
  a.configure({wind:-90,age:3});assert.equal(a.settings.wind,0);assert.equal(a.settings.age,1);
});
