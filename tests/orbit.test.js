import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera} from 'three';
import {TreeSimulation} from 'living-forest';
import {orbitRoute,routes,programme,stormOrder,orbitSeconds,stormSeconds,takeSeconds} from '../orbit.js';

test('Drift opens by default and earlier presets still have their own routes',()=>{
  for(const query of ['','species=oak','flight=drift&clouds=0']){
    assert.equal(orbitRoute(new URLSearchParams(query)),routes.drift);
  }
  for(const query of ['flight=glint','flight=glint&clouds']){
    assert.equal(orbitRoute(new URLSearchParams(query)),routes.glint);
  }
  for(const query of ['flight=sunlit&species=birch','flight=sunlit&clouds']){
    assert.equal(orbitRoute(new URLSearchParams(query)),routes.sunlit);
  }
  for(const query of ['flight=breeze','flight=breeze&species=oak','flight=breeze&species=birch']){
    assert.equal(orbitRoute(new URLSearchParams(query)),routes.breeze);
  }
  for(const query of ['flight=gale','flight=gale&species=birch']){
    assert.equal(orbitRoute(new URLSearchParams(query)),routes.gale);
  }
  for(const query of ['flight=orbit','flight=orbit&species=oak','flight=orbit&species=birch']){
    assert.equal(orbitRoute(new URLSearchParams(query)),routes.orbit);
  }
  assert.equal(orbitRoute(new URLSearchParams('flight=storm&species=willow')),routes.storm);
  for(const query of ['flight=canopy','flight=leaves','flight=classic','flight=branches','ground','slope']){
    assert.equal(orbitRoute(new URLSearchParams(query)),null);
  }
  assert.deepEqual([...programme].sort(),[...stormOrder].sort());
  assert.equal(orbitSeconds*programme.length+stormSeconds*stormOrder.length,128);
});

test('Each camera makes an uninterrupted arc within its take while the lens stays fixed',()=>{
  for(const species of programme)for(const aspect of [16/9,9/16]){
    const camera=new PerspectiveCamera(30,aspect,.022,350),tree={species,settings:{age:1}};
    for(const route of Object.values(routes)){
      const steps=route.seconds*60;
      let take=-1,cuts=0,min=Infinity,max=0,first,previous;
      for(let frame=0;frame<steps;frame++){
        const pose=route.rail(camera,frame/60,tree);
        assert.ok(camera.position.y>0&&pose.focus>3&&pose.macro===0);
        min=Math.min(min,pose.focus);
        max=Math.max(max,pose.focus);
        if(pose.take!==take){
          if(frame){cuts++;assert.equal(frame,takeSeconds*60);}
          take=pose.take;
          first={position:camera.position.clone(),lens:camera.fov};
        }else{
          assert.equal(camera.fov,first.lens);
          const step=camera.position.distanceTo(previous.position);
          assert.ok(step>0&&step<(route.loop?.16*Math.max(1,1.54/aspect):.22));
          assert.ok(camera.quaternion.angleTo(previous.quaternion)<(route.loop?.0051:.004));
        }
        previous={position:camera.position.clone(),quaternion:camera.quaternion.clone()};
        if(!route.loop&&(frame+1)%Math.min(steps,takeSeconds*60)===0)assert.ok(camera.position.distanceTo(first.position)>1);
      }
      assert.equal(cuts,route===routes.orbit?1:0);
      if(route===routes.orbit)assert.ok(max>2.55*min);
    }
  }
});

test('Storm fronts follow the mechanical clock at 30 and 60 Hz, then release the wood',()=>{
  const species='maple',route=routes.storm;
  const create=()=>{
    const tree=new TreeSimulation({species,...route.settings(new URLSearchParams(),species)});
    const warm=route.weather(tree,-138/60);
    for(let i=0;i<138;i++)warm.advance(1/60);
    return {tree,weather:route.weather(tree)};
  };
  const a=create(),b=create();
  const armTips=a.tree.branches.filter(chain=>chain[0].order===1).map(chain=>chain.at(-1));
  const initial=armTips.map(n=>n.end.clone());
  const travel=()=>Math.max(...armTips.map((n,k)=>n.end.distanceTo(initial[k])));
  let peak=0,speed=0;
  const pulses=new Set();
  for(let i=0;i<stormSeconds*30;i++){
    a.weather.advance(1/30);
    b.weather.advance(1/60);b.weather.advance(1/60);
    if(a.tree.pulseTime>0)pulses.add(a.tree.pulseTime);
    peak=Math.max(peak,travel());
    speed=Math.max(speed,a.tree.speed);
    assert.equal(a.tree.speed,b.tree.speed);
    for(const n of armTips)assert.ok(n.end.equals(b.tree.nodes[n.id].end));
  }
  assert.equal(pulses.size,2);
  assert.ok(peak>1&&travel()<peak*.08);
  assert.ok(speed>38&&a.tree.speed<4);
});
