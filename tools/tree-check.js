// Driven by the local, offscreen WebKit runner. Exercise the real page.
const $=id=>document.getElementById(id);
const send=data=>window.report(data);
const shot=canvas=>canvas.toDataURL('image/jpeg',.97).split(',')[1];
export async function check({params,renderer,sim,view,paint,camera,scene,terrain,active}){
  await view.ready;
  const canvas=renderer.domElement,gl=renderer.getContext(),kind=params.get('qa');
  const assert=(condition,label)=>{if(!condition)throw Error(label);};
  const {width,height}=canvas;
  const gpu=await navigator.gpu?.requestAdapter().catch(()=>null);
  const dbg=gl.getExtension('WEBGL_debug_renderer_info');
  const data={width,height,webgpu:!!gpu,renderer:gl.getParameter(dbg?dbg.UNMASKED_RENDERER_WEBGL:gl.RENDERER),
    leaves:view.leafGeometry.instanceCount,spans:sim.nodes.length,seed:sim.seed,species:sim.species};
  const flush=()=>{
    const pixel=new Uint8Array(4);
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
    assert(gl.getError()===0,'WebGL error');
  };
  const sizes={maple:42438,birch:45973,oak:45973,willow:87378};
  const growing=params.get('flight')==='growth';
  assert((growing||data.leaves===sim.leaves)&&data.leaves===sizes[sim.species],'Unexpected topology');
  assert(view.contact.blades.length===data.leaves,'Missing per-leaf contacts');
  await send({log:JSON.stringify(data)});
  if(kind==='verify'&&growing){
    const clock=$('time'),picker=$('flight-species'),hold=$('hold');
    assert(+clock.max===100&&clock.step==='1','Expected years');
    data.stages={};
    for(const name of ['maple','oak','birch','willow']){
      if(active().sim.species!==name){picker.value=name;picker.onchange();}
      const {sim:tree,view:item}=active();
      await item.ready;
      assert(tree.species===name&&tree.sapling,'Wrong growth profile');
      assert(tree.settings.age===.1&&tree.leaves>0,'Missing sapling');
      const g=item.group.children[0].geometry;
      const stages=data.stages[name]=[];
      paint(.05);
      assert(tree.settings.age>.1,'Growth is not running');
      for(const year of [0,25,50,75,100,25,100]){
        clock.value=String(year);clock.oninput();
        const time=tree.time;
        paint(1/60);paint(1/60);
        assert(tree.time>time&&Math.abs(tree.settings.age-(.1+.009*year))<1e-8,'Seek failed');
        assert(item.group.children[0].geometry===g&&active().view===item,'Rebuilt tree during growth');
        assert($('flight-clock').textContent===year+' yr','Wrong displayed year');
        flush();
        stages.push({year,leaves:tree.leaves,spans:tree.segmentCount,height:+tree.height.toFixed(3)});
        if(stages.length===3)await send({jpeg:shot(canvas),log:'Growth · '+name});
      }
      assert(tree.leaves===sizes[name]&&stages[1].leaves===stages[5].leaves,'Missing foliage after rewind');
      hold.click();paint(.05);
      assert(tree.settings.age<.11,'Replay failed');
    }
    $('explore').click();paint(1/60);flush();
    assert($('flight').hidden,'Camera takeover failed');
    data.glError=gl.getError();
    active().view.dispose();
  }else if(kind==='verify'&&params.has('driftAudit')){
    const {drift}=await import('../drift.js');
    const picker=$('flight-species'),clock=$('time'),light=terrain.lighting;
    assert(light.cloudy&&!$('cloud-toggle').hidden,'Clouds must open on Drift');
    assert(+clock.max===27.99&&picker.value==='all','Four portraits missing');
    const slots=new Map(),disposed=new Set(),timer=light.group.children[3].material.uniforms.lfSeconds;
    data.order=[];
    data.wood={};
    let releasedMaps=0;
    for(const [index,kind] of drift.order.entries()){
      const current=active();
      const {sim:tree,view:item}=current;
      await item.ready;
      assert(item.group.parent===scene&&tree.species===kind,'Wrong active tree '+kind);
      assert(tree.leaves===sizes[kind]&&item.leafGeometry.instanceCount===sizes[kind],'Missing leaves');
      const trunk=item.group.children[0],g=trunk.geometry;
      const {limbs,rootBase}=g.userData;
      assert(limbs.axes.reduce((a,b)=>a+b,0)===tree.branches.length-1,'Missing boughs');
      assert(limbs.leaders===limbs.axes[0]+limbs.axes[1]+limbs.axes[2]+1,'Open leaders');
      assert(item.leafGeometry.attributes.woodJoin.count===tree.leaves,'Missing petiole anchors');
      assert(trunk.customDepthMaterial&&trunk.castShadow,'Missing wood shadows');
      const p=g.attributes.position.array;
      for(let j=0;j<3*257;j++)assert(p[j]===p[3*rootBase+j],'Open collar on '+kind);
      const shader={uniforms:{},vertexShader:'',fragmentShader:''};
      trunk.material.onBeforeCompile(shader,renderer);
      const grain=shader.uniforms.grainMap.value;
      assert((kind==='maple')===!grain&&shader.uniforms.barkLoaded.value===1,'Wood grain not ready');
      const maps=[trunk.material.map,trunk.material.normalMap,trunk.material.roughnessMap,item.rootContact];
      if(grain)maps.push(grain);
      for(const map of maps)map.addEventListener('dispose',()=>releasedMaps++);
      data.wood[kind]={...limbs,vertices:g.attributes.position.count,grain:grain?.image.width??0};
      slots.set(kind,current);
      item.leafGeometry.addEventListener('dispose',()=>disposed.add(kind));
      const at=index*7+6.98;
      clock.value=String(at);
      clock.oninput();
      const pos=camera.position.clone(),held=tree.time;
      paint(1/60);paint(1/60);
      flush();
      const expected=camera.clone();
      drift.rail(expected,6.98,tree);
      assert(expected.position.distanceTo(pos)<1e-6&&pos.equals(camera.position)&&tree.time>held,'Held shot changed');
      const sky=timer.value;
      data.order.push(kind);
      await send({jpeg:shot(canvas),log:kind+' at '+at});
      $('hold').click();paint(1/30);
      assert(!item.group.parent&&picker.value==='all','Wrong active group after cut');
      assert(Math.abs(timer.value-sky-1/30)<1e-6,'Sky time jumped at a cut');
      assert(active().sim.species===drift.order[(index+1)%4],'Missed transition');
      await send({jpeg:shot(canvas)});
    }
    assert(active().view===slots.get('maple').view,'Desktop slot was rebuilt');
    const first=active().view;
    clock.value='16';clock.oninput();paint(0);
    assert(active().sim.species==='birch','Seeking across cuts failed');
    const old=active().view;
    await $('cloud-toggle').onclick();
    assert(!light.cloudy&&old===active().view,'Changing sky replaced tree');
    picker.value='oak';picker.onchange();paint(1/60);
    assert(disposed.size===4&&!first.group.parent&&!old.group.parent,'Inactive portraits leaked');
    data.released=Array.from(disposed);
    data.releasedWoodMaps=releasedMaps;
    assert(releasedMaps===19,'Wood maps leaked or disposed twice '+releasedMaps);
    assert(+clock.max===35.99&&active().sim.species==='oak','Did not switch to single orbit');
    picker.value='all';picker.onchange();paint(1/60);
    assert(+clock.max===27.99&&active().sim.species==='maple'&&!light.cloudy,'Lost sky on return');
    $('explore').click();paint(1/60);
    assert($('flight').hidden&&active().view.group.parent===scene,'Camera takeover failed');
    data.glError=gl.getError();
    assert(!data.glError,'WebGL error at end of programme');
    active().view.dispose();
  }else if(kind==='verify'&&(params.has('canopyAudit')||params.has('orbitAudit'))){
    const {orbitRoute}=await import('../orbit.js');
    const route=orbitRoute(params);
    const drift=route?.name==='drift',glint=route?.name==='glint',sunlit=route?.skyToggle;
    const storm=route?.name==='storm',gale=route?.name==='gale',breeze=route?.name==='breeze';
    if(params.has('orbitAudit'))assert(route&&Number($('time').max)===route.seconds-.01,'Wrong take duration');
    const picker=$('flight-species'),light=terrain.lighting;
    assert(!picker.hidden&&picker.options.length===(drift?5:4),'Crown menu');
    assert(light.enabled&&light.settings.lighting===(storm?'storm':'gold'),'Missing canopy light');
    data.trees={};
    for(const species of Object.keys(sizes)){
      if(picker.value!==species){
        const old=active().view;
        picker.value=species;picker.onchange();
        assert(!old.group.parent,'Old crown still attached');
      }
      const {sim:tree,view:item}=active();
      await item.ready;
      assert(tree.species===species&&tree.leaves===sizes[species],'Crown topology');
      const amount=tree.settings.leafBreeze;
      assert(amount===Number(params.get('leafBreeze')??(gale?1.38:storm?1.32:1)),'Leaf breeze missing on species change');
      if(route){
        const other=new URL($('wide-shot').href).searchParams;
        assert(other.get('flight')===(breeze?'sunlit':'breeze')&&other.get('species')===species,'Lost tree across Gale and Orbit');
        if(breeze)assert(tree.settings.trunkFlex===1&&tree.settings.wind>9,'Incorrect breeze');
        if(gale)assert(tree.settings.trunkFlex>=10&&tree.settings.wind>=16,'Missing strong wind');
        if(sunlit){
          assert(!$('cloud-toggle').hidden&&light.cloudy===(params.has('clouds')?params.get('clouds')!=='0':!!route.clouds),'Incorrect initial sky');
          assert(tree.settings.trunkFlex===1&&tree.settings.wind>9,'Incorrect Sunlit wind');
        }else{
          const link=$('weather-shot'),target=new URL(link.href);
          assert(!link.hidden&&target.searchParams.get('species')===species,'Lost species on weather switch');
          assert(target.searchParams.get('flight')===(storm?'orbit':'storm'),'Wrong weather link');
        }
      }
      const angles=item.leafGeometry.attributes.hinge.array;
      const before=angles.slice(),start=tree.time;
      const shots=[];
      const times=glint||drift?[0,4.75,7,18,35.99]:sunlit?[0,2.75,5.5,16.5,32.99]:breeze?[0,2.75,5.5,11,16.5,21.99]:gale?[0,1.15,2.85,4.49]:storm?[0,4.4,7.99]:route?[0,11.98,12,23.99]:[0,15,29.99];
      for(const time of times){
        $('time').value=time;
        $('time').oninput();
        paint(1/60);
        flush();
        const pos=camera.position.clone();
        if(sunlit&&species==='maple'&&time===0){
          const heldTime=tree.time,heldAngles=angles.slice(),initial=light.cloudy;
          function readSky(){
            const size=192,colors=new Uint8Array(size*size*4);
            renderer.render(scene,camera);
            gl.readPixels(0,height-size,size,size,gl.RGBA,gl.UNSIGNED_BYTE,colors);
            assert(gl.getError()===0,'Sky render failed');
            return colors;
          }
          const first=readSky();
          await $('cloud-toggle').onclick();
          const second=readSky();
          assert(light.cloudy!==initial,'Sky did not change');
          await $('cloud-toggle').onclick();
          const third=readSky();
          assert(light.cloudy===initial&&first.every((a,i)=>a===third[i]),'Sky did not restore');
          assert(pos.equals(camera.position)&&heldTime===tree.time&&heldAngles.every((a,i)=>a===angles[i]),'Sky edit moved the tree or lens');
          data.changedSkyBytes=first.reduce((n,v,i)=>n+Number(v!==second[i]),0);
          assert(data.changedSkyBytes>1024,'No visible cloud in the sky sample');
        }
        if((glint||drift)&&species==='maple'&&time===7){
          assert(tree.settings.windRipple===route.settings(params,species).windRipple,'Missing ripple');
          const pollen=light.group.children.find(n=>n.isPoints);
          assert(pollen?.geometry.attributes.position.count===route.air.pollen,'Missing pollen');
          const read=()=>{
            const bytes=new Uint8Array(width*height*4);
            renderer.render(scene,camera);
            gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
            assert(gl.getError()===0,'Air render failed');
            return bytes;
          };
          const changes=(a,b)=>a.reduce((n,v,i)=>n+Number(Math.abs(v-b[i])>2),0);
          const first=read();
          pollen.visible=false;
          data.pollenBytes=changes(first,read());
          assert(data.pollenBytes>0,'No lit pollen');
          // Leave both casters in the shadow pass, hide their colour and
          // depth in the beauty pass. Only the light in the air can move.
          const materials=item.group.children.map(obj=>obj.material);
          const flags=materials.map(m=>[m.colorWrite,m.depthWrite]);
          for(const m of materials)m.colorWrite=m.depthWrite=false;
          const air=read(),held=tree.time;
          assert(changes(air,read())===0,'Stationary atmosphere flickers');
          for(let j=0;j<12;j++)paint(1/60);
          light.setTime(held);
          data.shaftBytes=changes(air,read());
          assert(data.shaftBytes>1024,'No change in cast light with moving crown');
          materials.forEach((m,i)=>{[m.colorWrite,m.depthWrite]=flags[i];});
          light.setTime(tree.time);
          pollen.visible=true;
        }
        if(route){
          const expected=camera.clone();
          const pose=route.rail(expected,time,tree);
          assert(expected.position.distanceTo(pos)<1e-6&&expected.fov===camera.fov,'Incorrect camera take');
          assert(pose.focus>3,'Close pass lost clearance');
        }else{
          assert(Math.hypot(pos.x,pos.z)>17,'Camera too close');
          assert(camera.fov===30,'Unexpected lens');
        }
        for(let j=0;j<4;j++)paint(1/60);
        assert(pos.equals(camera.position),'Held view followed the wind');
        shots.push(pos.toArray());
        await send({jpeg:shot(canvas),log:species+' '+time});
      }
      assert(tree.time>start,'Frozen physics');
      $('hold').click();paint(1/60);
      assert(Number($('time').value)<.1,'Incorrect restart');
      let moved=0;
      for(let i=0;i<tree.leaves;i++)if(Math.abs(angles[i*2]-before[i*2])>.01)moved++;
      assert(angles.every(Number.isFinite)&&moved>tree.leaves*.3,'Stationary or invalid crown');
      data.trees[species]={shots,leaves:tree.leaves,leafBreeze:amount,moved};
    }
    $('ground').click();
    paint(1/60);flush();
    assert(camera.position.y<.8,'Missing ground view');
    $('ground').click();paint(1/60);flush();
    assert(camera.position.length()>(route?3:17),'Failed to rejoin the canopy flight');
    data.ground=true;
    data.glError=gl.getError();
    active().view.dispose();
  }else if(kind==='verify'&&params.has('folioAudit')){
    const {lightingPresets}=await import('../forest/index.js');
    const {specimen}=await import('../leaf-flight.js');
    const picker=$('flight-species');
    assert(!picker.hidden&&picker.options.length===4,'Missing species menu');
    data.trees={};
    for(const [name,leaves] of Object.entries(sizes)){
      if(picker.value!==name){
        const old=active().view;
        picker.value=name;picker.onchange();
        assert(!old.group.parent,'Leaked tree');
      }
      const {sim:tree,view:item}=active();
      await item.ready;
      assert(tree.species===name&&tree.leaves===leaves&&item.leafGeometry.instanceCount===leaves,'Wrong crown '+name);
      const focus=specimen(tree,item);
      assert(focus&&focus.segment===tree.nodes[focus.segment.id],'Missing specimen');
      const scrub=t=>{$('time').value=t;$('time').oninput();paint(0);flush();};
      const start=focus.segment.end.clone();
      for(let k=0;k<30;k++)paint(1/60);
      const travel=start.distanceTo(focus.segment.end);
      assert(travel>0&&item.crown.stats.focus===focus.index,'Frozen or incorrect focus');
      const variants=new Set();
      for(const key of Object.keys(lightingPresets)){
        document.querySelector('[data-light="'+key+'"]').click();
        scrub(1);
        assert(terrain.lighting.settings.lighting===key&&terrain.lighting.enabled,'Light '+key);
        variants.add(shot(canvas));
      }
      assert(variants.size===7,'Duplicate rendered light');
      document.querySelector('[data-light="gold"]').click();
      const steps=new Set();
      for(const t of [0,4.1,7.2,10.5,25]){
        scrub(t);
        const jpeg=shot(canvas);
        steps.add(jpeg);
        await send({jpeg,log:name+' '+t});
      }
      assert(steps.size===5,'Missing presentation stage');
      const result=data.trees[name]={leaves,focus:focus.index,travel,lights:variants.size,stages:steps.size};
      if(name==='willow'){
        assert(!$('ground').hidden,'No willow inspection');
        $('ground').click();scrub(0);
        result.groundHeight=camera.position.y-(tree.surface?.heightAt(camera.position.x,camera.position.z)??0);
        assert(result.groundHeight>0&&result.groundHeight<.6&&tree.contacts.floor>0,'Shoots out of reach');
        await send({jpeg:shot(canvas),log:'Ground'});
        $('ground').click();scrub(0);
        assert(camera.position.y>1,'Did not return to willow leaf');
      }
    }
    const current=active().view;
    current.dispose();current.dispose();
    assert(!current.group.parent&&current.crown.stats.count===0,'Leaked solver');
    data.cleanup=true;
  }else if(kind==='verify'&&params.has('lightAudit')){
    const rig=terrain.lighting;
    const {lightingPresets}=await import('../forest/index.js');
    const [sun,aim,fill,dome]=rig.group.children;
    const time=sim.time,leaf=view.contact,canvas=renderer.domElement;
    const key=code=>window.dispatchEvent(new KeyboardEvent('keydown',{code}));
    const held=$('hold').getAttribute('aria-label');
    const select=id=>document.querySelector('[data-light="'+id+'"]').click();
    const present=()=>{
      paint(0);flush();
      assert(sim.time===time&&view.contact===leaf,'Regenerated the simulation');
      assert(!$('flight').hidden&&$('hold').getAttribute('aria-label')===held,'Changed playback state');
    };
    present();
    const eye=camera.position.clone(),q=camera.quaternion.clone();
    key('KeyI');
    assert(!$('light-body').hidden,'Light panel');
    const cards=[...document.querySelectorAll('[data-light] .orb')];
    assert(cards.length===8,'Light preview count');
    for(const card of cards){
      const preview=new Image();
      preview.src=getComputedStyle(card).backgroundImage.match(/url\(["']?([^"')]+)/)[1];
      await preview.decode();
      assert(preview.naturalWidth===256,'Missing light preview');
    }
    data.previews=cards.length;
    const rect=$('light-body').getBoundingClientRect();
    assert(rect.left>=0&&rect.right<=innerWidth+1&&rect.bottom<=innerHeight,'Panel bounds');
    data.presets={};
    const rendered=new Set();
    for(const [id,p] of Object.entries(lightingPresets)){
      select(id);present();
      const s=rig.settings;
      assert(rig.enabled&&s.bearing===p.bearing&&s.elevation===p.elevation&&s.lighting===id,'Wrong source');
      assert(sun.color.toArray().every((v,i)=>v===p.direct[i])&&fill.color.toArray().every((v,i)=>v===p.sky[i]),'Spectrum');
      assert(camera.position.distanceTo(eye)<1e-8&&camera.quaternion.angleTo(q)<1e-6,'Camera moved');
      const jpeg=shot(canvas);
      rendered.add(jpeg);
      data.presets[id]={bytes:jpeg.length,azimuth:s.bearing,elevation:s.elevation};
      await send({jpeg,log:id});
    }
    assert(rendered.size===7,'Repeated light');
    const tune=(key,value)=>{
      const input=$('sun-'+key);
      input.value=value;
      input.dispatchEvent(new Event('input'));
      assert(Math.abs(rig.settings[key]-value)<1e-5,'Control '+key);
    };
    select('dawn');
    for(const [id,value] of Object.entries({bearing:44,elevation:36,exposure:-.36,haze:.85,scattering:1.62,rays:2.74}))tune(id,value);
    present();
    $('light-reset').click();
    assert(rig.settings.lighting==='gold'&&rig.settings.rays===1&&rig.settings.exposure===0,'Reset failed');
    const x=innerWidth*.5,y=innerHeight*.35;
    for(const type of ['pointerdown','pointermove','pointerup'])canvas.dispatchEvent(new PointerEvent(type,{
      pointerId:37,isPrimary:true,button:2,clientX:x,clientY:y,bubbles:true}));
    present();
    const ray=sun.position.clone().sub(aim.position).normalize();
    const target=ray.clone().set(0,.3,.4).unproject(camera).sub(camera.position).normalize();
    data.sunAngle=ray.angleTo(target);
    assert(data.sunAngle<.0001,'Wrong sun position');
    select('studio');present();
    await send({jpeg:shot(canvas),log:'studio'});
    assert(!rig.enabled&&$('light-tune').hidden,'Studio');
    select('dawn');present();
    function pixels(){
      const sample=new Uint8Array(4*width*height);
      gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,sample);
      return sample;
    }
    const withShafts=pixels();
    tune('rays',0);present();
    const clear=pixels();
    let changed=0;
    for(let i=0;i<clear.length;i+=4)if(Math.abs(clear[i]-withShafts[i])>3)changed++;
    data.shaftPixels=changed;
    assert(changed>width*height*.01,'Inactive light shafts');
    key('Escape');
    assert($('light-body').hidden&&!$('flight').hidden,'Close panel');
    key('KeyH');
    assert(getComputedStyle($('light-tools')).display==='none','HUD remains');
    key('KeyH');
    let release=0;
    for(const item of [sun.shadow.map,dome.geometry,dome.material])item.addEventListener('dispose',()=>release++);
    view.dispose();terrain.dispose();terrain.dispose();
    assert(release===3&&!rig.group.parent,'Light resources');
    data.released=release;
    data.glError=gl.getError();
  }else if(kind==='verify'&&params.has('solid')){
    const {trunkSolid}=await import('./trunk-solid.js');
    const mesh=trunkSolid(sim,view);
    data.bytes=mesh.length;
    data.triangles=(mesh.length-84)/50;
    for(let i=0;i<mesh.length;i+=24576){
      await send({binary:btoa(String.fromCharCode(...mesh.subarray(i,i+24576)))});
    }
    view.dispose();
  }else if(kind==='verify'&&params.has('allBlades')){
    const {surfaceAudit}=await import('../lib/surface-audit.js');
    data.samples=[];
    for(let frame=0;frame<=360;frame++){
      if(frame)paint(1/60);
      if(frame%180===0){
        const {count,candidates,hits,touched}=surfaceAudit(sim,view.leafGeometry,{laminaOnly:true});
        assert(count===sim.leaves,'Incomplete audit');
        data.samples.push({frame,count,candidates,hits,touched,refined:view.crown.stats.count});
      }
      if(frame%12===0)await send({});
    }
    view.dispose();
  }else if(kind==='verify'&&params.has('crownAudit')){
    const {surfaceAudit}=await import('../lib/surface-audit.js');
    const {windSequence,branchStudy}=await import('../forest/index.js');
    const reference=branchStudy(sim,572),ref=reference.geometry.attributes;
    const sequence=windSequence(sim),g=view.leafGeometry,attrs=g.attributes;
    const motion=view.crown;
    const ids=[13805,13808],dance=[14200,14205];
    assert(motion&&motion.stats.focus===ids[1]&&attrs.curvature.count===42438,'Full canopy setup');
    const last=ids.map(i=>attrs.hinge.getX(i)),delta=[0,0],diff=[[],[]];
    const local=ids.map(id=>ref.sourceId.array.indexOf(id));
    let hits=0,contact=0,peak=0,maxDifference=0;
    for(let frame=0;frame<600;frame++){
      sequence.advance(1/60);view.update(false,{focusLeaf:ids[1]});reference.update();
      assert(motion.stats.weight===1,'Pin faded');
      if(motion.hasContact(...ids))contact++;
      hits+=surfaceAudit(sim,g,{ids,laminaOnly:true}).hits;
      for(const [k,i] of ids.entries()){
        const angle=attrs.hinge.getX(i),d=angle-last[k];
        for(const key of ['hinge','curvature','windTwist']){
          maxDifference=Math.max(maxDifference,Math.abs(attrs[key].getX(i)-ref[key].getX(local[k])));
        }
        if(frame)diff[k].push(Math.abs(d-delta[k])*180/Math.PI);
        last[k]=angle;delta[k]=d;
      }
      peak=Math.max(peak,motion.stats.count);
      if(frame%20===0)await send({});
    }
    reference.dispose();
    const p95=diff.map(a=>a.sort((a,b)=>a-b)[Math.ceil(.95*a.length)-1]);
    const first=attrs.curvature.array.slice();
    let jump=0,weight=motion.stats.weight,secondHits=0,secondContact=0;
    for(let frame=0;frame<180;frame++){
      sequence.advance(1/60);view.update(false,{focusLeaf:dance[0]});
      jump=Math.max(jump,Math.abs(motion.stats.weight-weight));
      weight=motion.stats.weight;
      if(frame>=30){
        if(motion.hasContact(...dance))secondContact++;
        secondHits+=surfaceAudit(sim,g,{ids:dance,laminaOnly:true}).hits;
      }
      if(frame%20===0)await send({});
    }
    const moved=attrs.curvature.array.reduce((s,v,i)=>s+Number(Math.abs(v-first[i])>1e-6),0);
    assert(motion.stats.focus===dance[0]&&weight===1,'Second neighbourhood');
    const whole=attrs.curvature.array.every(Number.isFinite)&&attrs.windTwist.array.every(Number.isFinite)&&attrs.hinge.array.every(Number.isFinite);
    for(let frame=0;frame<25;frame++){
      sequence.advance(1/60);view.update(false,{focusLeaf:null});
    }
    data.test={ids,frames:600,hits,contact,p95,maxDifference,peak,dance,secondPoses:150,secondHits,secondContact,
      moved,whole,jump,wide:motion.stats.count,changes:motion.stats.changes};
    await send({log:JSON.stringify(data)});
    assert(maxDifference<1e-5,'Pinned pair diverged from the branch study');
    assert(whole&&moved>42000&&peak<=72&&p95[0]<.15&&hits===0&&contact>0,'Motion regression');
    assert(jump<.17&&motion.stats.count===0&&secondContact>0&&secondHits===0,'Handoff regression');
    view.dispose();
    assert(!view.group.parent&&motion.stats.count===0,'Crown disposal');
  }else if(kind==='legacy'){
    assert(!$('flight'),'Unexpected flight in the original studio');
    paint(.03);
    for(const mode of ['wire','stress','natural','macro','macro','pair','pair','gust']){
      $(mode).click();
      paint(1/30);
      flush();
    }
    data.modes=true;
    data.speciesViews=[];
    for(const name of ['maple','birch','oak','willow']){
      if(name!==sim.species){
        $('species').value=name;
        $('species').onchange();
      }
      paint(1/30);
      flush();
      const {sim:tree,view:item}=active();
      const leafMap=item.group.children[1].material.map;
      assert(tree.species===name && leafMap.image.width===(name==='maple'?4096:2048),'Blade atlas '+name);
      assert(item.leafGeometry.instanceCount===tree.leaves,'Leaf count '+name);
      data.speciesViews.push({name,leaves:tree.leaves});
      await send({jpeg:shot(canvas)});
    }
    active().view.dispose();
  }else if(kind==='gpu'){
    const {experiment}=await import('./orientation-probe.js');
    data.orientation=await experiment(gpu,sim,view.contact);
  }else if(kind==='stills'){
    paint(0);
    for(const step of (params.get('shots')||'0,1,2,4,6,9,12,16,21,23,detail,wire,pair').split(',')){
      if(Number.isFinite(+step)){
        $('time').value=step;
        $('time').oninput();
      }else{
        if(!$('flight').hidden && step!=='detail')$('explore').click();
        $(step).click();
      }
      paint(1/30);
      flush();
      await send({jpeg:shot(canvas),log:step});
    }
  }else if(kind==='verify'){
    const [wood,crown]=view.group.children;
    const image=crown.material.map.image;
    const ids=view.leafGeometry.getAttribute('folio').array;
    const focus=ids[view.focus.index];
    const pixel=(x,y)=>4*((x*8+1024*(focus%4))+image.width*(y*8+1024*Math.floor(focus/4)))+3;
    data.surfaces={atlas:image.width,variants:new Set(ids).size,focus,
      holeAlpha:image.data[pixel(80,45)],bladeAlpha:image.data[pixel(75,45)],
      castCutouts:crown.customDepthMaterial.map===crown.material.map,
      bark:[wood.material.map.image.width,wood.material.map.image.height],
      independentHeight:!!wood.geometry.userData.rootOffsets,
      relief:wood.geometry.userData.rootOffsets?.some(x=>Math.abs(x)>.002),
      normalMap:wood.material.normalMap.image.width,
      roughness:wood.material.roughnessMap.image.width,
      vertices:wood.geometry.attributes.position.count,
      triangles:wood.geometry.index.count/3};
    const s=data.surfaces;
    data.limbs=wood.geometry.userData.limbs;
    assert(data.limbs.axes.join(',')==='12,84,420,1260'&&data.limbs.leaders===517,'Branch coverage');
    assert(gl.getParameter(gl.MAX_VERTEX_ATTRIBS)>=16,'Instanced leaf attributes');
    assert(s.atlas===4096&&s.variants===16&&s.focus===5&&s.holeAlpha===0&&s.bladeAlpha===255,'Leaf coverage');
    assert(s.bark[0]===4096&&s.bark[1]===4096&&s.relief&&s.normalMap===2048&&s.roughness===2048,'Carved bark');
    assert(s.independentHeight&&s.castCutouts,'Material maps');
    // Every shot must render only the host scene, straight to the canvas.
    const render=renderer.render.bind(renderer);
    let calls=0;
    renderer.render=(world,eye)=>{
      assert(world===scene&&eye===camera&&renderer.getRenderTarget()===null,'Intermediate lens pass');
      calls++;
      return render(world,eye);
    };
    const sharpFrame=dt=>{
      calls=0;
      paint(dt);
      assert(calls===1,'Unexpected extra rendering pass');
      assert(canvas.width===gl.drawingBufferWidth&&canvas.height===gl.drawingBufferHeight,'Reduced drawing buffer');
      assert(getComputedStyle(canvas).filter==='none','Canvas filter');
    };
    sharpFrame(0);
    data.directFlight=true;
    for(const state of [true,false]){
      $('material').click();
      sharpFrame(0);
      assert($('material').getAttribute('aria-pressed')===String(state),'Clay toggle');
    }
    data.clay=true;
    for(const bare of [true,false]){
      const before=sim.time;
      window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyB'}));
      sharpFrame(0);
      assert(crown.visible!==bare&&sim.time===before&&sim.leaves===42438,'Bare display');
    }
    data.bare=true;
    data.dpr=devicePixelRatio;
    data.display=[innerWidth,innerHeight];
    const slowTime=sim.time;
    for(const toggle of [true,false]){
      window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyS'}));
      if(toggle)for(let k=0;k<8;k++)paint(1/60);
    }
    data.slowSteps=Math.round((sim.time-slowTime)*60);
    assert(data.slowSteps===2,'Quarter speed');
    const before=sim.time;
    // Permit the contact worker to complete a packet between input events.
    for(let i=0;i<120&&!Number.isFinite(view.contact.solvedAt);i++){
      paint(1/60);
      await new Promise(resolve=>setTimeout(resolve,12));
    }
    assert(Number.isFinite(view.contact.solvedAt),'No leaf worker response');
    $('hold').click();
    const pos=camera.position.clone(),clock=$('time').value;
    for(let i=0;i<12;i++)paint(1/30);
    const tracking=!$('flight-species').hidden&&!$('detail').hidden&&$('ground').getAttribute('aria-pressed')!=='true';
    assert(sim.time>before&&$('time').value===clock,'Pause did not hold shot time');
    if(!tracking)assert(camera.position.distanceTo(pos)<1e-5,'Camera moved while held');
    else assert(camera.position.distanceTo(pos)>1e-6,'Lost the moving specimen on hold');
    $('detail').click();
    sharpFrame(.03);
    data.directMacro=true;
    assert($('macro').getAttribute('aria-pressed')==='true','Macro');
    $('macro').click();
    $('pair').click();paint(.03);
    assert($('pair').getAttribute('aria-pressed')==='true','Pair');
    $('pair').click();
    $('wire').click();paint(.03);
    assert(view.group.children[0].material.wireframe,'Wire');
    $('natural').click();
    $('tour').click();
    canvas.dispatchEvent(new WheelEvent('wheel',{deltaY:1}));
    assert($('flight').hidden,'Takeover');
    canvas.dispatchEvent(new PointerEvent('pointerdown',{pointerId:1,isPrimary:true}));
    canvas.dispatchEvent(new PointerEvent('pointerup',{pointerId:1,isPrimary:true}));
    assert(sim.pulseTime===sim.time&&sim.pulseSpeed===14,'Click gust');
    for(const age of [45,100]){
      $('age').value=age;
      $('age').oninput();
      paint(1/30);
      assert(sim.settings.age===.1+.9*age/100,'Growth control');
    }
    flush();
    data.worker=Number.isFinite(view.contact.solvedAt);
    data.recovered=sim.leaves;
    data.focus=view.focus.index;
    data.pairs=view.contact.pairs;
    data.controls=true;
    $('pause').click();
    function scrub(year){
      $('age').value=year;
      $('age').oninput();
      $('age').onchange();
      paint(0);
      flush();
      const {sim:tree,view:current}=active();
      return {
        leaves:tree.leaves,
        angle:current.contact.flex.slice(),
        twist:current.contact.twist.slice(),
        ends:Float64Array.from(tree.nodes.flatMap(n=>n.end.toArray()))
      };
    }
    const old=scrub(100),young=scrub(42),back=scrub(100);
    assert(old.leaves>young.leaves&&back.leaves===old.leaves,'Year count');
    for(const name of ['angle','twist','ends']){
      assert(old[name].every((v,i)=>v===back[name][i]),'Rewind drift in '+name);
    }
    data.years=[old.leaves,young.leaves,back.leaves];
    data.rewind=true;
    const last=active().view;
    await last.ready;
    sharpFrame(0);
    const material=last.group.children[0].material;
    const maps=[material.map,material.normalMap,material.roughnessMap,last.rootContact];
    let freed=0;
    for(const map of maps)map.addEventListener('dispose',()=>freed++);
    last.dispose();
    last.dispose();
    assert(freed===4,'Bark texture cleanup');
    data.barkMapsFreed=freed;
    renderer.render(scene,camera);
    data.removed=!view.group.parent&&!active().view.group.parent;
    data.glError=gl.getError();
  }else if(kind==='bench'){
    data.flight=params.get('flight');
    data.visibleTrees=1;
    data.lighting=terrain.lighting?.enabled?terrain.lighting.settings:'studio';
    const ms=[],frames=Number(params.get('frames')||1800);
    const times={simulation:[],leafUpdate:[],render:[]};
    let simulationEnd,leavesEnd,refined=0,peakLeaves=0,peakContacts=0;
    const close=[],wide=[],outliers=[];
    const queued=params.has('queued'),fences=[];
    async function retire(){
      const sync=fences.shift();
      let code;
      while((code=gl.clientWaitSync(sync,0,0))===gl.TIMEOUT_EXPIRED)await send({});
      gl.deleteSync(sync);
      assert(code!==gl.WAIT_FAILED,'GPU fence failed');
    }
    let begin;
    const seen=new WeakSet(),chapters=new Map();
    function instrument(tree,item){
      if(seen.has(item))return;
      seen.add(item);
      const advance=tree.advance.bind(tree),update=item.update.bind(item);
      tree.advance=(...args)=>{advance(...args);simulationEnd=performance.now();};
      item.update=(...args)=>{update(...args);leavesEnd=performance.now();};
    }
    for(let i=-30;i<frames;i++){
      if(i===0){
        $('time').value=0;
        $('time').oninput();
        $('hold').click();
      }
      const current=active();
      instrument(current.sim,current.view);
      const t=performance.now();
      if(i===0)begin=t;
      paint(1/60);
      if(queued&&i>=0){
        fences.push(gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0));
        gl.flush();
        if(fences.length>1)await retire();
      }else flush();
      if(i>=0){
        const stop=performance.now();
        ms.push(stop-t);
        const rendered=active(),kind=rendered.sim.species;
        if(!chapters.has(kind))chapters.set(kind,{leaves:rendered.sim.leaves,times:[]});
        chapters.get(kind).times.push(stop-t);
        const live=rendered.view.crown?.stats;
        if(stop-t>50)outliers.push({frame:i,ms:stop-t,simulation:simulationEnd-t,leaves:leavesEnd-simulationEnd,
          draw:stop-leavesEnd,focus:live?.focus,weight:live?.weight});
        if(live?.count){
          refined++;
          peakLeaves=Math.max(peakLeaves,live.count);peakContacts=Math.max(peakContacts,live.contacts);
          close.push(stop-t);
        }else wide.push(stop-t);
        times.simulation.push(simulationEnd-t);
        times.leafUpdate.push(leavesEnd-simulationEnd);
        times.render.push(stop-leavesEnd);
      }
      if(i%300===0)await send({log:'Measured '+i+' frames'});
      else if(i%4===0)await send({});
    }
    while(fences.length)await retire();
    data.elapsedMs=performance.now()-begin;
    data.queued=queued;data.outliers=outliers;
    assert(gl.getError()===0,'GL error at end of replay');
    for(const [key,a] of Object.entries(times)){
      a.sort((x,y)=>x-y);
      data[key]={median:a[Math.ceil(.5*frames)-1],p95:a[Math.ceil(.95*frames)-1]};
    }
    const sorted=ms.slice().sort((a,b)=>a-b);
    const quantile=p=>sorted[Math.ceil(ms.length*p)-1];
    const split=a=>{
      if(!a.length)return null;
      a.sort((a,b)=>a-b);
      return {frames:a.length,median:a[Math.ceil(a.length*.5)-1],p95:a[Math.ceil(a.length*.95)-1]};
    };
    if(chapters.size>1){
      data.chapters=Object.fromEntries(Array.from(chapters,([kind,{leaves,times}])=>[kind,{leaves,...split(times)}]));
    }
    data.crown=view.crown?{refined,peakLeaves,peakContacts,changes:view.crown.stats.changes,close:split(close),wide:split(wide)}:null;
    Object.assign(data,{frames,within60:ms.filter(t=>t<=1000/60).length,median:quantile(.5),p95:quantile(.95),worker:Number.isFinite(view.contact.solvedAt),
      clock:sim.time,ms});
  }
  await send({log:JSON.stringify(data),done:true});
}
