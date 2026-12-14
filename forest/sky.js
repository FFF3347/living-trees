import * as T from 'three';
import {pollenField} from './pollen.js';
import {volume,cloudShader} from './clouds.js';

// Port of Lovis Odin's Cloud Lab. See CLOUD-LAB-LICENSE.txt.
// The optional volume is evaluated only in the sky pass.
export const lightingPresets = {
  alpine: {name:'High altitude', bearing:73, elevation:38,
    zenith:[.006,.062,.215], horizon:[.52,.89,1.32], below:[.076,.22,.47],
    direct:[2.68,2.53,2.32], sky:[.32,.52,.83], bounce:[.13,.16,.23], mist:.62, halo:.32},
  silver: {name:'Silver lining', bearing:-11, elevation:12.4,
    zenith:[.008,.029,.082], horizon:[.17,.26,.38], below:[.042,.076,.135],
    direct:[2.44,2.43,2.36], sky:[.29,.4,.6], bounce:[.072,.092,.14], mist:.77, halo:1.06},
  dawn: {name:'Pastel dawn', bearing:-54, elevation:7,
    zenith:[.049,.135,.38], horizon:[1.35,.77,.62], below:[.167,.137,.29],
    direct:[3.45,1.49,.93], sky:[.62,.52,.91], bounce:[.21,.147,.24], mist:.86, halo:.67},
  gold: {name:'Golden hour', bearing:56, elevation:13,
    zenith:[.009,.061,.185], horizon:[.96,.69,.49], below:[.047,.121,.248],
    direct:[4.84,2.27,.89], sky:[.24,.37,.65], bounce:[.089,.105,.152], mist:1.04, halo:.92},
  ember: {name:'Afterglow', bearing:-19, elevation:2,
    zenith:[.012,.015,.056], horizon:[1.17,.228,.071], below:[.061,.024,.064],
    direct:[5.85,1.04,.25], sky:[.255,.153,.34], bounce:[.112,.039,.056], mist:1.15, halo:1.14},
  storm: {name:'Storm light', bearing:32, elevation:9,
    zenith:[.01,.025,.041], horizon:[.257,.334,.34], below:[.022,.051,.077],
    direct:[1.71,1.64,1.29], sky:[.11,.19,.26], bounce:[.056,.076,.1], mist:1.32, halo:.745},
  moon: {name:'Moonlight', bearing:21, elevation:11.5,
    zenith:[.002,.004,.016], horizon:[.037,.08,.16], below:[.003,.009,.034],
    direct:[.292,.51,.84], sky:[.047,.093,.2], bounce:[.011,.021,.041], mist:.78, halo:.52}
};
const rad=Math.PI/180;
function direction(yaw,pitch){
  return [Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)];
}

const atmosphere=(cloudy,backlight)=>`
${backlight?'#define LF_BACKLIGHT':''}
const int lfSteps=${backlight?40:24};
uniform vec3 lfZenith,lfHorizon,lfBelow,lfDirect,lfSun;
uniform float lfHalo,lfHaze,lfRays,lfExposure,lfScatter;
uniform bool lfEnabled;
uniform mat4 lfShadow;
${cloudy?cloudShader:''}

vec3 lfSkyLight(vec3 ray,float mu,out vec3 air){
  float y=ray.y+.047;
  float fall=sqrt(.0009+y*y);
  vec3 high=mix(lfZenith,lfHorizon,exp(-9.1*fall));
  vec3 low=mix(lfBelow,lfHorizon,exp(-6.5*fall));
  vec3 color=mix(low,high,smoothstep(-.09,.06,y));
  float a=max(.0,1.-mu);
  vec3 haloColor=lfDirect*lfHalo;
  color+=haloColor*(.028*exp(-4.9*a)+.152*exp(-30.*a));
  air=color;
  color+=haloColor*(.34*exp(-170.*a)+1.5*exp(-1470.*a)+7.*exp(-14500.*a));
  float moon=1.-smoothstep(.38,.63,lfDirect.r);
  float disk=smoothstep(.99997-moon*.000076,.999984-moon*.000076,mu);
  return color+lfDirect*42.*disk;
}
vec3 lfFilm(vec3 x){
  x*=exp2(lfExposure);
  vec3 v=x*(1.32*x+.159)/(x*(1.32*x+.95)+.224);
  return pow(max(v,vec3(0.)),vec3(.48));
}

// Integrate only up to the visible surface. The same directional depth
// map contains the carved wood and the alpha-tested, wind-deformed leaves.
// The sampling pattern is fixed per pixel so a paused camera stays sharp.
float lfBlocked(vec3 ray,float len,out float lit){
  lit=0.;
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0 && !defined(SHADOWMAP_TYPE_VSM)
    vec3 start=(lfShadow*vec4(cameraPosition,1.)).xyz;
    vec3 stepRay=(lfShadow*vec4(ray*len/float(lfSteps),0.)).xyz;
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    vec3 p=start+jitter*stepRay;
    float shadow=0.;
    for(int i=0;i<lfSteps;i++){
      if(all(greaterThan(p,vec3(0.)))&&all(lessThan(p,vec3(1.)))){
        float top=unpackRGBAToDepth(textureLod(directionalShadowMap[0],p.xy,0.));
        float covered=step(top+.00025,p.z);
        #ifdef LF_BACKLIGHT
          // A hard cut at the edge of the directional map becomes a visible
          // seam when the eye looks along the solar axis. Both integrals
          // taper inside the last part of the map, clear or occluded.
          vec3 edge=min(p,1.-p);
          float weight=smoothstep(0.,.16,min(edge.x,edge.y))*smoothstep(0.,.06,edge.z);
          lit+=weight*(1.-covered);
          covered*=weight;
        #endif
        shadow+=covered*exp(-2.42*abs(p.z-top));
      }
      p+=stepRay;
    }
    lit*=len/float(lfSteps);
    return shadow*len/float(lfSteps);
  #else
    return 0.;
  #endif
}
vec3 lfAir(vec3 radiance,vec3 ray,float distanceToEye,bool background){
  float mu=clamp(dot(ray,lfSun),-1.,1.);
  vec3 air;
  vec3 bg=lfSkyLight(ray,mu,air);
  ${cloudy?'bg=lfClouds(ray,bg,mu);':''}
  float fog=1.-exp(-.0062*lfHaze*distanceToEye*.38);
  vec3 light=background?bg:mix(radiance,air,fog);
  float len=min(23.,distanceToEye);
  if(lfRays>0.&&lfHaze>0.&&mu>.24&&len>.18){
    float lit;
    float path=lfBlocked(ray,len,lit);
    float forward=pow(max(0.,mu),8.);
    float strength=lfRays*lfHaze*smoothstep(.24,.62,mu)*(background?.72:.45);
    light*=exp(-min(1.37,strength*path*(.079+forward*.103)*(background?1.:.66)));
    light+=lfDirect*strength*(.0003+.0056*forward)*max(0.,len-path)*exp(-.086*path);
    #ifdef LF_BACKLIGHT
      // Narrow forward lobe. Occlusion comes from this frame's foliage,
      // including the cutouts and gaps between blades. No colour buffer taps.
      float cone=exp(-21.*(1.-mu));
      float openAir=lit*smoothstep(.03,.76,lit/len);
      light+=lfDirect*min(.65,strength)*cone*(.018*openAir+.036*exp(-165.*(1.-mu))*lit);
    #endif
  }
  return lfFilm(max(vec3(0.),light));
}
`;

export const lightRanges=Object.freeze({
  bearing:[-180,180],elevation:[-35,89],scattering:[.12,2],rays:[0,3],haze:[0,2.5],exposure:[-2.5,2.5]
});
const defaults={scattering:1,rays:1,haze:1,exposure:0};

function patch(state,options){
  const next={...state};
  if(Object.hasOwn(options,'lighting')){
    const id=options.lighting;
    if(!Object.hasOwn(lightingPresets,id))throw RangeError('Unknown lighting preset');
    const {bearing,elevation}=lightingPresets[id];
    Object.assign(next,{lighting:id,bearing,elevation});
  }
  for(const [key,v] of Object.entries(options)){
    if(key==='lighting')continue;
    if(!Object.hasOwn(lightRanges,key)||!Number.isFinite(v))throw TypeError('Invalid light control '+key);
    next[key]=T.MathUtils.clamp(v,...lightRanges[key]);
  }
  return Object.freeze(next);
}

export function forestLight({resolution=2048,span=7,clouds=null,pollen=0,backlight=false,...options}={}){
  if(!Number.isInteger(resolution)||resolution<1||!Number.isFinite(span)||span<=0)throw RangeError('Invalid light volume');
  if(!Number.isInteger(pollen)||pollen<0||pollen>65536)throw RangeError('Invalid pollen count');
  if(typeof backlight!=='boolean')throw TypeError('Expected boolean backlight');
  let state=patch(defaults,{lighting:'gold',...options}),disposed=false;
  const group=new T.Group(),sun=new T.DirectionalLight(),fill=new T.HemisphereLight();
  const shadow=sun.shadow;
  sun.castShadow=true;
  shadow.mapSize.setScalar(resolution);
  shadow.bias=-.000066;
  shadow.normalBias=.0035;
  Object.assign(shadow.camera,{left:-span,right:span,bottom:-span,top:span,near:.1,far:span*5});
  shadow.camera.updateProjectionMatrix();
  const u={
    lfSun:{value:new T.Vector3()},lfDirect:{value:new T.Vector3()},lfZenith:{value:new T.Vector3()},
    lfHorizon:{value:new T.Vector3()},lfBelow:{value:new T.Vector3()},lfShadow:{value:shadow.matrix},
    lfHalo:{value:1},lfHaze:{value:1},lfRays:{value:1},lfScatter:{value:1},lfExposure:{value:0},lfEnabled:{value:true}
  };
  const skyFragment=cloudy=>`varying vec3 ray;
      #include <packing>
      #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS>0
        uniform sampler2D directionalShadowMap[NUM_DIR_LIGHT_SHADOWS];
      #endif
      ${atmosphere(cloudy,backlight)}
      void main(){gl_FragColor=vec4(lfAir(vec3(0.),normalize(ray),23.,true),1.);}`;
  let field=clouds===null?null:volume(clouds);
  const weather={lfCells:{value:field},lfSeconds:{value:0}};
  const dome=new T.Mesh(new T.SphereGeometry(1,32,16),new T.ShaderMaterial({
    lights:true,side:T.BackSide,depthWrite:false,toneMapped:false,
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.lights),...u,...weather},
    vertexShader:`varying vec3 ray;
      void main(){
        ray=position;
        vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=p.xyww;
      }`,
    fragmentShader:skyFragment(!!field)
  }));
  dome.frustumCulled=false;
  dome.renderOrder=1000;
  dome.receiveShadow=true;
  group.add(sun,sun.target,fill,dome);
  sun.target.position.set(0,4.8,0);
  const motes=pollen?pollenField(pollen,span,sun.target.position,u,weather.lfSeconds):null;
  if(motes)group.add(motes);

  function configure(changes={}){
    if(disposed)throw Error('Lighting has been disposed');
    state=patch(state,changes);
    const rig=lightingPresets[state.lighting];
    const {bearing,elevation,rays,scattering,exposure,haze}=state;
    const dir=u.lfSun.value.fromArray(direction(bearing*rad,elevation*rad));
    const daylight=T.MathUtils.smoothstep(elevation,-4,1);
    const dusk=.16+.84*T.MathUtils.smoothstep(elevation,-28,0);
    u.lfDirect.value.fromArray(rig.direct).multiplyScalar(daylight);
    u.lfZenith.value.fromArray(rig.zenith).multiplyScalar(dusk);
    u.lfHorizon.value.fromArray(rig.horizon).multiplyScalar(dusk);
    u.lfBelow.value.fromArray(rig.below).multiplyScalar(dusk);
    u.lfHalo.value=rig.halo;
    u.lfHaze.value=haze*rig.mist;
    u.lfRays.value=rays;
    u.lfScatter.value=scattering;
    u.lfExposure.value=exposure;
    sun.position.copy(sun.target.position).addScaledVector(dir,span*2.5);
    sun.color.fromArray(rig.direct);
    sun.intensity=1.53*daylight;
    fill.color.fromArray(rig.sky);
    fill.groundColor.fromArray(rig.bounce).multiplyScalar(1.65);
    // A small fraction of the key returns off the ground and through
    // neighbouring foliage. It vanishes when the sun goes down.
    fill.groundColor.add(sun.color.clone().multiplyScalar(.032*daylight));
    fill.intensity=5.4*scattering*dusk;
    return api;
  }

  // The host keeps its own materials. Compose after its existing shader
  // hooks, while keeping the lit surface and air on the same film curve.
  function applyTo(material){
    if(disposed)throw Error('Lighting has been disposed');
    const build=material.onBeforeCompile,key=material.customProgramCacheKey();
    material.customProgramCacheKey=()=>key+'-forest-air'+(backlight?'-backlight':'');
    material.onBeforeCompile=function(s,renderer){
      build.call(this,s,renderer);
      Object.assign(s.uniforms,u);
      s.fragmentShader='#define FOREST_AIR\n'+s.fragmentShader
        .replace('#include <shadowmap_pars_fragment>','#include <shadowmap_pars_fragment>\n'+atmosphere(false,backlight))
        .replace('#include <tonemapping_fragment>','')
        .replace('#include <colorspace_fragment>',`
          if(lfEnabled){
            vec3 rayToPoint=-vViewPosition*mat3(viewMatrix);
            gl_FragColor.rgb=lfAir(gl_FragColor.rgb,normalize(rayToPoint),length(rayToPoint),false);
          }else{
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`);
    };
    material.needsUpdate=true;
  }
  const api={group,applyTo,configure,
    get settings(){return state;},
    get enabled(){return group.visible;},
    set enabled(value){u.lfEnabled.value=group.visible=Boolean(value);},
    get cloudy(){return !!field;},
    setClouds(bytes){
      if(disposed)throw Error('Lighting has been disposed');
      if(bytes===(field?.image.data??null))return api;
      const next=bytes===null?null:volume(bytes);
      if(!!next!==!!field){
        dome.material.fragmentShader=skyFragment(!!next);
        dome.material.needsUpdate=true;
      }
      field?.dispose();
      field=weather.lfCells.value=next;
      return api;
    },
    setTime(seconds){
      if(disposed)throw Error('Lighting has been disposed');
      if(!Number.isFinite(seconds))throw TypeError('Expected finite atmosphere time');
      weather.lfSeconds.value=seconds;
      return api;
    },
    setTarget(point){sun.target.position.copy(point);return configure();},
    reset(){return configure({lighting:'gold',...defaults});},
    dispose(){
      if(disposed)return;
      disposed=true;
      group.removeFromParent();
      group.visible=u.lfEnabled.value=false;
      field?.dispose();
      field=weather.lfCells.value=null;
      shadow.dispose();
      motes?.geometry.dispose();
      motes?.material.dispose();
      dome.geometry.dispose();
      dome.material.dispose();
      group.clear();
    }};
  return configure();
}
