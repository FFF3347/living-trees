import * as T from 'three';
import {leafTexture} from './leaf.js';
import {refinePair} from './lib/surface-audit.js';
import {contactStream} from './lib/leaf-stream.js';
import {placeLeaves} from './lib/leaf-layout.js';
import {rng, clamp} from './lib/tree.js';

const V=(...a)=>new T.Vector3(...a);
const TAU=2*Math.PI;
const fixed=V(0,1,0);
function canvas(size) {
  const c=document.createElement('canvas');
  c.width=c.height=size;
  const ctx=c.getContext('2d');
  const map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;
  return {ctx,map};
}

function barkTexture(kind) {
  const {ctx:c,map}=canvas(512), random=rng(134);
  const white=kind==='birch';
  c.fillStyle=white?'#dcd5be':'#644839';
  c.fillRect(0,0,512,512);
  // Continuous grain plus overlapping narrow crevices.
  for(let i=0;i<3100;i++){
    let x=random()*512, y=random()*512, w=.3+random()**3*5;
    const L=5+random()**2*(white?34:110);
    c.fillStyle=white?(random()<.08?'#32271e':'#887861'):(random()<.4?'#180f0b':'#c09b78');
    c.globalAlpha=white?.42:.14+random()*.44;
    for(const off of [0,-512]){
      c.beginPath();
      c.moveTo(x,y+off);
      if(white)c.lineTo(x+L,y+off+2);
      else c.bezierCurveTo(x+4,y+off+L*.35,x-5,y+off+L*.8,x,y+off+L);
      c.lineTo(x+w,y+off+w);
      c.closePath();c.fill();
    }
  }
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=4;
  return map;
}

// Two RGBA texels per segment. This same transform is used by the visible
// material and its shadow pass. Each ring at a shared joint has exactly one pose.
const poseShader=`
uniform highp sampler2D poseTable;
uniform float windClock;
uniform float windScale;
uniform float leafScale;
attribute float segment;
#ifndef TREE_LEAF
 uniform float axisId;
 attribute float woodAxis;
#endif
varying float vStress;
vec3 rotateQ(vec4 q,vec3 p){return p+2.*cross(q.xyz,cross(q.xyz,p)+q.w*p);}
#ifdef TREE_LEAF
 attribute vec3 baseOffset;
 attribute vec3 across;
 attribute vec3 forward;
 attribute vec3 tint;
 attribute vec2 tile;
 attribute vec2 hinge;
 attribute vec3 petiole;
 attribute float windTwist;
 varying float vHeat;
 varying vec2 vBlade;
 uniform vec2 isolate;
 varying vec3 vTint;
#endif
`;
const readPose=`
  int n=int(segment);
  ivec2 ij=ivec2((n%1024)*2,n/1024);
  vec4 anchor=texelFetch(poseTable,ij,0);
  vec4 quat=texelFetch(poseTable,ij+ivec2(1,0),0);
  vec2 props=texelFetch(extraTable,ivec2(n%1024,n/1024),0).rg;
  vStress=props.r;
  #ifdef TREE_LEAF
    float phase=dot(anchor.xyz,vec3(2.,1.5,3.))+45.*baseOffset.x;
    float flap=0.;
    float twist=windTwist;
    float curl=flap*windScale*position.y*position.y+position.x*position.y*twist;
    vec3 side=cross(across,forward)/max(.001,length(across));
    vec3 blade=forward*cos(hinge.x)+side*sin(hinge.x);
    side=side*cos(hinge.x)-forward*sin(hinge.x);
    vec3 local=baseOffset*props.g+(petiole*min(1.,position.y/.24)+across*position.x+blade*max(0.,position.y-.24)+
      side*(position.z+curl))*sqrt(max(anchor.w,0.))*leafScale;
    #ifdef USE_MAP
      vMapUv=(vMapUv+tile)*.5;
    #endif
    vTint=tint;
    vHeat=hinge.y;
    vBlade=uv;
    if(isolate.x>=0. && gl_InstanceID!=int(isolate.x) && gl_InstanceID!=int(isolate.y))local=vec3(0.);
  #else
    vec3 local=position*anchor.w;
  #endif
  vec3 transformed=anchor.xyz+rotateQ(quat,local);
  #ifdef TREE_LEAF
   transformed.y=max(transformed.y,.001);
  #else
   if(axisId>=0. && woodAxis!=axisId)transformed=vec3(0.);
  #endif
`;
function skin(material,uniforms,leaf,shadow=false) {
  material.defines={...(material.defines||{}),...(leaf?{TREE_LEAF:1}:{})};
  material.onBeforeCompile=s=>{
    Object.assign(s.uniforms,uniforms);
    s.vertexShader='uniform highp sampler2D extraTable;\n'+poseShader+s.vertexShader;
    s.vertexShader=s.vertexShader.replace('#include <beginnormal_vertex>','').replace('#include <morphinstance_vertex>', '#include <morphinstance_vertex>');
    s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',shadow?readPose:'');
    if(!shadow) {
      s.vertexShader=s.vertexShader.replace('#include <morphnormal_vertex>',readPose+`
        #ifdef TREE_LEAF
          vec3 objectNormal=normalize(rotateQ(quat,side+
            across*(-position.x*.74-position.y*twist)+
            forward*(.34*position.y-2.*position.y*flap*windScale)));
        #else
          vec3 objectNormal=rotateQ(quat,normal);
        #endif
        #include <morphnormal_vertex>`);
      s.fragmentShader=`varying float vStress;
        uniform float stressMode;
        uniform float macroExposure;
        uniform float wireMode;
        uniform float outlines;
        uniform float visualize;
        #ifdef TREE_LEAF
          varying vec3 vTint;
          varying float vHeat;
          varying vec2 vBlade;
        #endif
      `+s.fragmentShader;
      s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        #ifdef TREE_LEAF
         diffuseColor.rgb*=vTint;
        #endif`);
      s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
          #ifdef TREE_LEAF
           // Soft transmission approximation for sunlit translucent foliage.
           vec3 sunlight=normalize(mat3(viewMatrix)*vec3(-12.,14.,-7.));
           float thru=max(0.,-dot(normal,sunlight));
           float rim=pow(max(0.,dot(-sunlight,normalize(vViewPosition))),4.);
           float tissue=pow(clamp(sampledDiffuseColor.g,.02,1.),1.4);
           outgoingLight+=diffuseColor.rgb*vec3(1.14,1.02,.61)*
             (.29+thru*tissue*(.92+rim*2.65));
           outgoingLight*=macroExposure;
           if(wireMode>.5 || outlines>.5){
             vec2 dx=dFdx(vMapUv),dy=dFdy(vMapUv);
             float a=min(min(texture2D(map,vMapUv+dx).a,texture2D(map,vMapUv-dx).a),
                         min(texture2D(map,vMapUv+dy).a,texture2D(map,vMapUv-dy).a));
             float edge=1.-smoothstep(.23,.53,a);
             if(wireMode>.5){
               vec2 uv=vBlade-.5;
               float v=(uv.y-abs(uv.x)*.67)*8.;
               float g=abs(fract(v)-.5);
               float pixel=clamp(fwidth(v),.006,.57);
               float rib=1.-smoothstep(.0,pixel,g);
               float stem=1.-smoothstep(.001,fwidth(vBlade.x)*1.5+.001,abs(uv.x));
               float ink=max(stem,max(rib,edge));
               if(ink<.29)discard;
               outgoingLight=mix(vec3(.19,.42,.43),vec3(.014,.072,.084),edge);
             }else{
               outgoingLight=mix(outgoingLight,vec3(.002),edge);
             }
           }
           if(visualize>.5 && vHeat>.01){
              outgoingLight=mix(outgoingLight,vec3(1.,.034,.009),.5+vHeat*.47);
           }
          #else
           if(wireMode>.5)outgoingLight=vec3(.041,.081,.087);
          #endif
          if(stressMode>.5){
            float x=clamp(vStress,0.,1.);
            vec3 cold=mix(vec3(.015,.08,.42),vec3(.035,.95,.72),smoothstep(0.,.34,x));
            vec3 warm=mix(vec3(1.,.82,.045),vec3(1.,.018,.01),smoothstep(.62,1.,x));
            outgoingLight=mix(cold,warm,smoothstep(.34,.62,x))*(.85+.15*normal.y);
          }
          #include <opaque_fragment>`);
    }
  };
  material.customProgramCacheKey=()=> 'tree-'+leaf+'-'+shadow;
  return material;
}
function meshOf(g,material,uniforms,leaf=false) {
  const m=new T.Mesh(g,skin(material,uniforms,leaf));
  m.customDepthMaterial=skin(new T.MeshDepthMaterial({
    depthPacking:T.RGBADepthPacking,side:T.DoubleSide,alphaTest:material.alphaTest,map:leaf?material.map:null
  }),uniforms,leaf,true);
  m.frustumCulled=false;
  m.castShadow=m.receiveShadow=true;
  return m;
}

function wood(sim,uniforms) {
  const position=[],normal=[],uv=[],segment=[],index=[],woodAxis=[];
  let axisId=-1;
  function ring(dir,n,segments,r,v,xAxis,offset=V(),foot=false) {
    const start=segment.length;
    xAxis.addScaledVector(dir,-xAxis.dot(dir)).normalize();
    const yAxis=V().crossVectors(dir,xAxis);
    for(let j=0;j<=segments;j++) {
      const a=TAU*j/segments;
      let bulge=1+(segments>6?.046:.012)*Math.sin(a*5+v*.27);
      if(foot)bulge*=1.52+.27*Math.sin(a*7);
      let d=xAxis.clone().multiplyScalar(Math.cos(a)).addScaledVector(yAxis,Math.sin(a));
      normal.push(d.x,d.y,d.z);
      d.multiplyScalar(r*bulge).add(offset);
      position.push(d.x,d.y,d.z);
      segment.push(n?n.id+1:0);
      woodAxis.push(axisId);
      uv.push(j/segments*Math.max(.12,r*7),v);
    }
    return start;
  }
  function bridge(a,b,sides){
    for(let j=0;j<sides;j++)index.push(a+j,a+j+1,b+j+1, a+j,b+j+1,b+j);
  }
  for(const chain of sim.branches) {
    axisId=chain[0].branch;
    const a=chain[0], sides=[23,13,8,5,4][a.order];
    const x=V(1,0,0).cross(a.dir).normalize();
    let v=0;
    let prev=ring(a.dir,a.parent,sides,a.r0,0,x,V(),!a.parent);
    for(let i=0;i<chain.length;i++){
      const n=chain[i],axis=chain[i+1]?n.dir.clone().add(chain[i+1].dir).normalize():n.dir;
      v+=n.fullLength;
      const curr=ring(axis,n,sides,n.r1,v,x);
      bridge(prev,curr,sides);
      prev=curr;
    }
  }
  axisId=-1;
  const random=rng(sim.seed),r=sim.nodes[0].r0;
  for(let j=0;j<12;j++){
    const a=TAU*j/12+random()*.21;
    const axis=V(Math.cos(a),-.24,Math.sin(a)).normalize();
    const x=V().crossVectors(fixed,axis).normalize();
    let last;
    for(let k=0;k<5;k++){
      const center=V().copy(axis).multiplyScalar((.31*k+.22)*(1+.3*random())).addScaledVector(x,(random()-.5)*k*.12);
      center.y=.25/(k+1)-.068*k-.058*random();
      const point=ring(axis,null,9,r*(.72-k*.157),k*.35,x,center);
      if(k)bridge(last,point,9);
      last=point;
    }
  }
  const g=new T.BufferGeometry();
  for(const [name,array,width] of [['position',position,3],['normal',normal,3],['segment',segment,1],['woodAxis',woodAxis,1],['uv',uv,2]])
    g.setAttribute(name,new T.Float32BufferAttribute(array,width));
  g.setIndex(index);
  const map=barkTexture(sim.species);
  return meshOf(g,new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.055,roughness:.96,side:T.DoubleSide}),uniforms);
}

function foliage(sim,uniforms) {
  const g=new T.InstancedBufferGeometry();
  // Folded lamina with a flexible petiole and two independent blade halves.
  const vertices=[],uv=[],indices=[];
  for(const y of [0,.24,.62,1])for(const x of [-.5,0,.5]){
    vertices.push(x,y,(Math.abs(x)*.23-.16*y)*y);
    uv.push(x+.5,y);
  }
  for(let j=0;j<3;j++)for(let k=0;k<2;k++){
    const i=j*3+k;
    indices.push(i,i+1,i+3,i+1,i+4,i+3);
  }
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('normal',new T.Float32BufferAttribute(Array.from({length:12},()=>[0,0,1]).flat(),3));
  g.setIndex(indices);
  placeLeaves(sim,g);
  return meshOf(g,new T.MeshLambertMaterial({map:leafTexture(sim.species),side:T.DoubleSide,alphaTest:.37,alphaToCoverage:true}),uniforms,true);
}

function table(columns,rows) {
  const t=new T.DataTexture(new Float32Array(columns*rows*4),columns,rows,T.RGBAFormat,T.FloatType);
  t.needsUpdate=true;
  return t;
}
export function treeView(sim,{stream=false}={}) {
  const rows=Math.ceil((sim.nodes.length+1)/1024);
  const pose=table(2048,rows),extra=table(1024,rows);
  pose.image.data[7]=1;
  const uniforms={poseTable:{value:pose},extraTable:{value:extra},windClock:{value:0},windScale:{value:1},stressMode:{value:0},leafScale:{value:1},
    macroExposure:{value:1},axisId:{value:-1},wireMode:{value:0},outlines:{value:0},visualize:{value:0},isolate:{value:new T.Vector2(-1,-1)}};
  const group=new T.Group();
  const trunk=wood(sim,uniforms),leaves=foliage(sim,uniforms);
  group.add(trunk,leaves);
  leaves.material.alphaToCoverage=false;
  const contact=leaves.geometry.userData.contact;
  let lastTime=-100,lastSettings=null,bridge=null,detail=null;
  function display({wire=false,outline=false,contacts=false,isolate=null,macro=false}={}) {
    uniforms.macroExposure.value=macro ? .31 : 1;
    detail=isolate;
    if(detail&&bridge){
      contact.refreshBlade(sim,detail.a);
      contact.refreshBlade(sim,detail.b);
    }
    if(detail&&lastTime===sim.time)refinePair(sim,leaves.geometry,detail);
    uniforms.wireMode.value=wire?1:0;
    uniforms.outlines.value=outline?1:0;
    uniforms.visualize.value=contacts?1:0;
    uniforms.isolate.value.set(isolate?.a??-1,isolate?.b??-1);
    uniforms.axisId.value=isolate?sim.nodes[contact.blades[isolate.a].node].branch:-1;
    trunk.material.wireframe=wire&&!isolate;
    leaves.castShadow=trunk.castShadow=!wire;
  }
  function update(stress=false) {
    if(lastTime!==sim.time||lastSettings!==sim.settings){
      if(bridge)bridge.update(sim,detail);else contact.update(sim);
      if(detail)refinePair(sim,leaves.geometry,detail);
      leaves.geometry.attributes.hinge.needsUpdate=true;
      leaves.geometry.attributes.windTwist.needsUpdate=true;
      lastTime=sim.time;
      lastSettings=sim.settings;
    }
    const p=pose.image.data,q=extra.image.data;
    p[3]=sim.nodes[0].thickness;
    q[0]=sim.baseStress/20e6;
    for(const n of sim.nodes){
      const i=(n.id+1)*8;
      n.end.toArray(p,i);
      p[i+3]=n.thickness;
      n.frame.toArray(p,i+4);
      q[i/2]=n.stress/20e6;
      q[i/2+1]=n.length/n.fullLength;
    }
    pose.needsUpdate=extra.needsUpdate=true;
    uniforms.windClock.value=sim.time;
    uniforms.windScale.value=Math.min(2,sim.speed/8);
    uniforms.leafScale.value=Math.sqrt(sim.settings.foliage);
    uniforms.stressMode.value=stress?1:0;
    leaves.visible=!stress&&sim.settings.foliage>0;
  }
  update();
  if(stream)bridge=contactStream(sim,leaves.geometry,contact);
  return {group,update,display,contact,leafGeometry:leaves.geometry,focus:leaves.geometry.userData.focus,dispose(){
    bridge?.dispose();
    group.removeFromParent();
    for(const m of group.children){
      m.geometry.dispose();
      m.material.map.dispose();
      m.material.dispose();
      m.customDepthMaterial.dispose();
    }
    pose.dispose();
    extra.dispose();
  }};
}
