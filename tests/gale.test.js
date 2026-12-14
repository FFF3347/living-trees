import test from 'node:test';
import assert from 'node:assert/strict';
import {TreeSimulation} from 'living-forest';
import {gale,galeOrder,galeWeather} from '../gale.js';

test('Trunk flexibility preserves the root joint, daughter wood and rest geometry',()=>{
  const tree=new TreeSimulation();
  const original=tree.nodes.map(n=>n.spring);
  assert.equal(tree.settings.trunkFlex,1);
  tree.configure({trunkFlex:8});
  assert.equal(tree.branches[0][8].spring,original[8]/8);
  assert.ok(tree.nodes[1].spring>original[1]/8&&tree.nodes[1].spring<original[1]);
  for(const n of tree.nodes){
    if(n.order||!n.parent)assert.equal(n.spring,original[n.id]);
    assert.equal(n.length,n.fullLength);
  }
  assert.throws(()=>tree.configure({trunkFlex:NaN}),/finite/);
  assert.equal(tree.settings.trunkFlex,8);
  assert.equal(tree.configure({trunkFlex:100}).settings.trunkFlex,20);
  assert.equal(tree.configure({trunkFlex:-1}).settings.trunkFlex,.25);
  tree.configure({trunkFlex:1});
  for(const n of tree.nodes)assert.equal(n.spring,original[n.id]);
});

test('All four wind scores turn through a strong background and close without a jump',()=>{
  assert.equal(gale.seconds*galeOrder.length,18);
  for(const species of galeOrder){
    let last=galeWeather(species,0),min=last.heading,max=last.heading;
    for(let i=1;i<=gale.seconds*60;i++){
      const now=galeWeather(species,i/60);
      assert.ok(now.wind>=16&&now.wind<=35);
      min=Math.min(min,now.heading);max=Math.max(max,now.heading);
      assert.ok(Math.abs(now.heading-last.heading)<8&&Math.abs(now.wind-last.wind)<1);
      last=now;
    }
    const start=galeWeather(species,0);
    for(const k in start)assert.ok(Math.abs(start[k]-last[k])<1e-10);
    assert.ok(max-min>160);
  }
});

test('The large sweep follows fixed mechanical ticks at different render rates',()=>{
  function run(hz){
    const tree=new TreeSimulation({species:'birch',...gale.settings(new URLSearchParams(),'birch')});
    const settle=gale.weather(tree,-138/60);
    for(let i=0;i<138;i++)settle.advance(1/60);
    const wind=gale.weather(tree),leader=tree.branches[0].at(-1),samples=[];
    for(let i=1;i<=gale.seconds*hz;i++){
      wind.advance(1/hz);
      if(i%(hz/30)===0)samples.push(leader.end.z);
      assert.ok(tree.speed>12&&tree.speed<80);
      for(const n of tree.branches[0]){
        assert.ok(Math.abs(n.vector.length()-n.length)<1e-10);
        assert.ok(n.end.y>0);
      }
    }
    return samples;
  }
  const samples=run(60);
  assert.deepEqual(run(30),samples);
  assert.ok(Math.max(...samples)-Math.min(...samples)>9);
});
