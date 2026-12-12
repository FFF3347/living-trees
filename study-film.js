// Living Trees • 720 frames at 30 Hz. This renderer owns the display clock,
// so slow captures and seeks do not change the input to the simulation.
import {Vector3} from 'three';
import {clamp} from './lib/tree.js';
import {treeView} from './canopy.js';
import {closeUpLens} from './lens.js';
import {pairIds,stepPair,ease} from './lib/contact-motion.js';
import {studyShots,shotAt,createTrack} from './lib/study-motion.js';
import {bladeTrack,cadence} from './lib/study-leaves.js';

const W=1920,H=1080;
const V=(...args)=>new Vector3(...args);
const ink='#16362e',muted='#43594f',lowColor='#107d6e',highColor='#b7411a';
const mono=n=>'500 '+n+'px Menlo,Consolas,monospace';
const serif=n=>n+'px Georgia,serif';
const speed=value=>value.toFixed(1)+' m/s';
const stress=value=>value.toFixed(2)+' MPa';
const degrees=value=>(value*180/Math.PI).toFixed(1)+'°';
const pairStart=studyShots.find(row=>row[1]==='pair')[0];
const curveStart=studyShots.find(row=>row[1]==='curves')[0];
const warmLeaves=curveStart-curveStart%cadence-cadence;
const timeSpan=(f,start,end)=>.38*(f-start)/(end-start)+.62*ease(f,start,end);

// Every seek replays the branches at full cadence. Only the two most recent
// six-frame contact targets are needed to recover a wide canopy view.
function specimen(name){
  const track=createTrack(name),{sim}=track;
  const pair={a:pairIds[0],b:pairIds[1]};
  let view,blades;
  function prepare(){
    view=treeView(sim);
    blades=bladeTrack(view.leafGeometry);
    // The renderer normally solves the entire crown on every update. Here
    // bladeTrack keeps that solver and stepPair owns the isolated cut.
    view.contact.update=()=>{};
    blades.sample(sim);
  }
  function seek(f,shot){
    const paired=shot==='pair',bare=shot==='loads';
    const last=f-f%cadence;
    if(shot==='curves'&&name==='low'){
      while(track.frame<f)track.tick();
      return {sim,history:track.history};
    }
    while(track.frame<f){
      track.tick();
      const i=track.frame;
      if(paired){
        if(i<pairStart)continue;
        if(!view)prepare();
        if(i===pairStart){
          // Slightly different autumn pigments distinguish the two surfaces.
          const tint=view.leafGeometry.attributes.tint;
          for(const id of pairIds){
            const copper=id===pair.b;
            tint.setXYZ(id,tint.getX(id)*(copper?.82:.72),
              tint.getY(id)*(copper?.19:.76),tint.getZ(id)*(copper?.35:.83));
          }
          tint.needsUpdate=true;
        }
        stepPair(sim,view.leafGeometry,pair);
      }else if(i>=last-cadence&&i%cadence===0&&(!bare||(name==='high'&&i>=warmLeaves))){
        // Prime the high-wind crown before it reappears beside the plots.
        if(!view)prepare();
        else blades.sample(sim);
      }
    }
    if(!view)prepare();
    if(!bare&&!paired)blades.interpolate(sim,f);
    view.display({macro:shot==='macro',isolate:paired?pair:null});
    view.update(bare);
    return {sim,view,pair,history:track.history};
  }
  return {seek,dispose:()=>view?.dispose()};
}

export function film({scene,camera,renderer,terrain,rig,params}){
  window.ready=false;
  document.documentElement.classList.add('filming');
  rig.group.visible=false;
  const stage=scene.children.filter(node=>node.isMesh);
  const castShadow=stage.find(node=>node.material.isShadowMaterial);
  Object.assign(camera,{near:.022,fov:36});
  renderer.setPixelRatio(1);
  renderer.setSize(W,H,false);
  const lens=closeUpLens(renderer,W,H);
  const output=document.createElement('canvas');
  Object.assign(output,{id:'film',width:W,height:H});
  document.body.append(output);
  const ctx=output.getContext('2d',{alpha:false});
  let frame=-1;
  const trees=new Map();

  function cameraAt(item,shot,u,width){
    const {sim,view}=item;
    const target=V();
    camera.aspect=width/H;
    camera.up.set(0,1,0);
    function orbit(distance,angle,up,y,x=0){
      target.set(x,y,0);
      camera.position.set(x+distance*Math.sin(angle),y+up,distance*Math.cos(angle));
    }
    switch(shot){
      case 'crown':
        orbit(16.8-7.5*u,-.84+.86*u,2.45+1.22*u,5.72+1.42*u,-.23);
        break;
      case 'macro':{
        const {segment,base,out,normal,across}=view.focus;
        target.copy(base).addScaledVector(out,.375).applyQuaternion(segment.frame).add(segment.end);
        const front=normal.clone().applyQuaternion(segment.frame);
        const side=across.clone().applyQuaternion(segment.frame).normalize();
        camera.position.copy(target).addScaledVector(front,.365-.127*u).addScaledVector(side,-.098+.157*u);
        camera.up.copy(out).applyQuaternion(segment.frame).normalize().applyAxisAngle(front,-.17+.26*u);
        break;
      }
      case 'pair':{
        const [a,b]=pairIds.map(id=>view.contact.blades[id]);
        const axis=a.d.clone().add(b.d).normalize();
        const front=a.normal.clone().add(b.normal).applyQuaternion(sim.nodes[a.node].frame);
        front.addScaledVector(axis,-front.dot(axis)).normalize();
        const side=axis.clone().cross(front);
        const angle=-.15-.75*u;
        target.copy(a.p).lerp(b.p,.5).addScaledVector(axis,-.007+.012*u);
        front.applyAxisAngle(side,angle);
        camera.up.copy(axis).applyAxisAngle(side,angle).applyAxisAngle(front,-.18+.21*u);
        camera.position.copy(target).addScaledVector(front,.327-.076*u);
        break;
      }
      case 'winds':
        orbit(23.20-1.88*u,-.69+.82*u,2.2+.7*u,4.72,-.235);
        break;
      case 'loads':
        orbit(21.32-.88*u,.13+.8*u,2.90,4.72,-.235);
        break;
      case 'curves':
        orbit(20.44+1.18*u,.93+.60*u,2.90,4.77,.11);
        break;
      case 'birch':
        orbit(13.04+8.91*u,-.99+1.01*u,2.9,7.86-2.08*u,-.11);
        break;
      case 'oak':
        orbit(21.85-4.25*u,.02+.95*u,2.64+1.45*u,5.43+1.06*u,-.47);
        break;
      case 'willow':
        orbit(13.00+4.40*u,.97+.82*u,3.12-1.81*u,4.90-.75*u,-.30);
        break;
      case 'grove':
        orbit(31.15-.87*u,-.17+.37*u,2.34,5.31,sim.species==='oak'?-.58:0);
        break;
      case 'finale':
        orbit(10.7+8.78*u,.17+1.18*u,3.61-.99*u,6.91-1.89*u,-.33+.33*u);
    }
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    return camera.position.distanceTo(target);
  }

  // Each panel uses its own shadow pass, camera and tree state. Both maples
  // are projected with identical cameras, including the moving dolly.
  function drawPanel(item,shot,u,x=0,width=W){
    const {sim,view}=item;
    scene.add(view.group);
    // Cut the studio's long cast shadow at its source in split views. Keep
    // the small root shadow, which stays inside a single viewport.
    for(const mesh of stage)mesh.visible=shot!=='pair';
    if(castShadow)castShadow.visible=shot!=='pair'&&width===W;
    const focus=cameraAt(item,shot,u,width);
    terrain(camera,sim);
    renderer.setViewport(x,0,width,H);
    renderer.setScissor(x,0,width,H);
    renderer.setScissorTest(width!==W);
    if(shot==='macro')lens(scene,camera,focus,4.65);
    else renderer.render(scene,camera);
    view.group.removeFromParent();
  }

  function type(text,x,y,font=mono(21),color=ink,align='left'){
    ctx.font=font;ctx.fillStyle=color;ctx.textAlign=align;
    ctx.fillText(text,x,y);
  }
  function line(x,y,X,Y,color,width=1){
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);
    ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
  }
  function fade(y,to=H,x=0,w=W){
    const g=ctx.createLinearGradient(0,y,0,to);
    g.addColorStop(0,'rgba(237,236,232,0)');
    g.addColorStop(.72,'rgba(237,236,232,.94)');
    g.addColorStop(1,'rgb(237,236,232)');
    ctx.fillStyle=g;ctx.fillRect(x,y,w,to-y);
  }
  function label(tag,title,x=72){
    type(tag,x+2,925,mono(20),muted);
    type(title,x,1002,serif(61));
  }
  function reading(name,value,x=W-74){
    type(name,x,925,mono(21),muted,'right');
    type(value,x,993,mono(39),ink,'right');
  }
  function decorate(shot,items,f){
    const {sim,history,pair}=items[0];
    const no=String(studyShots.findIndex(row=>row[1]===shot)+1).padStart(2,'0');
    if(shot==='winds'||shot==='loads'){
      const bare=shot==='loads';
      fade(890);
      for(const [i,tree] of items.entries()){
        const x=72+i*W/2,col=i?highColor:lowColor;
        type((i?'B':'A')+'   /   '+(bare?'BASE STRESS':'RED MAPLE'),x,938,mono(21),col);
        type(i?'Strong wind':'Light wind',x,1003,serif(52));
        type(bare?stress(tree.history.base[f]):speed(tree.sim.speed),x+814,992,mono(40),col,'right');
      }
      if(bare){
        const gradient=ctx.createLinearGradient(755,0,1165,0);
        for(const [pos,color] of [[0,'#2349a3'],[.34,'#32e8cc'],[.62,'#ffe134'],[1,'#fa361e']])gradient.addColorStop(pos,color);
        ctx.fillStyle=gradient;ctx.fillRect(755,76,410,9);
        type('0',725,87,mono(20),muted);
        type('20+ MPa',1186,87,mono(20),muted);
        type('Bending stress',960,59,serif(34),ink,'center');
      }else{
        type('Same geometry',960,78,serif(38),ink,'center');
        type(sim.leaves.toLocaleString('en-US')+' leaves each',960,119,mono(21),muted,'center');
      }
      return;
    }
    if(shot==='curves'){
      const left=1045,right=W-83;
      type(no+'   /   RED MAPLE',left,154,mono(20),muted);
      type('Wind response',left-2,229,serif(62));
      type('A   Light wind',left,302,mono(23),lowColor);
      type('B   Strong wind',left+383,302,mono(23),highColor);
      for(const [id,title,top,unit,base] of [['wind','Wind speed',32,'m/s',604],['base','Base stress',20,'MPa',903]]){
        type(title,left,base-201,serif(35));
        type(unit,right,base-201,mono(21),muted,'right');
        for(let k=0;k<=2;k++){
          const y=base-80*k;
          line(left,y,right,y,'#a2b1a8');
          type(String(top*k/2),left-17,y+6,mono(18),muted,'right');
        }
        for(const [i,item] of items.entries()){
          const data=item.history[id],color=i?highColor:lowColor;
          ctx.beginPath();
          for(let j=f-180;j<=f;j++)ctx.lineTo(left+(j-f+180)*(right-left)/180,base-160*data[j]/top);
          ctx.strokeStyle=color;ctx.lineWidth=4.1;ctx.stroke();
          ctx.beginPath();ctx.arc(right,base-160*data[f]/top,6.8,0,2*Math.PI);
          ctx.fillStyle=color;ctx.fill();
        }
      }
      type('−6 s',left,948,mono(20),muted);
      type('Now',right,948,mono(20),muted,'right');
      return;
    }
    if(shot==='grove'){
      for(const [i,item] of items.entries()){
        const x=[248,919,1632][i];
        type(item.sim.profile.name,x,956,serif(46),ink,'center');
        type(item.history.motion[f].toFixed(2)+' m/s',x,1008,mono(26),muted,'center');
      }
      type('Branch tip speed',960,84,serif(39),ink,'center');
      type('RMS   /   '+speed(sim.speed)+' wind',960,127,mono(21),muted,'center');
      return;
    }
    const leafCount=sim.leaves.toLocaleString('en-US')+' leaves';
    if(shot==='macro'||shot==='pair'||shot==='crown')fade(790);
    // Let the branches sweep behind the text near the lower corners.
    if(!['crown','macro','pair'].includes(shot)){
      for(const x of [135,W-135]){
        const glow=ctx.createRadialGradient(x,992,147,x,992,449);
        glow.addColorStop(0,'rgba(237,236,232,.93)');
        glow.addColorStop(1,'rgba(237,236,232,0)');
        ctx.fillStyle=glow;ctx.fillRect(x-449,543,898,537);
      }
    }
    const tag=no+'   /   ';
    if(shot==='crown'){
      label(tag+'RED MAPLE','Canopy motion');
      reading('Wind speed',speed(sim.speed));
      type(leafCount,W/2,992,mono(25),ink,'center');
    }else if(shot==='macro'){
      label(tag+'ACER RUBRUM','Leaf veins');
      reading('Wind speed',speed(sim.speed));
    }else if(shot==='pair'){
      label(tag+'RED MAPLE','Leaf contact');
      reading('Hinge rotation',degrees(pair.da)+'  /  '+degrees(pair.db));
    }else{
      label(tag+sim.profile.latin.toUpperCase(),shot==='finale'?'Living Trees':sim.profile.name);
      reading('Wind speed',speed(sim.speed));
    }
  }
  function renderAt(seconds){
    const f=clamp(Math.round(Number(seconds)*30)||0,0,719);
    if(frame===f)return output;
    const row=shotAt(f);
    const [first,shot,...names]=row;
    const end=studyShots[studyShots.indexOf(row)+1]?.[0]??720;
    const u=timeSpan(f,first,end);
    // Keep each species until the three-way view, advancing off-screen time
    // only when that tree is next requested.
    for(const [key,value] of trees){
      if(f>=frame&&(names.includes(key)||(f>=380&&f<632&&['birch','oak','willow'].includes(key))))continue;
      value.dispose();trees.delete(key);
    }
    const items=names.map(name=>{
      if(!trees.has(name))trees.set(name,specimen(name));
      return trees.get(name).seek(f,shot);
    });
    if(shot==='winds'||shot==='loads'){
      drawPanel(items[0],shot,u,0,W/2);
      drawPanel(items[1],shot,u,W/2,W/2);
    }else if(shot==='curves'){
      drawPanel(items[1],shot,u,0,W/2);
    }else if(shot==='grove'){
      const widths=[495,848,577];
      let x=0;
      for(const [i,item] of items.entries()){
        drawPanel(item,shot,u,x,widths[i]);x+=widths[i];
      }
    }else drawPanel(items[0],shot,u);
    renderer.setScissorTest(false);
    renderer.setViewport(0,0,W,H);
    ctx.drawImage(renderer.domElement,0,0);
    if(shot==='curves'){
      ctx.fillStyle='#edece8';ctx.fillRect(W/2,0,W/2,H);
    }
    decorate(shot,items,f);
    frame=f;
    return output;
  }
  window.renderAt=renderAt;
  renderAt(Number(params.get('t'))||0);
  window.ready=true;
}
