import * as T from 'three';
import {TreeSimulation,clamp} from './lib/tree.js';
import {treeView} from './canopy.js';
import {closeUpLens} from './lens.js';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const s=(t,lo,hi)=>{const x=clamp((t-lo)/(hi-lo),0,1);return x*x*(3-2*x);};
const W=1920,H=1080;

export function film({scene,camera,renderer,terrain,rig,params}){
  document.documentElement.classList.add('filming');
  camera.aspect=W/H;
  camera.near=.022;
  camera.fov=36;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(1);
  renderer.setSize(W,H,false);
  const lens=closeUpLens(renderer,W,H);
  const output=document.createElement('canvas');
  output.id='film';
  output.width=W;output.height=H;
  document.body.append(output);
  const c=output.getContext('2d',{alpha:false});
  let sim,view,frame=-1,focal,pair;
  function init(){
    view?.dispose();
    sim=new TreeSimulation({seed:19,wind:.25,age:.10,foliage:0});
    view=treeView(sim);
    scene.add(view.group);
    frame=-1;
    focal=1;
    pair=null;
  }
  function solve(f){
    const t=f/30;
    if(t<11.05){
      const age=.10+.90*s(t,-1.42,8.12);
      const foliage=s(t,6.54,11.0);
      sim.configure({age,foliage,wind:.22+1.2*s(t,7.5,11)});
    }
    if(f===333){sim.configure({wind:6.4});sim.gust(5.5);}
    if(f===510)sim.configure({payload:2.5,wind:5});
    if(f===530)sim.contacts.strike(2.65);
    if(f===577){sim.gust(8);sim.contacts.strike(2.81);}
    if(f===654){sim.configure({wind:8});sim.gust(14);}
    if(f===763)sim.configure({wind:5.8,payload:0});
    sim.step(t>=17&&t<21.8?1/72:1/30);
    if(f===360){
      view.update();
      // The seed-19 pair selected by tests/pair-search.js shares a twig and
      // repeatedly intersects before projection. Both corrections remain live.
      pair={a:37905,b:37900};
      if(pair){
        const a=view.contact.blades[pair.a],b=view.contact.blades[pair.b];
        const n=a.n.clone().addScaledVector(b.n,Math.sign(a.n.dot(b.n))).normalize();
        if(n.z<0)n.negate();
        pair.direction=n;
        pair.distance=clamp((a.L+b.L)*1.78,.61,.85);
      }
    }
  }
  function cameraAt(t) {
    const target=V();
    camera.up.set(0,1,0);
    if(t<12) {
      const growth=s(t,-1.32,8.75);
      const D=3.10+16.45*growth+2.15*s(t,1.75,4.5)*(1-s(t,5.8,8.8));
      const a=-.93+1.19*s(t,0,12);
      target.set(0,.30+.49*sim.height,0);
      camera.position.set(D*Math.sin(a),target.y+.61-2.92*growth,D*Math.cos(a));
    }else if(t<17&&pair){
      const a=view.contact.blades[pair.a],b=view.contact.blades[pair.b];
      target.copy(a.origin).lerp(b.origin,.5).lerp(a.p,.36).lerp(b.p,.31);
      const f=s(t,12,17),d=pair.distance;
      const orbit=a.d.clone().add(b.d).normalize();
      const normal=pair.direction.clone().applyAxisAngle(orbit,-.26+1.28*f);
      camera.position.copy(target).addScaledVector(normal,d*(1.10-.20*f));
      camera.up.copy(a.d).add(b.d).normalize();
      if(Math.abs(normal.dot(camera.up))>.82)camera.up.set(0,1,0);
    }else if(t<21.8&&t>=17) {
      const a=sim.contacts.anchor;
      const d=a.clone().setY(0).normalize();
      target.copy(a).addScaledVector(d,-.24);target.y-=.39;
      const radius=2.81-.49*s(t,17,21.8);
      camera.position.copy(target).add(V(d.z*radius,.25-.32*s(t,17,21.8),-d.x*radius));
    }else{
      const angle=t<25.44?.11+.13*(t-21.8):.55-.54*s(t,25.44,30);
      const D=t<25.44?20.3:18.8+1.25*s(t,25.44,30);
      target.set(0,5.08,0);
      camera.position.set(Math.sin(angle)*D,target.y+2.95,Math.cos(angle)*D);
    }
    camera.lookAt(target);
    focal=camera.position.distanceTo(target);
  }
  const shots=[
    [0,'01    /    AXES','Structure'],
    [6.6,'02    /    LEAF MESH','Canopy'],
    [12,'03    /    PETIOLE RESPONSE','Leaf contact'],
    [17,'04    /    MOVING SUPPORT','Test mass'],
    [21.8,'05    /    LOAD PATH','Bending stress'],
    [25.44,'06    /    ACER RUBRUM','Living Trees']
  ];
  function annotation(){
    const leaves=view.contact.blades;
    const a=leaves[pair.a],b=leaves[pair.b];
    const project=p=>{const q=p.clone().project(camera);return [(q.x+1)*W/2,(1-q.y)*H/2];};
    c.save();
    for(const [blade,color,label] of [[a,'#e6471a','A'],[b,'#046557','B']]){
      const [px,py]=project(blade.p);
      const [ox,oy]=project(blade.origin);
      const [tx,ty]=project(blade.p.clone().addScaledVector(blade.n,.062));
      c.strokeStyle=color;
      c.fillStyle=color;
      c.lineWidth=3;
      c.beginPath();c.arc(ox,oy,6,0,Math.PI*2);c.stroke();
      c.setLineDash([6,6]);c.beginPath();c.moveTo(ox,oy);c.lineTo(px,py);c.stroke();
      c.setLineDash([]);
      c.beginPath();c.arc(px,py,7,0,Math.PI*2);c.fill();
      c.beginPath();c.moveTo(px,py);c.lineTo(tx,ty);c.stroke();
      c.beginPath();c.arc(tx,ty,4,0,Math.PI*2);c.fill();
      const lx=blade===a?150:W-150;
      const ly=H*.43+(blade===a?-68:70);
      c.font='500 20px Menlo,monospace';
      c.textAlign=lx<W/2?'left':'right';
      const response=(blade.angle-blade.base)*180/Math.PI;
      c.fillText(label+'   '+(response>=0?'+':'')+response.toFixed(1)+'°',lx,ly);
      c.globalAlpha=.68;
      c.lineWidth=1.25;
      c.beginPath();c.moveTo(lx,ly+13);c.lineTo(lx+(lx<W/2?156:-156),ly+13);c.lineTo(px,py);c.stroke();
      c.globalAlpha=1;
    }
    c.restore();
  }
  function overlay(t) {
    const i=shots.filter(a=>a[0]<=t).length-1;
    const [at,tag,label]=shots[i];
    const end=shots[i+1]?.[0]||30;
    c.save();
    if(i===2&&pair){
      annotation();
      const g=c.createLinearGradient(0,870,0,H);
      g.addColorStop(0,'rgba(237,236,232,0)');
      g.addColorStop(1,'rgba(237,236,232,.98)');
      c.fillStyle=g;c.fillRect(0,870,W,210);
    }
    const fade=s(t,at,at+.25)*(1-s(t,end-.22,end));
    c.globalAlpha=fade;
    c.fillStyle='#436358';
    c.font='500 17px Menlo, monospace';
    c.fillText(tag,76,942);
    c.fillStyle='#1e2d28';c.font='normal 51px Georgia, serif';
    c.fillText(label,74,1000);
    c.font='500 18px Menlo, monospace';
    c.textAlign='right';
    const value=[
      sim.segmentCount.toLocaleString('en-US')+' segments   /   '+sim.height.toFixed(2)+' m',
      (100*sim.settings.foliage).toFixed(0)+'% leaf area   /   '+sim.leaves.toLocaleString('en-US')+' leaves',
      view.contact.corrected.toLocaleString('en-US')+' leaves adjusted   /   '+sim.speed.toFixed(1)+' m/s',
      '2.5 kg   /   '+(sim.contacts.impact>.01?'CONTACT':'0.78 m tether'),
      sim.speed.toFixed(1)+' m/s   /   '+(sim.baseStress/1e6).toFixed(2)+' MPa at base',
      sim.height.toFixed(2)+' m   /   '+sim.speed.toFixed(1)+' m/s'
    ][i];
    c.fillText(value,W-79,995);
    if(i===4) {
      const ramp=c.createLinearGradient(W-478,0,W-80,0);
      for(const [p,col] of [[0,'#234eff'],[.34,'#38ffdb'],[.62,'#ffe33a'],[1,'#ff351c']])ramp.addColorStop(p,col);
      c.fillStyle=ramp;c.fillRect(W-478,945,398,7);
      c.fillStyle='#253933';c.font='16px Menlo, monospace';
      c.fillText('20+ MPa',W-80,934);
      c.textAlign='left';c.fillText('0',W-478,934);
    }
    c.restore();
  }
  function renderAt(sec) {
    const f=clamp(Math.round(Number(sec)*30)||0,0,899);
    if(!sim||frame>f)init();
    while(frame<f)solve(++frame);
    const t=f/30;
    const stress=t>=21.8&&t<25.44;
    const isolate=t>=12&&t<17?pair:null;
    view.display({wire:t<9.65||t>=12&&t<14.4,contacts:t>=8.7&&t<9.65,
                  outline:false,isolate});
    view.update(stress);
    cameraAt(t);
    terrain(camera,sim);
    rig.update(sim,camera);
    if(t>=17&&t<21.8)lens(scene,camera,focal,3.5);
    else renderer.render(scene,camera);
    c.drawImage(renderer.domElement,0,0,W,H);
    overlay(t);
    return output;
  }
  window.renderAt=renderAt;
  renderAt(Number(params.get('t'))||0);
  window.ready=true;
}
