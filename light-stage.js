import * as T from 'three';
import {breezeOrder,breeze} from './breeze.js';
import {orbitRoute} from './orbit.js';
import {canopyLight,canopyShot} from './crosswind.js';
import {lightPanel} from './light-panel.js';
import {forestLight,lightingPresets,lightRanges,Terrain,terrainGeometry} from './forest/index.js';

// Keep the museum floor out of the public lighting rig. A host can light
// its own terrain or render a transparent background without this receiver.
function hillside(rig,plain){
  // The tile boundaries at x=2.75 and z=1 pass under the low willow.
  const surface=new Terrain({bounds:[-13.25,-15,18.75,17],columns:128,tileSize:32,
    height:(x,z)=>.25*x+.05*Math.sin(4*z)});
  const material=new T.MeshStandardMaterial({color:0x706353,roughness:.96});
  rig.applyTo(material);
  const floor=new T.Group();
  for(const tile of surface.tiles){
    const mesh=new T.Mesh(terrainGeometry(tile),material);
    mesh.receiveShadow=true;
    floor.add(mesh);
  }
  for(const o of plain.children)if(o.isMesh)o.visible=false;
  return {surface,floor,update(){},dispose(){
    for(const mesh of floor.children)mesh.geometry.dispose();
    material.dispose();
  }};
}
function receiver(rig){
  const contact={value:null},scale={value:1};
  const floor=new T.Mesh(new T.PlaneGeometry(128,128).rotateX(-Math.PI/2),
    new T.MeshStandardMaterial({color:0x64594a,roughness:.96}));
  floor.position.y=-.002;
  floor.receiveShadow=true;
  floor.material.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{rootContact:contact,stemScale:scale});
    s.vertexShader='varying vec2 floorXZ;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nfloorXZ=position.xz;');
    s.fragmentShader='varying vec2 floorXZ; uniform sampler2D rootContact; uniform float stemScale;\n'+s.fragmentShader
      .replace('#include <opaque_fragment>',`
        float shade=texture2D(rootContact,.5+floorXZ/max(.01,stemScale*4.)).r;
        float r=length(floorXZ);
        outgoingLight*=(1.-.986*shade)*(1.-.59*exp(-.38*r*r));
        #include <opaque_fragment>`)
      .replace('#include <dithering_fragment>',`
        vec3 ray=normalize(-vViewPosition*mat3(viewMatrix));
        vec3 horizon=lfAir(vec3(0.),ray,23.,true);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,horizon,smoothstep(2.1,22.,r));
        #include <dithering_fragment>`);
  };
  rig.applyTo(floor.material);
  return {floor,dispose(){floor.geometry.dispose();floor.material.dispose();},update(sim,view){
    contact.value=view.rootContact;
    scale.value=sim.nodes[0].thickness;
  }};
}

export function lightStage({scene,stage,small,branches,params,camera,canvas,clouds}){
  const plain=new T.Group();
  const original=stage(plain,small,branches);
  scene.background=plain.background;
  const selected=params.get('lighting'),route=orbitRoute(params);
  const initial=Object.hasOwn(lightingPresets,selected)?selected:branches?'dawn':'gold';
  const filming=params.get('qa')==='film'||params.get('qa')==='sample';
  const detailed=filming&&(route||['leaves','canopy'].includes(params.get('flight')));
  const options={...route?.air,clouds,lighting:initial,resolution:small?1024:detailed?4096:2048};
  if(!selected&&route)Object.assign(options,route.light);
  else if(!selected&&canopyShot(params))Object.assign(options,canopyLight);
  else if(!selected&&(!params.has('flight')||params.get('flight')==='leaves')&&!params.has('ground')){
    Object.assign(options,{elevation:66,bearing:-98,exposure:-.6});
  }
  for(const key of Object.keys(lightRanges))if(params.has(key)&&Number.isFinite(+params.get(key))){
    options[key]=Number(params.get(key));
  }
  const rig=forestLight(options);
  const graded=params.has('slope')&&(params.get('flight')==='leaves'||!params.has('flight'));
  const ground=graded?hillside(rig,plain):receiver(rig);
  scene.add(plain,rig.group,ground.floor);
  function enable(flag){
    rig.enabled=flag;
    ground.floor.visible=flag||graded;
    plain.visible=!flag;
    document.documentElement.classList.toggle('sky-active',flag);
  }
  enable(selected?selected!=='studio':!!route||params.get('flight')==='canopy'||
    !params.has('qa')&&(branches||params.get('flight')==='leaves'||!params.has('flight')));
  const close=lightPanel({rig,enable,params,canvas,camera});
  const terrain=(camera,sim,view,airTime)=>{
    if(rig.cloudy||options.pollen)rig.setTime(airTime??route?.skyTime?.(sim)??
      (sim.time+(route?.name==='sunlit'?breezeOrder.indexOf(sim.species)*breeze.clip:0)));
    if(rig.enabled)ground.update(sim,view);
    else original(camera,sim,view);
  };
  terrain.lighting=rig;
  terrain.surface=ground.surface;
  terrain.dispose=()=>{
    close();
    rig.dispose();
    ground.dispose();
    ground.floor.removeFromParent();
    plain.traverse(obj=>{
      obj.shadow?.dispose();
      obj.geometry?.dispose();
      obj.material?.dispose();
    });
    plain.removeFromParent();
  };
  return terrain;
}
