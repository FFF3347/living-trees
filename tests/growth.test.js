import test from 'node:test';
import assert from 'node:assert/strict';
import {TreeSimulation} from 'living-forest';
import {growth,growthAge} from '../growth.js';
import {orbitRoute,programme} from '../orbit.js';

test('Growth is a single 15 second portrait and clamps to the studio age interval',()=>{
  assert.equal(orbitRoute(new URLSearchParams('flight=growth')),growth);
  assert.equal(growth.seconds,15);
  assert.deepEqual([-1,0,7.5,15,18].map(growthAge),[.1,.1,.55,1,1]);
});
for(const species of programme)test(species+' grows from a leafy sapling, rewinds and reaches the original adult',()=>{
  const tree=new TreeSimulation({species,...growth.settings(new URLSearchParams(),species)});
  const adult=new TreeSimulation({species});
  assert.ok(tree.leaves>0&&tree.leaves<100&&tree.height<.5);
  const nodes=tree.nodes;
  const snapshot=()=>tree.nodes.map(n=>[n.id,n.growth,n.thickness,n.radius,n.length,n.area,n.mass,n.spring]);
  let prevCount=0,prevWidth=0,prevMass=0,half;
  for(let year=0;year<=100;year++){
    tree.configure({age:growthAge(year*.15)}).step();
    assert.equal(tree.nodes,nodes);
    assert.ok(Number.isFinite(tree.height)&&tree.mass>=prevMass&&tree.leaves>=prevCount);
    assert.ok(tree.nodes[0].thickness>prevWidth);
    prevCount=tree.leaves;prevMass=tree.mass;prevWidth=tree.nodes[0].thickness;
    if(year===50)half=snapshot();
  }
  assert.equal(tree.leaves,adult.leaves);
  for(const n of nodes){
    const reference=adult.nodes[n.id];
    for(const key of ['growth','length','radius','thickness','area','spring','mass'])assert.equal(n[key],reference[key]);
  }
  tree.configure({age:growthAge(7.5)});
  assert.deepEqual(snapshot(),half);
});
