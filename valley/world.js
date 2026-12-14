import * as T from 'three';
import {ForestView} from 'living-forest';
import {landscape} from './landscape.js';
import {site,sun,mist,haze,bank} from './site.js';
import {rail} from './flight.js';
import {lens} from './lens.js';

export function world(canvas,count=10000){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(51,16/9,.02,950);
  const renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance',antialias:false});
  const {surface,forest,rocks}=site(count);
  const view=new ForestView(forest,{sun,mist,haze,specimenId:0,understory:{
    bounds:[-20,-58,38,16],count:38500,
    density:(x,z,y)=>y>.08&&bank(x,z)>.23?(.68+.31*Math.sin(2*x+z)):0
  }});
  scene.add(view.group);
  const valley=landscape(scene,surface,rocks,view);
  const post=lens(renderer,1920,1080);
  const fly=rail(view.landmarks(),surface);
  const gl=renderer.getContext();
  function resize(w,h){
    camera.aspect=w/h;camera.updateProjectionMatrix();
    renderer.setSize(w,h,false);post.resize(w,h);
  }
  function draw(seconds,flight=true){
    const pose=flight?fly(camera,seconds):undefined;
    valley.update(seconds,camera);
    view.update(camera,seconds);
    post.draw(scene,camera,pose);
    return pose;
  }
  function cast(x,y){
    const caster=new T.Raycaster();
    caster.setFromCamera(new T.Vector2(x,y),camera);
    const ground=caster.intersectObjects(valley.terrain,false)[0];
    const selected=view.pick(caster.ray,ground?.distance);
    const hit=selected||ground;
    if(!hit)return;
    const point=selected?.tree??hit.point;
    forest.gust(point.x,point.z,{strength:1.88,speed:22,range:128});
    return hit;
  }
  function dispose(){
    view.dispose();forest.dispose();valley.dispose();post.dispose();
    renderer.renderLists.dispose();renderer.dispose();
  }
  return {canvas,gl,camera,renderer,surface,forest,view,scene,fly,draw,cast,resize,dispose};
}
