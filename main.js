import * as T from 'three';
import {OrbitControls} from './lib/OrbitControls.js';
import {cloudCells,TreeSimulation,plantTree,species,windSequence,treeView,snapshot,createAuditWorker} from './forest/index.js';
import {rail,windRail,lead,duration as flightDuration} from './tree-flight.js';
import {growth,growthAge} from './growth.js';
import {orbitRoute} from './orbit.js';
import {canopyRail,canopyShot,crosswind,canopySettings} from './crosswind.js';
import {leafRail,groundRail,specimen} from './leaf-flight.js';
import {studio} from './studio.js';
import {lightStage} from './light-stage.js';
import {reliefStage,reliefRail,branchRail} from './relief-stage.js';
import {displayDensity} from './lens.js';
import {testMass} from './apparatus.js';

const $=id=>document.getElementById(id), params=new URLSearchParams(location.search);
if(!params.has('flight')&&document.body.dataset.flight&&!params.has('view'))
  params.set('flight',document.body.dataset.flight);
function main(clouds){
  const filming=params.get('film')==='1';
  const renderer=new T.WebGLRenderer({canvas:$('scene'),antialias:true,alpha:false,preserveDrawingBuffer:filming,powerPreference:'high-performance'});
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(39,1,.022,350);
  const controls=new OrbitControls(camera,renderer.domElement);
  controls.enableDamping=true;
  controls.dampingFactor=.12;
  controls.maxPolarAngle=Math.PI*.54;
  controls.minDistance=.65;
  controls.maxDistance=26;
  controls.autoRotateSpeed=.6;
  const branches=params.get('flight')==='branches'&&!!$('flight');
  const relief=branches||params.get('flight')==='relief'&&!!$('flight');
  const stage=relief?reliefStage:studio,small=!filming&&innerWidth<680;
  const terrain=$('flight')&&!filming
    ?lightStage({clouds,scene,stage,small,branches,params,camera,canvas:renderer.domElement})
    :stage(scene,small,branches);
  const rig=testMass();
  scene.add(rig.group);
  if(window.report && params.has('tree') && ['film','sample'].includes(params.get('qa'))){
    rig.group.visible=false;
    import('./tools/render-tree.js').then(({capture})=>capture({renderer,camera,scene,terrain,params}));
    return;
  }
  if(filming){
    const module=params.has('study')?'./study-film.js':params.has('contactsfilm')?'./contact-film.js':
      params.has('variations')?'./variations.js':'./film.js';
    import(module).then(({film})=>film({scene,camera,renderer,terrain,rig,params}));
    return;
  }
  let touring=false,holding=false,flightTime=0;
  const lessMotion=matchMedia('(prefers-reduced-motion: reduce)');
  const hasFlight=!!$('flight');
  let clay=hasFlight&&params.has('clay');
  let bare=hasFlight&&params.has('bare');
  let slow=hasFlight&&params.has('slow');
  const useTour=hasFlight && (params.has('flight') || (!lessMotion.matches &&
    !['view','demo','mode','audit'].some(k=>params.has(k))));
  const classic=params.get('flight')==='classic';
  const orbit=hasFlight&&orbitRoute(params);
  const growing=orbit===growth;
  const programme=orbit?.order;
  const singleDuration=orbit?orbit.seconds:flightDuration;
  let sequence=!!programme&&useTour&&!params.has('species')&&!params.has('ground');
  let duration=sequence?programme.length*orbit.clip:singleDuration;
  const waiting=new Map();
  let airTime=138/60;
  const wide=orbit||hasFlight&&canopyShot(params);
  const leaves=hasFlight&&!wide&&(params.get('flight')==='leaves'||!params.has('flight'));
  const crownTour=wide||leaves;
  const startWeather=kind=>orbit?orbit.settings(params,kind):wide?canopySettings(params):{wind:10,heading:-24};
  const weather=orbit?orbit.weather:wide?crosswind:windSequence;
  const treeCamera=orbit?orbit.rail:wide?canopyRail:leafRail;
  const startTime=classic?lead:0;
  let flightCamera=crownTour?(params.has('ground')?groundRail:treeCamera):
    branches?branchRail:relief?reliefRail:classic?rail:windRail;
  let breeze=null;
  let heldPose=null;
  let auditWorker=null;
  let sim,view,stress=params.get('mode')==='stress',running=true;
  let inspection=null,pair=null,original=params.get('pair')==='original';
  let wire=params.get('mode')==='wire', outline=params.has('outline'), contacts=params.has('contacts');
  const narrow=()=>innerWidth<=785;
  const panelVisible=()=>narrow()?$('panel').classList.contains('visible'):!document.body.classList.contains('compact');
  function togglePanel(force) {
    const visible=force??!panelVisible();
    document.body.classList.toggle('compact',!narrow()&&!visible);
    $('panel').classList.toggle('visible',narrow()&&visible);
    $('menu').setAttribute('aria-expanded',visible);
    $('menu').textContent=visible?'−':'Controls';
    resize();
  }
  let seed=Number(params.get('seed')||19)||19;
  const history=[], chart=$('chart').getContext('2d');
  const rows=[
    ['wind','Wind speed',0,hasFlight?35:24,.1,' m/s',1],
    ['turbulence','Turbulence',0,1,.01,'%',0,100],
    ['modulus','Wood stiffness',1,20,.1,' GPa',1],
    ...(hasFlight?[['trunkFlex','Trunk flexibility',.25,20,.05,'×',2]]:[]),
    ['damping','Damping ratio',.02,1,.01,'%',0,100],
    hasFlight?['age','Growth',0,100,1,' yr',0]:['age','Growth',.1,1,.01,'%',0,100],
    ['heading','Wind bearing',-180,180,1,'°',0],
    ['gravity','Gravity',0,19.62,.01,' m/s²',2],
    ['foliage','Leaf area',0,1.5,.01,'%',0,100],
    ['payload','Test mass',0,10,.5,' kg',1]
  ];
  function sliders() {
    for(const [k,name,min,max,step,unit,digits,mult=1] of rows){
      const v=k==='age'&&hasFlight?Math.round((sim.settings.age-.1)*100/.9):sim.settings[k];
      $(k).value=v;
      $(k+'Value').textContent=(v*mult).toFixed(digits)+unit;
      $(k).style.setProperty('--p',((v-min)/(max-min)*100)+'%');
    }
  }
  for(const [k,name,min,max,step] of rows) {
    const div=document.createElement('div');
    div.className='row';
    div.innerHTML='<label for="'+k+'">'+name+'<output id="'+k+'Value" for="'+k+'"></output></label><input type="range" min="'+min+'" max="'+max+'" step="'+step+'" id="'+k+'">';
    $(['age','wind'].includes(k)?'controls':'loads').append(div);
    $(k).oninput=()=>{
      const v=Number($(k).value);
      sim.configure({[k]:k==='age'&&hasFlight ? .1+.9*v/100 : v});
      if(k==='age'||k==='payload'){
        sim.contacts.solveBall(sim,1/120);
        if(inspection&&sim.settings.age<.97)frame();
      }
      if(k==='foliage'&&inspection&&sim.settings.foliage===0)frame();
      sim.evaluate();
      sliders();
      view.update(stress);
      refresh(false);
    };
  }
  // Preview continuously while dragging. On release re-prime from the
  // original seed and clock, so the same year has the same starting pose.
  if(hasFlight)$('age').onchange=()=>build(sim.species,sim.settings);
  function resize() {
    heldPose=null;
    const w=innerWidth,h=innerHeight;
    // Present the scene directly at display density, up to a UHD pixel budget.
    const density=window.report&&params.get('qa')==='bench'&&params.get('width')==='1920'
      ?1920/w:devicePixelRatio;
    renderer.setPixelRatio(displayDensity(w,h,density,renderer.capabilities.maxTextureSize));
    renderer.setSize(w,h,false);
    camera.aspect=w/h;
    camera.fov=w/h<.8?68:39;
    if(touring)camera.clearViewOffset();
    else camera.setViewOffset(w,h,narrow()||!panelVisible()?0:87,0,w,h);
    camera.updateProjectionMatrix();
  }
  function inspect(mode) {
    inspection=mode;
    controls.enabled=mode!=='leaf'&&mode!=='pair';
    if(mode!=='pair')pair=null;
    $('pair').setAttribute('aria-pressed',mode==='pair');
    $('pair').textContent=mode==='pair'?'Whole tree':'Inspect leaf contacts ↗';
    $('probe').hidden=!contacts&&!pair||stress;
    document.body.classList.toggle('inset',!!mode);
    $('macro').setAttribute('aria-pressed',mode==='leaf');
    $('macro').textContent=mode==='leaf'?'Whole tree':'Leaf detail';
    if(mode){
      camera.fov=39;
      camera.updateProjectionMatrix();
      controls.autoRotate=false;
      $('orbit').setAttribute('aria-pressed',false);
      if($('panel').classList.contains('visible'))$('menu').click();
    }
    camera.up.set(0,1,0);
    if(view)styleView();
  }
  function frame() {
    inspect(null);
    controls.maxPolarAngle=Math.PI*.54;
    controls.maxDistance=26;
    camera.fov=innerWidth/innerHeight<.8?68:39;
    camera.updateProjectionMatrix();
    const w=innerWidth,h=innerHeight;
    const aspect=(w-(narrow()||!panelVisible()?0:224))/h;
    const scale=sim.settings.age;
    const size=Math.max(1.8,sim.profile.height*1.20,sim.profile.spread*2.6/aspect)*(.34+.66*scale);
    const d=Math.min(25.5,size*(camera.fov>40?.89:1.96));
    const y=sim.profile.height*.605*(.12+.88*scale);
    controls.target.set(0,y,0);
    camera.position.set(.19*d,y+d*(params.get('view')==='level'?-.09:.23),d*.98);
    controls.update();
  }
  function refresh(record=true) {
    $('strike').textContent=sim.contacts.active&&sim.contacts.impact>0?'Contact':'Swing mass';
    $('macro').disabled=!view.focus;
    $('pair').disabled=!view.contact.best&&!pair;
    $('paircount').textContent=view.contact.pairs.toLocaleString('en-US');
    $('separated').textContent=view.contact.separated.toLocaleString('en-US');
    $('adjusted').textContent=view.contact.corrected.toLocaleString('en-US');
    $('theta').textContent=(view.contact.maxAngle*180/Math.PI).toFixed(1)+'°';
    $('rotation').hidden=!pair;
    $('inspector').hidden=!pair;
    $('edgeState').textContent=pair?.overlap?'Surface crossing':'Pair surfaces clear';
    if(pair){
      for(const [id,k] of [['first',pair.a],['second',pair.b]]){
        const b=view.contact.blades[k];
        const angle=(b.angle-b.base)*180/Math.PI;
        $(id).textContent=(id==='first'?'A ':'B ')+(angle>=0?'+':'')+angle.toFixed(1)+'°';
      }
    }
    $('height').textContent=sim.height.toFixed(2)+' m';
    $('count').textContent=(stress?sim.segmentCount:sim.leaves).toLocaleString('en-US');
    $('count').nextSibling.textContent=stress?'SEGMENTS':'LEAVES';
    $('speed').textContent=sim.speed.toFixed(1)+' m/s';
    const value=sim.baseStress/1e6;
    $('root').textContent=value.toFixed(2)+' MPa';
    if(record){history.push(value); if(history.length>145)history.shift();}
    chart.clearRect(0,0,500,95);
    chart.strokeStyle='#243d3022';
    chart.lineWidth=1;
    chart.beginPath();
    for(let i=1;i<=4;i++){
      chart.moveTo(0,i*22);chart.lineTo(500,i*22);
    }
    chart.stroke();
    const scale=78/Math.max(4,...history);
    chart.beginPath();
    history.forEach((x,i)=>chart.lineTo(499+(i-history.length+1)*3.45,88-scale*x));
    chart.strokeStyle='#2c7258';chart.lineWidth=2.7;chart.stroke();
    chart.fillStyle='#2c7258';chart.beginPath();chart.arc(495,88-value*scale,4.3,0,Math.PI*2);chart.fill();
  }
  function styleView(){
    view.display({clay,bare:bare&&!inspection,wire:wire&&!stress,outline,contacts:contacts&&!stress,isolate:pair,macro:inspection==='leaf'});
    $('contacts').setAttribute('aria-pressed',contacts);
    $('outline').setAttribute('aria-pressed',outline);
    $('outline').disabled=wire||stress;
    $('probe').hidden=stress||(!contacts&&!pair);
  }
  function mode(state){
    if(state&&(inspection==='leaf'||inspection==='pair'))frame();
    stress=state;
    $('natural').setAttribute('aria-pressed',!state&&!wire);
    $('wire').setAttribute('aria-pressed',wire&&!state);
    styleView();
    $('stress').setAttribute('aria-pressed',state);
    $('legend').hidden=!state;
    view.update(stress);
    refresh(false);
  }
  function prepareTree(kind,settings,settleOrbit){
    const options={species:kind,seed,sapling:growing,...settings};
    const tree=terrain.surface?plantTree({surface:terrain.surface,...options}):new TreeSimulation(options);
    const trace=[];
    const prelude=settleOrbit&&!params.has('wind')?orbit.weather(tree,-138/60):null;
    for(let i=0;i<138;i++){
      if(prelude)prelude.advance(1/60);
      else tree.step();
      if(i%3===2)trace.push(tree.baseStress/1e6);
    }
    const reference=window.report&&params.get('qa')==='bench'&&params.has('reference');
    const display=treeView(tree,{stream:true,lighting:terrain.lighting,crown:hasFlight&&!classic&&!reference});
    return {tree,display,trace};
  }
  function optionsFor(kind){
    return {...sim.settings,modulus:species[kind].E,...startWeather(kind)};
  }
  function warmProgramme(){
    // Only the active crown is attached and stepped. Prepare the remaining
    // portraits during initial loading on desktop to avoid building at cuts.
    if(!sequence||small)return;
    for(const kind of programme){
      if(kind!==sim.species&&!waiting.has(kind))waiting.set(kind,prepareTree(kind,optionsFor(kind),true));
    }
  }
  function releaseProgramme(){
    for(const {display} of waiting.values())display.dispose();
    waiting.clear();
  }
  function setSequence(value){
    if(!programme)return;
    sequence=value;
    duration=value?orbit.clip*programme.length:singleDuration;
    $('time').max=String(duration-.01);
    if(!value)releaseProgramme();
    $('flight-species').value=value?'all':sim.species;
    if(!value)$('flight-species').options[0].text='All trees';
  }
  function selectChapter(){
    if(!sequence)return;
    const kind=programme[Math.floor(flightTime/orbit.clip)];
    if(sim.species===kind)return;
    if(!small){
      view.group.removeFromParent();
      waiting.set(sim.species,{tree:sim,display:view,trace:history.slice()});
    }else view.dispose();
    const entry=waiting.get(kind)??prepareTree(kind,optionsFor(kind),true);
    waiting.delete(kind);
    attach(kind,entry);
    controls.enabled=false;
    heldPose=null;
    breeze=params.has('wind')?null:weather(sim,sim.time-138/60);
  }
  function build(kind,settings={},settleOrbit=false) {
    auditWorker?.terminate();
    $('auditReport').hidden=true;
    $('audit').disabled=false;
    $('audit').textContent='Check surfaces';
    view?.dispose();
    pair=null;
    attach(kind,prepareTree(kind,settings,settleOrbit));
  }
  function attach(kind,{tree,display,trace}){
    sim=tree;
    view=display;
    history.splice(0,history.length,...trace);
    scene.add(view.group);
    $('species').value=kind;
    if(hasFlight){
      $('flight-species').value=sequence?'all':kind;
      if(programme)$('flight-species').options[0].text=sequence?'All · '+sim.profile.name:'All trees';
      if(orbit){
        function shotLink(id,flight,title){
          const link=$(id);
          link.hidden=false;
          link.textContent=flight[0].toUpperCase()+flight.slice(1);
          link.title=title;
          const next=new URLSearchParams({flight,species:kind});
          if(seed!==19)next.set('seed',seed);
          link.href='?'+next;
        }
        const grow=$('growth-shot');
        grow.hidden=false;
        grow.href=growing?'?flight=drift':'?flight=growth&species='+kind+'&seed='+seed;
        grow.textContent=growing?'All trees':'Growth';
        grow.title=growing?'Watch all four trees':'Watch this tree grow over 100 years';
        const tour='Watch the crown and pass a cluster of leaves';
        if(orbit.skyToggle)$('weather-shot').hidden=true;
        else if(orbit.name==='storm')shotLink('weather-shot','orbit',tour);
        else shotLink('weather-shot','storm','Watch the crown bend and recover');
        if(orbit.name==='breeze')shotLink('wide-shot','sunlit','Move closer to backlit foliage');
        else shotLink('wide-shot','breeze','Circle this tree in a continuous breeze');
      }
      if(growing)$('wide-shot').hidden=true;
      $('ground').hidden=growing||!crownTour||kind!=='willow';
      $('flight-kind').textContent=sim.profile.latin;
      if(crownTour&&kind!=='willow')flightCamera=treeCamera;
      $('ground').setAttribute('aria-pressed',flightCamera===groundRail);
      for(const id of ['branch-shot','wood-shot','leaf-shot']){
        const url=new URL($(id).href);
        url.searchParams.set('species',kind);
        $(id).href=url;
      }
    }
    $('latin').textContent=sim.profile.latin;
    mode(stress);
    sliders();frame();
  }
  function play(v){
    running=v;
    $('status').textContent=running?'LIVE':'PAUSED';
    $('pause').setAttribute('aria-label',running?'Pause':'Play');
    $('pause').textContent=running?'Ⅱ':'▶';
  }
  for(const [k,s] of Object.entries(species)) $('species').add(new Option(s.name,k));
  $('species').onchange=()=>build($('species').value,{...sim.settings,modulus:species[$('species').value].E});
  $('natural').onclick=()=>{wire=false;mode(false);};
  $('wire').onclick=()=>{wire=true;mode(false);};
  $('stress').onclick=()=>{wire=false;mode(true);};
  $('contacts').onclick=()=>{contacts=!contacts;mode(false);};
  $('outline').onclick=()=>{outline=!outline;styleView();};
  $('pause').onclick=()=>play(!running);
  $('orbit').onclick=()=>{
    if(inspection==='leaf'||inspection==='pair')frame();
    controls.autoRotate=!controls.autoRotate;
    $('orbit').setAttribute('aria-pressed',controls.autoRotate);
  };
  $('frame').onclick=frame;
  $('gust').onclick=()=>{play(true);sim.gust();};
  $('macro').onclick=()=>{
    if(inspection==='leaf'){frame();return;}
    if(!view.focus)return;
    if(sim.settings.age<.97||sim.settings.foliage===0){
      sim.configure({age:1,foliage:1});
      sliders();
    }
    mode(false);
    inspect('leaf');
  };
  $('pair').onclick=()=>{
    if(pair){frame();return;}
    if(!view.contact.best)return;
    mode(false);
    pair=sim.species==='maple'&&sim.seed===19&&sim.settings.age>.99
      ?(original?{a:28259,b:28258}:{a:37905,b:37900}):{...view.contact.best};
    const a=view.contact.blades[pair.a],b=view.contact.blades[pair.b];
    $('nextPair').hidden=sim.species!=='maple'||sim.seed!==19;
    $('nextPair').textContent=original?'Second pair':'Original pair';
    pair.edge=params.get('view')==='edge';
    pair.tilt=pair.edge?1:0;
    $('edge').textContent=pair.edge?'Front view':'Side view';
    pair.direction=a.n.clone().addScaledVector(b.n,Math.sign(a.n.dot(b.n))).normalize();
    if(pair.direction.z<0)pair.direction.negate();
    inspect('pair');refresh(false);
  };
  $('nextPair').onclick=()=>{
    const inclined=pair?.edge;
    original=!original;
    frame();
    $('pair').click();
    if(pair&&pair.edge!==inclined)$('edge').click();
  };
  $('edge').onclick=()=>{
    if(!pair)return;
    pair.edge=!pair.edge;
    $('edge').textContent=pair.edge?'Front view':'Side view';
  };
  $('strike').onclick=()=>{
    play(true);
    inspect('mass');
    if(!sim.contacts.active) {
      sim.configure({age:1,payload:sim.settings.payload||2.5});
      sim.step();
      sliders();
    }
    const c=sim.contacts;
    c.reset();
    c.strike();
    const direction=c.anchor.clone().setY(0).normalize();
    controls.target.copy(c.anchor).addScaledVector(direction,-.20);
    controls.target.y-=.40;
    const d=Math.max(2.5,3.5*innerHeight/innerWidth);
    camera.position.copy(controls.target).add(new T.Vector3(direction.z*d,.13,-direction.x*d));
    controls.update();
  };
  $('reset').onclick=()=>{
    seed=19;
    controls.autoRotate=false;
    $('orbit').setAttribute('aria-pressed','false');
    stress=outline=wire=contacts=false;
    build(sim.species);play(true);
  };
  $('seed').onclick=()=>{seed=(seed+1)|0;build(sim.species,sim.settings);};
  $('audit').onclick=()=>{
    auditWorker?.terminate();
    const frame=snapshot(sim,view.leafGeometry);
    const report=$('auditReport');
    report.hidden=false;
    $('audit').disabled=true;
    $('audit').textContent='Checking…';
    report.textContent='Canopy at '+frame.time.toFixed(2)+' s';
    const finish=()=>{
      auditWorker?.terminate();
      auditWorker=null;
      $('audit').disabled=false;
      $('audit').textContent='Check surfaces again';
    };
    try {
      auditWorker=createAuditWorker();
      auditWorker.onmessage=({data})=>{
        const locale=n=>n.toLocaleString('en-US');
        report.innerHTML='<span>Snapshot · '+data.time.toFixed(2)+' s</span>'+
          locale(data.metrics.hits)+' leaf pairs cross<br>'+
          locale(data.metrics.touched)+' blades involved<br>'+
          locale(data.wood.contacts)+' stalk–wood hits';
        finish();
      };
      auditWorker.onerror=()=>{report.textContent='Surface worker unavailable.';finish();};
      auditWorker.postMessage(frame);
    }catch{report.textContent='Surface worker unavailable.';finish();}
  };
  $('info').onclick=()=>{
    $('segments').textContent=sim.profile.name+' · Seed '+seed+' · '+sim.branches.length.toLocaleString('en-US')+' branches · '+sim.segmentCount.toLocaleString('en-US')+' active segments';
    $('notes').showModal();
  };
  function setGrowth(t){
    const age=growthAge(t);
    if(sim.settings.age!==age)sim.configure({age});
  }
  function flightPose(){
    selectChapter();
    return flightCamera(camera,sequence?flightTime%orbit.clip:flightTime,sim,view);
  }
  function holdCamera(flag){
    if(!flag&&holding&&(relief||crownTour)&&flightTime>=duration-.01){
      flightTime=0;
      if(wide&&breeze&&!orbit?.loop)breeze=weather(sim);
    }
    holding=flag;
    heldPose=flag?flightPose():null;
    const label=growing?(flag?(flightTime>=duration?'Replay':'Resume'):'Pause')+' growth':(flag?'Resume':'Pause')+' camera';
    $('hold').setAttribute('aria-label',label);
    $('hold').title=label+' (Space)';
    $('hold-icon').setAttribute('d',flag?'M6 3L17 10L6 17Z':'M5 4h3v12H5zm7 0h3v12h-3z');
  }
  function enterFlight(t=startTime){
    if(touring)return;
    inspect(null);
    controls.autoRotate=false;
    $('orbit').setAttribute('aria-pressed','false');
    // Cancel any unfinished inertial drag before handing the lens to the rail.
    controls.enableDamping=false;
    controls.update();
    controls.enableDamping=true;
    controls.enabled=false;
    touring=true;
    breeze=!classic&&!params.has('wind')?weather(sim,t):null;
    flightTime=t;
    if(growing)setGrowth(t);
    if(sequence)airTime=138/60+t;
    holdCamera(false);
    $('flight-kind').textContent=sim.profile.latin;
    $('flight').hidden=false;
    document.documentElement.classList.add('touring');
    $('panel').classList.remove('visible');
    resize();
    play(true);
    const pose=flightPose();
    controls.target.copy(pose.target);
    $('flight-title').style.opacity=!wide&&pose.focus>9?'1':'0';
  }
  function leaveFlight(reframe){
    if(!touring)return;
    touring=false;
    if(sequence)setSequence(false);
    if(breeze||growing){breeze=null;sliders();}
    styleView();
    $('flight').hidden=true;
    document.documentElement.classList.remove('touring');
    controls.enabled=true;
    const fov=camera.fov;
    if(reframe){
      togglePanel(!narrow());
      frame();
    }else{
      // Keep the eye and the perspective when taking over by touch or mouse.
      togglePanel(false);
      camera.fov=fov;
      camera.updateProjectionMatrix();
      const radius=camera.position.distanceTo(controls.target);
      controls.minDistance=Math.min(.65,radius);
      controls.maxDistance=Math.max(26,radius*1.25);
      const direction=camera.position.clone().sub(controls.target).normalize();
      controls.maxPolarAngle=Math.max(Math.PI*.54,Math.acos(direction.y)+.02);
      controls.update();
    }
    refresh(false);
  }
  function travel(dt){
    if(!holding){
      let next=flightTime+dt;
      if(sequence){
        // Summing 1/60 can land a few picoseconds on either side of a cut.
        const boundary=Math.round(next/orbit.clip)*orbit.clip;
        if(Math.abs(next-boundary)<1e-9)next=boundary;
      }
      for(const pulse of [4.17+startTime,6.47+startTime,24+startTime]){
        if(!breeze&&flightTime<pulse&&next>=pulse)sim.gust(10);
      }
      // After the establishing shot, keep travelling on the seamless loop.
      if(orbit?.loop)flightTime=next%duration;
      else if((relief||crownTour)&&next>=duration){
        flightTime=growing?duration:duration-.01;
        holdCamera(true);
      }else flightTime=next>=duration?next-duration+lead:next;
    }
    const tracking=flightCamera===leafRail&&flightTime<20;
    const pose=!tracking&&heldPose?heldPose:flightPose();
    if(holding)heldPose=pose;
    controls.target.copy(pose.target);
    view.display({clay,bare:bare&&!inspection,wire:wire&&!stress,outline,contacts:contacts&&!stress,anatomy:pose.anatomy,macro:pose.macro});
    const amount=Math.min(1,Math.max(0,(pose.focus-8)*.16));
    $('flight-title').style.opacity=String(wide?0:amount);
    const year=Math.round(100*(flightTime-startTime)/(duration-startTime));
    $('flight-clock').textContent=growing?year+' yr':'00:'+String(Math.floor(flightTime-startTime)).padStart(2,'0');
    $('time').value=String(growing?year:flightTime-startTime);
    $('time').style.setProperty('--p',100*(flightTime-startTime)/(duration-startTime)+'%');
    $('wind-live').value=(slow?'¼× · ':'')+sim.speed.toFixed(1)+' m/s';
    terrain(camera,sim,view,sequence?airTime:undefined);
    rig.update(sim,camera);
    renderer.render(scene,camera);
  }
  if(hasFlight){
    $('time').max=String(growing?100:duration-startTime-.01);
    if(growing){
      $('time-name').textContent='Growth';
      $('time').step='1';
      $('time').setAttribute('aria-label','Tree age in years');
    }
    const picker=$('flight-species');
    picker.hidden=!crownTour;
    $('detail').hidden=wide;
    if(leaves){
      const link=$('leaf-shot');
      link.href='?flight=orbit';
      link.textContent='Crown';
      link.title='Watch the wind cross the entire crown';
    }
    if(programme)picker.add(new Option('All trees','all'));
    for(const [key,s] of Object.entries(species))picker.add(new Option(s.name,key));
    function rememberTree(){
      $('ground').setAttribute('aria-pressed',flightCamera===groundRail);
      if(window.report)return;
      const url=new URL(location.href);
      if(sequence)url.searchParams.delete('species');
      else url.searchParams.set('species',sim.species);
      url.searchParams.set('flight',orbit?orbit.name:wide?'canopy':'leaves');
      if(flightCamera===groundRail)url.searchParams.set('ground','1');
      else url.searchParams.delete('ground');
      window.history.replaceState(null,'',url);
    }
    const sky=$('cloud-toggle');
    if(orbit?.skyToggle){
      const rig=terrain.lighting;
      const label=()=>{sky.textContent=rig.cloudy?'Clear sky':'Clouds';};
      sky.hidden=false;
      label();
      sky.onclick=async()=>{
        sky.disabled=true;
        try{
          clouds??=await cloudCells();
          rig.setClouds(rig.cloudy?null:clouds);
          label();
          if(!window.report){
            const url=new URL(location.href);
            if(rig.cloudy)url.searchParams.set('clouds','1');
            else if(orbit.clouds)url.searchParams.set('clouds','0');
            else url.searchParams.delete('clouds');
            window.history.replaceState(null,'',url);
          }
        }catch(e){
          sky.textContent='Retry clouds';
          console.error(e);
        }finally{sky.disabled=false;}
      };
    }
    picker.onchange=()=>{
      const all=picker.value==='all';
      const kind=all?programme[0]:picker.value;
      releaseProgramme();
      setSequence(all);
      if(all)airTime=138/60;
      build(kind,optionsFor(kind),orbit);
      warmProgramme();
      if(orbit){
        flightTime=0;
        holdCamera(false);
      }
      controls.enabled=false;
      breeze=params.has('wind')?null:weather(sim,flightTime);
      heldPose=null;
      rememberTree();
      travel(0);
    };
    $('ground').setAttribute('aria-pressed',flightCamera===groundRail);
    $('ground').onclick=()=>{
      if(sequence){
        flightTime%=orbit.clip;
        setSequence(false);
      }
      flightCamera=flightCamera===groundRail?treeCamera:groundRail;
      heldPose=null;
      rememberTree();
      travel(0);
    };
    $('hold').onclick=()=>holdCamera(!holding);
    if(relief){
      document.documentElement.classList.add('relief');
      const link=$('wood-shot');
      link.href='?flight=wind';
      link.title='Return to the original flight';
      link.textContent='Wind';
      $('material').hidden=false;
    }
    $('material').setAttribute('aria-pressed',clay);
    $('branch-shot').hidden=branches;
    $('bare').hidden=!branches&&!growing;
    $('bare').setAttribute('aria-pressed',bare);
    $('bare').onclick=()=>{
      bare=!bare;
      $('bare').setAttribute('aria-pressed',bare);
      styleView();
    };
    $('material').onclick=()=>{
      clay=!clay;
      $('material').setAttribute('aria-pressed',clay);
      styleView();
    };
    $('explore').onclick=()=>leaveFlight(true);
    $('tour').onclick=()=>enterFlight();
    $('time').oninput=()=>{
      flightTime=startTime+Number($('time').value)*(growing?duration/100:1);
      if(growing)setGrowth(flightTime);
      holdCamera(true);
    };
    $('detail').onclick=()=>{leaveFlight(true);$('macro').click();};
    for(const type of ['pointerdown','wheel']){
      $('scene').addEventListener(type,()=>leaveFlight(false),{capture:true,passive:true});
    }
    let press;
    $('scene').addEventListener('pointerdown',e=>{press=e.isPrimary && e.button===0?e:null;});
    $('scene').addEventListener('pointerup',e=>{
      if(press && e.pointerId===press.pointerId && Math.hypot(press.clientX-e.clientX,press.clientY-e.clientY)<5)$('gust').click();
      press=null;
    });
  }
  $('menu').onclick=()=>togglePanel();
  $('scene').addEventListener('pointerdown',()=>{if($('panel').classList.contains('visible'))$('menu').click();});
  addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||$('notes').open)return;
    if(touring&&orbit?.skyToggle&&e.code==='KeyC'&&!e.repeat){
      $('cloud-toggle').click();
      return;
    }
    if(hasFlight&&e.code==='KeyB'&&!e.repeat){
      $('bare').click();
      return;
    }
    if(hasFlight&&e.code==='KeyM'&&!e.repeat){
      $('material').click();
      return;
    }
    if(hasFlight&&e.code==='KeyS'&&!e.repeat){slow=!slow;return;}
    if(hasFlight && e.code==='KeyH'){
      document.documentElement.classList.toggle('clean');
      return;
    }
    if(hasFlight && e.code==='KeyL'){
      leaveFlight(true);
      $('macro').click();
      return;
    }
    if(hasFlight && e.code==='KeyF'){
      if(touring)leaveFlight(true);
      else enterFlight();
      return;
    }
    if(touring){
      if(e.code==='Escape')leaveFlight(true);
      else if(e.code==='Space'&&!e.target.closest('button,a,select')){
        e.preventDefault();if(!e.repeat)holdCamera(!holding);
      }
      return;
    }
    if(e.code==='KeyH')togglePanel();
    if(e.code==='Space' && e.target===document.body && !$('notes').open){e.preventDefault();play(!running);}
  });
  addEventListener('resize',()=>{
    if(touring){resize();return;}
    togglePanel(!narrow());
    frame();
  });
  togglePanel(!narrow());
  const kind=Object.hasOwn(species,params.get('species'))?params.get('species'):'maple';
  const initial=useTour?startWeather(kind):{};
  for(const [name,,min,max] of rows){
    const v=Number(params.get(name));
    if(params.has(name)&&Number.isFinite(v))initial[name]=name==='age'?Math.max(.1,Math.min(1,v)):Math.max(min,Math.min(max,v));
  }
  build(kind,initial,orbit&&useTour);
  warmProgramme();
  if(params.has('gust'))sim.gust();
  if(params.has('audit'))$('audit').click();
  if(params.get('demo')==='leaf')$('macro').click();
  if(params.get('demo')==='pair')$('pair').click();
  if(params.get('demo')==='contact'){
    $('strike').click();
    for(let i=0;i<16;i++)sim.step();
    refresh();
  }
  if(useTour){
    const start=Math.min(growing?duration:duration-.01,Math.max(0,Number(params.get('t'))||0)+startTime);
    enterFlight(start);
    if(!breeze&&!params.has('t'))sim.gust(10);
    if(params.has('hold')||(growing&&lessMotion.matches&&!window.report))holdCamera(true);
  }
  const target=new T.Vector3(),dir=new T.Vector3(),side=new T.Vector3();
  let last=performance.now(), prev=sim.time;
  document.addEventListener('visibilitychange',()=>{last=performance.now();});
  function paint(now){
    const dt=Math.max(0,Math.min(.085,(now-last)/1000))*(slow?.25:1);
    last=now;
    if(running){
      if(touring&&growing)setGrowth(flightTime+(holding?0:dt));
      if(sequence)airTime+=dt;
      (breeze||sim).advance(dt);
      const focusLeaf=touring&&flightCamera===leafRail?specimen(sim,view)?.index:
        inspection==='leaf'||touring&&flightCamera===windRail&&flightTime<2.5?view.focus?.index:undefined;
      view.update(stress,{camera,focusLeaf});
      if(!touring&&(sim.time-prev>=.049||prev>sim.time)){refresh();prev=sim.time;}
    }
    if(touring){
      travel(dt);
    }else if(inspection==='pair'&&pair){
      const a=view.contact.blades[pair.a],b=view.contact.blades[pair.b];
      target.copy(a.origin).lerp(b.origin,.5).lerp(a.p,.36).lerp(b.p,.31);
      const distance=Math.max(.59,(a.L+b.L)*1.78)*Math.max(1,.86*innerHeight/innerWidth);
      camera.up.copy(a.d).add(b.d).normalize();
      pair.tilt+=(Number(pair.edge)-pair.tilt)*(1-Math.exp(-dt*9));
      dir.copy(pair.direction).applyAxisAngle(camera.up,pair.tilt*1.22);
      camera.position.copy(target).addScaledVector(dir,distance);
      if(Math.abs(pair.direction.dot(camera.up))>.82)camera.up.set(0,1,0);
      camera.lookAt(target);
      rig.group.visible=false;
      terrain(camera,sim,view);
      renderer.render(scene,camera);
    } else if(inspection==='leaf') {
      const f=view.focus,n=f.segment;
      target.copy(f.base).addScaledVector(f.out,.56+(f.extension||0)).applyQuaternion(n.frame).add(n.end);
      dir.copy(f.normal).applyQuaternion(n.frame);
      side.copy(f.across).applyQuaternion(n.frame).normalize();
      const d=Math.max(.5,.42*innerHeight/innerWidth);
      camera.position.copy(target).addScaledVector(dir,d).addScaledVector(side,.045);
      camera.up.copy(f.out).applyQuaternion(n.frame).normalize();
      camera.lookAt(target);
      terrain(camera,sim,view);
      rig.update(sim,camera);
      renderer.render(scene,camera);
    } else {
      controls.update(dt);
      terrain(camera,sim,view);
      rig.update(sim,camera);
      renderer.render(scene,camera);
    }
    if(!testing)requestAnimationFrame(paint);
  }
  addEventListener('pagehide',event=>{
    if(event.persisted)return;
    auditWorker?.terminate();
    releaseProgramme();
    view.dispose();
    controls.dispose();
    terrain.dispose?.();
    renderer.dispose();
  });
  const testing=window.report && params.has('qa');
  if(testing){
    $('loading')?.remove();
    import('./tools/tree-check.js').then(({check})=>check({params,renderer,camera,scene,sim,view,terrain,active:()=>({sim,view}),paint:dt=>paint(last+dt*1000)}));
  }else view.ready.catch(e=>console.warn(e.message)).then(()=>{
    last=performance.now();
    paint(last);
    $('loading')?.remove();
  }).catch(e=>{
    $('loading')?.remove();
    $('error').hidden=false;
    $('error').textContent=e.message;
    console.error(e);
  });
}
try{
  const sky=params.has('clouds')?params.get('clouds')!=='0':orbitRoute(params)?.clouds;
  const cloudy=$('flight')&&sky&&params.get('film')!=='1';
  main(cloudy?await cloudCells():null);
}catch(e){
  $('loading')?.remove();
  $('error').hidden=false;
  $('error').textContent='Living Trees needs WebGL 2. '+e.message;
  console.error(e);
}
