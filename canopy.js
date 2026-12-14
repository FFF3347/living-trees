import {crownMotion} from './forest/crown.js';
import {assignSpecimens} from './forest/branch.js';
import {anatomyLight,anatomyMask} from './forest/anatomy.js';
import {bladeGroundGLSL} from './forest/blade-ground.js';
import {groundUniforms,surfaceGLSL} from './forest/ground-gpu.js';
import {barkMaterial,barkVertex,barkPose,shadeBark} from './forest/bark.js';
import {axisGrowth} from './forest/axis-growth.js';
import {limbMesh,bindPetioles} from './forest/limbs.js';
import {stemMesh,rootShell,stemSides,rootContact} from './forest/stem.js';
import {engrave} from './forest/relief.js';
import * as T from 'three';
import {leafTexture} from './leaf.js';
import {refinePair} from './lib/surface-audit.js';
import {contactStream,sampledContacts} from './lib/leaf-stream.js';
import {placeLeaves} from './lib/leaf-layout.js';

const V=(...a)=>new T.Vector3(...a);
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
 #ifdef TREE_TWIG
   attribute vec2 ageShade;
   varying vec2 vAgeShade;
 #endif
#endif
varying float vStress;
vec3 rotateQ(vec4 q,vec3 p){return p+2.*cross(q.xyz,cross(q.xyz,p)+q.w*p);}
#ifdef TREE_LEAF
 attribute vec3 baseOffset;
 attribute vec3 across;
 attribute vec3 forward;
 attribute vec3 tint;
 attribute vec3 woodJoin;
 attribute vec3 woodRadial;
 #ifdef TREE_MAPLE
   attribute float folio;
   varying vec2 vAutumn;
 #else
   attribute vec2 tile;
 #endif
 attribute vec2 hinge;
 attribute vec3 petiole;
 attribute float windTwist;
 #ifdef TREE_STUDY
   attribute float curvature;
   attribute float sourceId;
 #endif
 varying float vHeat;
 varying vec2 vBlade;
 uniform vec2 isolate;
 uniform vec2 inspection;
 varying float vInspection;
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
    float specimenId=float(gl_InstanceID);
    float flexSlope=0.;
    float curl=flap*windScale*position.y*position.y+position.x*position.y*twist;
    #ifdef TREE_STUDY
      specimenId=sourceId;
      flexSlope=curvature*max(0.,position.y-.24);
      curl+=.5*flexSlope*max(0.,position.y-.24);
    #endif
    vec3 side=cross(across,forward)/max(.001,length(across));
    vec3 blade=forward*cos(hinge.x)+side*sin(hinge.x);
    side=side*cos(hinge.x)-forward*sin(hinge.x);
    vec3 local=baseOffset*props.g+(petiole*min(1.,position.y/.24)+across*position.x+blade*max(0.,position.y-.24)+
      side*(position.z+curl))*sqrt(max(anchor.w,0.))*leafScale;
    if(position.y==0.)local+=woodJoin*anchor.w-woodRadial*props.g;
    #ifdef USE_MAP
      #ifdef TREE_MAPLE
        vMapUv=(vMapUv+vec2(mod(folio,4.),3.-floor(folio*.25)))*.25;
        float seed=fract(specimenId*.618034);
        vAutumn=vec2(seed,fract(seed*73.734+folio*.173));
      #else
        vMapUv=(vMapUv+tile)*.5;
      #endif
    #endif
    #ifdef USE_BUMPMAP
      vBumpMapUv=vMapUv;
    #endif
    vTint=tint;
    vHeat=hinge.y;
    vInspection=gl_InstanceID==int(inspection.x)?inspection.y:-1.;
    vBlade=uv;
    if(isolate.x>=0. && gl_InstanceID!=int(isolate.x) && gl_InstanceID!=int(isolate.y))local=vec3(0.);
  #else
    #ifdef TREE_TWIG
      ${barkPose}
    #else
      vec3 local=position*anchor.w;
    #endif
  #endif
  vec3 transformed=anchor.xyz+rotateQ(quat,local);
  #ifdef TREE_LEAF
   transformed=supportBlade(anchor.xyz+rotateQ(quat,baseOffset*props.g),transformed);
  #else
   if(axisId>=0. && woodAxis!=axisId)transformed=vec3(0.);
  #endif
`;
function skin(material,uniforms,leaf,shadow=false) {
  material.defines={...(material.defines||{}),...(leaf?{TREE_LEAF:1}:{})};
  if(!leaf)material.defines.TREE_TWIG=1;
  if(leaf&&uniforms.isMaple)material.defines.TREE_MAPLE=1;
  if(leaf&&uniforms.isStudy)material.defines.TREE_STUDY=1;
  const terrain=leaf && !!uniforms.elevations;
  const ground=terrain?'#define BLADE_TERRAIN\n'+surfaceGLSL:'float floorHeight(vec2 p,float h){return h;}';
  const skinPose=readPose;
  material.onBeforeCompile=s=>{
    Object.assign(s.uniforms,uniforms);
    s.vertexShader='uniform highp sampler2D extraTable;\n'+(leaf?ground+bladeGroundGLSL:'')+poseShader+(!leaf?barkVertex:'')+s.vertexShader;
    s.vertexShader=s.vertexShader.replace('#include <beginnormal_vertex>','').replace('#include <morphinstance_vertex>', '#include <morphinstance_vertex>');
    s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',shadow?skinPose:'');
    if(leaf){
      // Keep anisotropic taps at the unused top row from picking up the
      // next tile's petiole. Every original blade has a clear first row.
      if(shadow)s.fragmentShader='varying vec2 vBlade;\n'+s.fragmentShader;
      s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',
        '#include <map_fragment>\nif(vBlade.y > 1.-1./1024.) discard;'+(shadow?'':anatomyMask));
    }
    if(!shadow) {
      s.vertexShader=s.vertexShader.replace('#include <morphnormal_vertex>',skinPose+`
        #ifdef TREE_LEAF
          vec3 objectNormal=normalize(rotateQ(quat,side+
            across*(-position.x*.74-position.y*twist)+
            forward*(.34*position.y-2.*position.y*flap*windScale-flexSlope)));
        #else
          vec3 objectNormal=rotateQ(quat,normal);
        #endif
        #include <morphnormal_vertex>`);
      s.fragmentShader=`varying float vStress;
        #ifdef TREE_TWIG
          varying vec2 vAgeShade;
        #endif
        uniform float stressMode;
        uniform float macroExposure;
        uniform float wireMode;
        uniform float outlines;
        uniform float visualize;
        #ifdef TREE_LEAF
          #ifdef TREE_MAPLE
            varying vec2 vAutumn;
          #endif
          varying vec3 vTint;
          varying float vHeat;
          varying float vInspection;
          varying vec2 vBlade;
        #endif
      `+s.fragmentShader;
      s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        #ifdef TREE_LEAF
         // The atlas stores relief, pigment, vein thickness and coverage.
         float vein=sampledDiffuseColor.b;
         float pigment=sampledDiffuseColor.g-.5;
         float stalk=(1.-smoothstep(.19,.23,vBlade.y))*
           (1.-smoothstep(.012,.021,abs(vBlade.x-.5)));
         vec3 leaf=vTint*max(vec3(.11),vec3(.94,.88,.74)+vec3(.78,1.45,.94)*pigment);
         float gold=clamp((vTint.r-vTint.g)*3.,0.,1.);
         vec3 sap=mix(vec3(.65,.79,.24),vec3(1.2,.69+.36*vTint.g,.23),gold);
         #ifdef TREE_MAPLE
           // Anthocyanin advancing from the margins, with pockets of
           // persisting chlorophyll. The fields rotate between specimens.
           vec2 axis=vec2(sin(vAutumn.x*6.28),cos(vAutumn.x*6.28));
           float margin=length((vBlade-vec2(.50,.39))*vec2(1.17,.93));
           float age=margin+dot(vBlade-.5,axis)*.36-.66*pigment;
           float blush=smoothstep(.30,.68,age+.47*(vAutumn.y-.5));
           float intensity=max(vTint.r,.11);
           leaf=mix(leaf,vec3(.77,.042,.009)*intensity,blush*.83);
           float green=smoothstep(.75,.98,vAutumn.y)*smoothstep(.12,.49,.47-age+.22*pigment);
           leaf=mix(leaf,vec3(.24,.32,.028)*intensity,green*.88);
           leaf*=1.-.68*(1.-smoothstep(-.42,-.20,pigment));
           if(!gl_FrontFacing)leaf=leaf*vec3(.96,1.06,1.14)+vec3(.034,.015,.006)*intensity;
           sap=mix(sap,vec3(1.07,.39,.10),blush*.71);
         #endif
         vec3 tissueTint=mix(leaf,sap*(.28+1.03*max(vTint.r,vTint.g)),vein*.79);
         vec3 stalkTint=mix(vec3(.115,.031,.009),vec3(.76,.37,.076),sampledDiffuseColor.g);
         diffuseColor.rgb=mix(tissueTint,stalkTint,stalk);
        #endif`);
      if(!leaf)shadeBark(s);
      s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
          #ifdef TREE_LEAF
           // Thinner tissue passes more light than a rib or petiole. The
           // waxy surface catches a small, view-dependent highlight.
           vec3 sunlight=normalize(mat3(viewMatrix)*vec3(-12.,14.,-7.));
           #ifdef FOREST_AIR
             if(lfEnabled)sunlight=mat3(viewMatrix)*lfSun;
           #endif
           vec3 eye=normalize(vViewPosition);
           float thru=max(0.,-dot(normal,sunlight));
           float rim=pow(max(0.,dot(-sunlight,eye)),4.);
           float tissue=clamp(.82+pigment*.92-.16*vein-.54*stalk,.12,1.);
           vec3 reflection=reflect(-sunlight,normal);
           float sheen=pow(max(0.,dot(reflection,eye)),11.)*max(0.,dot(normal,sunlight));
           #ifdef FOREST_AIR
           if(lfEnabled){
             float openSun=1.;
             #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS>0
               vec3 p=vDirectionalShadowCoord[0].xyz;
               if(all(greaterThan(p,vec3(0.)))&&all(lessThan(p,vec3(1.)))){
                 // Filter the transmitted beam over the same shadow texels
                 // as diffuse light. A single tap made blocky moving shadows
                 // several millimetres wide in backlit close-ups.
                 openSun=getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,
                   1.,-.00019,1.,vDirectionalShadowCoord[0]);
               }
             #endif
             vec3 beam=lfDirect*mix(.045,1.,openSun);
             outgoingLight+=beam*(diffuseColor.rgb*thru*tissue*(.44+.93*rim)+.051*sheen);
             #ifdef LF_BACKLIGHT
               // Thin laminae turn translucent as the wind rolls the blade.
               // The midrib and secondary veins keep their denser silhouette.
               float thin=(1.-vein)*(1.-stalk)*tissue;
               outgoingLight+=beam*diffuseColor.rgb*thin*thru*rim*rim*.48;
             #endif
             outgoingLight+=diffuseColor.rgb*lfHorizon*.093*lfScatter*tissue;
             outgoingLight*=mix(1.,macroExposure,.36);
           }else
           #endif
           {
             outgoingLight+=diffuseColor.rgb*vec3(1.10,1.02,.68)*
               (.23+thru*tissue*(.96+rim*2.45));
             outgoingLight+=vec3(.075,.071,.057)*sheen;
             outgoingLight*=macroExposure;
             vec3 shoulder=max(vec3(0.),outgoingLight-.63);
             outgoingLight=min(outgoingLight,vec3(.63))+.37*(1.-exp(-shoulder/.37));
           }
           ${anatomyLight}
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
  material.customProgramCacheKey=()=> 'tree-'+leaf+'-'+shadow+'-'+terrain+'-'+!!uniforms.isMaple+'-'+!!uniforms.isStudy;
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

// The root joint is scaled in the vertex shader. Sample at the scaled
// radius, then store the inverse-scaled positions in the original buffer.
function shapedRoots(sim,scale,stemNormals){
  const mesh=rootShell(sim,scale);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(mesh.positions,3));
  g.setIndex(mesh.indices);
  g.computeVertexNormals();
  mesh.normals=g.attributes.normal.array;
  {
    const width=2*stemSides+1;
    mesh.normals.set(stemNormals.slice(0,3*(stemSides+1)));
    for(let i=stemSides+1;i<mesh.shade.length;i+=width){
      const first=3*i,last=first+3*(width-1);
      const smooth=V().fromArray(mesh.normals,first).add(V().fromArray(mesh.normals,last)).normalize();
      smooth.toArray(mesh.normals,first);
      smooth.toArray(mesh.normals,last);
    }
  }
  g.dispose();
  return mesh;
}
function fitRoots(g,sim){
  const scale=sim.nodes[0].thickness;
  if(!sim.surface||scale===g.userData.rootScale||!scale)return;
  const mesh=shapedRoots(sim,scale,g.attributes.normal.array);
  if(g.userData.rootOffsets){
    engrave(mesh.positions,mesh.normals,g.userData.rootOffsets);
    // The top ring is shared with the shaft, even on a grade.
    const start=g.attributes.position.array.subarray(0,3*(stemSides+1));
    for(let i=0;i<start.length;i++)mesh.positions[i]=start[i];
  }
  for(const [name,array] of [['position',mesh.positions],['normal',mesh.normals],['uv',mesh.uv]]){
    const attr=g.attributes[name],offset=g.userData.rootBase*attr.itemSize;
    attr.array.set(array,offset);
    attr.clearUpdateRanges();
    attr.addUpdateRange(offset,array.length);
    attr.needsUpdate=true;
  }
  g.userData.rootScale=scale;
}

function wood(sim,uniforms,study,growth) {
  const position=[],normal=[],uv=[],segment=[],index=[],woodAxis=[],ageShade=[],barkSkin=[];
  const buffers={position,normal,uv,index,segment,woodAxis,ageShade,barkSkin};
  const shaft=study?null:stemMesh(sim,buffers,growth);
  const limbs=limbMesh(sim,buffers,growth,study,shaft);
  const base=segment.length;
  if(!study){
    const m=shapedRoots(sim,sim.nodes[0].thickness||1,normal);
    for(const v of m.positions)position.push(v);
    for(const v of m.uv)uv.push(v);
    for(const v of m.normals)normal.push(v);
    for(const id of m.indices)index.push(base+id);
    for(let j=0;j<m.shade.length;j++){
      segment.push(0);
      woodAxis.push(-1);
      ageShade.push(1,m.shade[j]);
      barkSkin.push(0,m.strength[j]);
    }
  }
  const g=new T.BufferGeometry();
  for(const [name,array,width] of [['position',position,3],['normal',normal,3],['segment',segment,1],['woodAxis',woodAxis,1],['uv',uv,2]])
    g.setAttribute(name,new T.Float32BufferAttribute(array,width));
  g.setIndex(index);
  if(!study)Object.assign(g.userData,{rootBase:base,rootScale:sim.nodes[0].thickness});
  g.setAttribute('ageShade',new T.Float32BufferAttribute(ageShade,2));
  const graft=new Float32Array(3*segment.length);
  const {first,grafts,joints,stats}=limbs;
  for(let k=0;k<grafts.length;k+=4){
    const j=3*grafts[k];
    graft[j]=grafts[k+1];graft[j+1]=grafts[k+2];graft[j+2]=grafts[k+3];
  }
  g.setAttribute('graft',new T.BufferAttribute(graft,3));
  const weights=new Float32Array(3*segment.length);
  for(let j=0;j<segment.length;j++)weights[3*j]=barkSkin[2*j];
  for(let k=0;k<joints.length;k+=2){
    const j=3*(first+k/2);
    weights[j+1]=joints[k];weights[j+2]=joints[k+1];
  }
  g.setAttribute('jointWeight',new T.BufferAttribute(weights,3));
  g.userData.limbs=stats;
  const {material,ready}=barkMaterial(uniforms,g,barkSkin,shaft,limbs,sim.species);
  const mesh=meshOf(g,material,uniforms);
  mesh.userData.ready=ready;
  return mesh;
}

function foliage(sim,uniforms,study,growth) {
  const g=study?.geometry??new T.InstancedBufferGeometry();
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
  if(!study){
    placeLeaves(sim,g);
    assignSpecimens(sim,g);
  }
  bindPetioles(g,growth);
  const map=leafTexture(sim.species);
  return meshOf(g,new T.MeshLambertMaterial({map,bumpMap:map,bumpScale:.93,side:T.DoubleSide,alphaTest:.37}),uniforms,true);
}

function table(columns,rows) {
  const t=new T.DataTexture(new Float32Array(columns*rows*4),columns,rows,T.RGBAFormat,T.FloatType);
  t.needsUpdate=true;
  return t;
}
export function treeView(sim,{stream=false,study=null,crown=false,lighting=null}={}) {
  if(crown&&study)throw Error('Choose the whole crown or a branch study');
  if(crown){
    const {budget=72,friction=.42}=crown;
    if(!Number.isInteger(budget)||budget<2||!Number.isFinite(friction)||friction<0)throw RangeError('Invalid crown budget or friction');
  }
  if(study&&study.tree!==sim)throw new TypeError('The branch belongs to another simulation');
  if(study&&stream)throw new TypeError('Branch contacts run synchronously');
  const rows=Math.ceil((sim.nodes.length+1)/1024);
  const pose=table(2048,rows),extra=table(1024,rows);
  pose.image.data[7]=1;
  const uniforms={...(sim.surface?.tiles?groundUniforms(sim.surface):{}),poseTable:{value:pose},extraTable:{value:extra},windClock:{value:0},windScale:{value:1},stressMode:{value:0},leafScale:{value:1},
    inspection:{value:new T.Vector2(-1,-1)},macroExposure:{value:1},axisId:{value:-1},wireMode:{value:0},outlines:{value:0},visualize:{value:0},isolate:{value:new T.Vector2(-1,-1)}};
  const group=new T.Group();
  if(sim.species==='maple')uniforms.isMaple={value:true};
  if(study||crown)uniforms.isStudy={value:true};
  const growth=axisGrowth(sim);
  const trunk=wood(sim,uniforms,study,growth),leaves=foliage(sim,uniforms,study,growth);
  if(sim.origin)group.position.copy(sim.origin);
  group.add(trunk,leaves);
  lighting?.applyTo(trunk.material);
  lighting?.applyTo(leaves.material);
  leaves.material.alphaToCoverage=false;
  const contact=leaves.geometry.userData.contact;
  const motion=crown?crownMotion(sim,leaves.geometry,crown):null;
  let lastTime=-100,lastSettings=null,bridge=null,detail=null,disposed=false;
  let bare=false;
  function display({anatomy=null,wire=false,outline=false,contacts=false,isolate=null,macro=false,clay=false,bare:unleafed=false}={}) {
    bare=unleafed;
    leaves.visible=!bare&&!uniforms.stressMode.value&&sim.settings.foliage>0;
    if(uniforms.barkClay)uniforms.barkClay.value=clay?1:0;
    uniforms.inspection.value.set(anatomy?.index??-1,anatomy?.progress??-1);
    uniforms.macroExposure.value=1-.69*Number(macro);
    detail=isolate;
    if(detail&&bridge){
      contact.refreshBlade(sim,detail.a);
      contact.refreshBlade(sim,detail.b);
    }
    if(!study&&detail&&lastTime===sim.time)refinePair(sim,leaves.geometry,detail);
    uniforms.wireMode.value=wire?1:0;
    uniforms.outlines.value=outline?1:0;
    uniforms.visualize.value=contacts?1:0;
    uniforms.isolate.value.set(isolate?.a??-1,isolate?.b??-1);
    uniforms.axisId.value=isolate?sim.nodes[contact.blades[isolate.a].node].branch:-1;
    trunk.material.wireframe=wire&&!isolate;
    leaves.castShadow=trunk.castShadow=!wire;
  }
  function update(stress=false,{solve=true,camera,focusLeaf}={}) {
    if(lastTime!==sim.time||lastSettings!==sim.settings){
      if(solve){
        if(study)study.update();
        else if(bridge){motion?.restore();bridge.update(sim,detail);}
        else{
          contact.update(sim);
          if(stream)bridge=contactStream(sim,leaves.geometry,contact,motion);
          if(motion&&!bridge)bridge=sampledContacts(sim,contact,motion);
          motion?.reset();
        }
        if(motion)motion.update(camera,group,focusLeaf);
      }
      if(!study&&detail)refinePair(sim,leaves.geometry,detail);
      leaves.geometry.attributes.hinge.needsUpdate=true;
      leaves.geometry.attributes.windTwist.needsUpdate=true;
      lastTime=sim.time;
      lastSettings=sim.settings;
    }
    if(sim.surface&&!study)fitRoots(trunk.geometry,sim);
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
    leaves.visible=!bare&&!stress&&sim.settings.foliage>0;
  }
  update();
  let footprint=null;
  return {group,ready:trunk.userData.ready??Promise.resolve(),
    get rootContact(){
      if(disposed||study||sim.surface)return null;
      return footprint??=rootContact(sim);
    },
    update,display,contact,crown:motion&&{stats:motion.stats,hasContact:motion.hasContact},leafGeometry:leaves.geometry,focus:leaves.geometry.userData.focus,dispose(){
    if(disposed)return;
    disposed=true;
    bridge?.dispose();motion?.dispose();
    footprint?.dispose();
    trunk.material.normalMap?.dispose();
    trunk.material.roughnessMap?.dispose();
    group.removeFromParent();
    for(const m of group.children){
      if(study&&m===leaves)study.dispose();else m.geometry.dispose();
      if(m.material.bumpMap!==m.material.map)m.material.bumpMap?.dispose();
      m.material.map.dispose();
      m.material.dispose();
      m.customDepthMaterial.dispose();
    }
    uniforms.elevations?.value.dispose();
    pose.dispose();
    extra.dispose();
  }};
}
