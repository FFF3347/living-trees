// Replay the mechanical clock used for capture. Project leaf-bearing tips,
// before cutouts or occlusion. Also emit one stereo wind cue per film frame.
import {writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3,Quaternion} from 'three';
import {TreeSimulation} from 'living-forest';
import {portrait} from './portrait.mjs';
import {programme,stormOrder,routes,takeSeconds} from '../orbit.js';

const temp='/private/tmp/forest-qa';
mkdirSync(temp,{recursive:true});
const fps=60,width=3840,height=2160;
const cam=new PerspectiveCamera(30,width/height,.022,350);
const round=(k,v)=>typeof v==='number'?+v.toFixed(6):v;
const frames=[],results=[];
const squall=process.argv.includes('--storm');
const route=portrait?.route??(squall?routes.storm:routes.orbit);
const prefix=portrait?.score??(squall?'Squall':'Quartet');
const point=new Vector3(),eye=new Vector3(),q=new Quaternion();
for(const species of (portrait?.order??(squall?stormOrder:programme))){
  const tree=new TreeSimulation({species,...route.settings(new URLSearchParams(),species)});
  const warm=route.weather(tree,-138/fps);
  for(let i=0;i<138;i++)warm.advance(1/fps);
  const driver=route.weather(tree),spans=tree.nodes.filter(n=>n.leafCount>0);
  const tips=tree.nodes.filter(n=>n.order===4&&n.leafCount);
  const arms=tree.branches.filter(b=>b[0].order===1).map(b=>b.at(-1));
  const initial=tree.nodes.map(n=>n.end.clone());
  const travel=list=>list.reduce((d,n)=>Math.max(d,n.end.distanceTo(initial[n.id])),0);
  let take,lo=Infinity,hi=-Infinity,speeds=0;
  const swing=route===routes.orbit?null:tree.branches[0].at(-1);
  const footprint=point.clone();
  const pitch=(route.light.elevation??0)*Math.PI/180,bearing=(route.light.bearing??0)*Math.PI/180;
  const sun=new Vector3(Math.sin(bearing)*Math.cos(pitch),Math.sin(pitch),Math.cos(bearing)*Math.cos(pitch));
  for(let frame=0;frame<fps*(route.clip??route.seconds);frame++){
    driver.advance(1/fps);
    const pose=route.rail(cam,frame/fps,tree);
    const entry=frame===0||(route===routes.orbit&&frame%(fps*takeSeconds)===0);
    const delta=cam.position.clone().sub(pose.target);
    const yaw=Math.atan2(delta.x,delta.z)*180/Math.PI;
    if(entry){
      take={species,maxTip:0,maxArm:0,maxMoment:0,take:pose.take,leaves:tree.leaves,firstFrame:frames.length,fov:cam.fov,
        yawStart:yaw,yawEnd:yaw,minFocus:Infinity,maxFocus:0,minEyeToTip:Infinity,
        minSpeed:Infinity,maxSpeed:0,quietSeconds:0,minInFrame:Infinity,maxInFrame:0,
        maxCameraTranslation:0,maxCameraDegrees:0,arcLength:0,minPixelsPerMm:Infinity,maxPixelsPerMm:0};
      results.push(take);
    }else{
      const move=eye.distanceTo(cam.position),angle=q.angleTo(cam.quaternion)*180/Math.PI;
      take.maxCameraTranslation=Math.max(take.maxCameraTranslation,move);
      take.maxCameraDegrees=Math.max(take.maxCameraDegrees,angle);
      take.arcLength+=move;
    }
    eye.copy(cam.position);q.copy(cam.quaternion);
    const focal=height*.5/Math.tan(cam.fov*Math.PI/360);
    const pxPerMm=focal/(1000*pose.focus);
    let inFrame=0,top=0,side=0;
    for(const n of spans){
      take.minEyeToTip=Math.min(take.minEyeToTip,eye.distanceTo(n.end));
      point.copy(n.end).project(cam);
      top=Math.max(top,point.y);
      side=Math.max(side,Math.abs(point.x));
      if(Math.abs(point.x)<=1&&Math.abs(point.y)<=1&&Math.abs(point.z)<=1)inFrame+=n.leafCount;
    }
    if(swing){
      lo=Math.min(lo,swing.end.z);
      hi=Math.max(hi,swing.end.z);
      speeds+=tree.speed;
      take.trunkTravelZ=hi-lo;
      take.meanSpeed=speeds/(frame+1);
      const root=footprint.set(0,0,0).project(cam);
      take.margin=Math.min(take.margin??1,(1-top)/2,(1+root.y)/2,(1-side)/2);
      if(route.skyToggle){
        // Project the source at infinity. The crown may occlude the disk.
        point.copy(sun).transformDirection(cam.matrixWorldInverse).applyMatrix4(cam.projectionMatrix);
        const inside=Math.abs(point.x)<1&&Math.abs(point.y)<1;
        take.sunInFrame=(take.sunInFrame??0)+Number(inside);
        assert.ok(tree.settings.trunkFlex===1&&tree.speed>5&&tree.pulseSpeed===0);
      }
      if(route===routes.breeze){
        take.rootMargin=Math.min(take.rootMargin??1,(1+root.y)/2);
        assert.ok(take.rootMargin>.02&&tree.settings.trunkFlex===1&&tree.speed>5,species+' frame '+frame);
      }
      if(route===routes.gale)assert.ok(inFrame===tree.leaves&&take.margin>.025,species+' at '+frame+' '+take.margin);
    }
    take.yawEnd=yaw;
    take.maxTip=Math.max(take.maxTip,travel(tips));
    take.maxArm=Math.max(take.maxArm,travel(arms));
    take.maxMoment=Math.max(take.maxMoment,tree.rootMoment);
    if(squall&&frame===fps*route.seconds-1)take.finalArm=travel(arms);
    if(inFrame<take.minInFrame)take.thinnest=frame;
    take.minInFrame=Math.min(take.minInFrame,inFrame);
    take.maxInFrame=Math.max(take.maxInFrame,inFrame);
    take.minFocus=Math.min(take.minFocus,pose.focus);
    take.maxFocus=Math.max(take.maxFocus,pose.focus);
    take.minPixelsPerMm=Math.min(take.minPixelsPerMm,pxPerMm);
    take.maxPixelsPerMm=Math.max(take.maxPixelsPerMm,pxPerMm);
    take.minSpeed=Math.min(take.minSpeed,tree.speed);
    take.maxSpeed=Math.max(take.maxSpeed,tree.speed);
    if(tree.speed<4)take.quietSeconds+=1/fps;
    frames.push([tree.speed,Math.cos((tree.settings.heading+yaw)*Math.PI/180),pose.focus]);
  }
  console.log(species,frames.length,'wind cues');
}
writeFileSync(temp+'/'+prefix+'-motion.json',JSON.stringify(frames,round));
writeFileSync('evidence/'+prefix.toLowerCase()+'-paths.json',JSON.stringify({width,height,fps,frames:frames.length,shots:results},round,2)+'\n');
for(const s of results){
  assert.ok(s.minInFrame>0&&s.minEyeToTip>.65,s.species+' clearance');
  if(route.skyToggle)assert.ok(s.sunInFrame>fps*route.clip*.68&&s.minEyeToTip>1.5);
  assert.ok(s.maxCameraDegrees<(route.loop?.32:.2)&&s.maxCameraTranslation<.35,s.species+' discontinuity');
}
