import {Data3DTexture,LinearFilter,RepeatWrapping} from 'three';

// Local copy of the periodic RGBA noise volume from Cloud Lab. The clear
// path never fetches it. Share a single byte array across independent rigs.
export async function cloudCells(){
  const response=await fetch(new URL('./assets/cloud-cells.dat',import.meta.url));
  if(!response.ok)throw new Error('Could not load cloud cells ('+response.status+')');
  return new Uint8Array(await response.arrayBuffer());
}

export function volume(bytes){
  const n=96;
  if(!(bytes instanceof Uint8Array)||bytes.length!==n**3*4){
    throw new TypeError('Expected 96 × 96 × 96 RGBA cloud cells');
  }
  const field=new Data3DTexture(bytes,n,n,n);
  field.minFilter=field.magFilter=LinearFilter;
  field.wrapS=field.wrapT=field.wrapR=RepeatWrapping;
  field.needsUpdate=true;
  return field;
}

// A distant broken deck in kilometre coordinates. Integrate the illuminated
// mass along the viewing ray, then composite in linear light before lfFilm.
// The same sub-step pattern is used at every tick. There is no history.
export const cloudShader=`
uniform highp sampler3D lfCells;
uniform float lfSeconds;
vec4 lfNoise(vec3 p){return textureLod(lfCells,p,0.);}
float lfCell(vec4 n){return dot(n.gba,vec3(.64,.265,.095))-.485;}
float lfMass(vec3 p,float h){
  vec4 m=lfNoise(p*vec3(.113,.196,.113));
  vec4 a=lfNoise(.309*p+.084*(m.rbg-.5));
  vec4 b=lfNoise(.841*p+.048*(a.rga-.5));
  vec4 detail=lfNoise(2.91*p+.085*(b.gar-.5));
  float base=.64*m.r+.25*a.r+.11*b.r+.112*lfCell(m)+.144*lfCell(a)
    +.098*lfCell(b)+.049*lfCell(detail)+.056*(detail.r-.5);
  float edge=abs(h-.42);
  float profile=.16*edge+.37*edge*edge+.13*(1.-smoothstep(.0,.21,h));
  return smoothstep(.493,.577,base-profile);
}
float lfShade(vec3 p,float h){
  vec4 m=lfNoise(p*vec3(.113,.196,.113));
  vec4 a=lfNoise(.309*p+.084*(m.rbg-.5));
  return smoothstep(.46,.63,.68*m.r+.32*a.r+.12*lfCell(m)+.14*lfCell(a)-.50*(h-.42)*(h-.42));
}
vec3 lfClouds(vec3 ray,vec3 clear,float mu){
  if(ray.y<.005)return clear;
  float t=lfSeconds;
  vec3 flow=vec3(.0038,0.,-.0062);
  vec3 origin=cameraPosition*.001+vec3(1.57,.3,-1.22)-t*flow;
  // Wind-streaked ice above the lower clouds.
  vec3 uv=ray*vec3(1.16,5.7,1.85)+origin*.06;
  vec4 a=lfNoise(uv*.51);
  vec4 b=lfNoise(uv*1.45+.23*(a.rga-.5));
  vec4 c=lfNoise(uv*4.7+.19*(b.rbg-.5));
  float ice=smoothstep(.53,.79,a.r*.53+b.r*.29+c.r*.18);
  clear+=ice*.16*(lfDirect*.48+lfHorizon*.55);
  float y=sqrt(ray.y*ray.y+.005);
  float invY=1./y;
  float along=clamp(mu,0.,1.);
  float halo=pow(along,12.);
  const int steps=32;
  // Break up the outlines of the sample planes near grazing angles.
  float offset=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float dz=.42/float(steps);
  vec3 sum=vec3(0.);
  float pass=1.;
  for(int i=0;i<steps;i++){
    float h=(float(i)+offset)/float(steps);
    vec3 p=origin+ray*((1.08+.42*h)*invY);
    p.xz-=t*flow.xz*(.24*h*h);
    p.y+=.05*h;
    float rho=lfMass(p,h);
    if(rho>.0001){
      float up=lfSun.y/.42;
      float occlusion=.47*lfShade(p+lfSun*.09,h+up*.09)
                     +.32*lfShade(p+lfSun*.23,h+up*.23)
                     +.21*lfShade(p+lfSun*.47,h+up*.47);
      float sun=exp(-3.9*occlusion-.8*rho);
      float rim=exp(-.79*occlusion);
      vec3 ambient=mix(lfHorizon*.085+lfZenith*.97,lfHorizon*.34+.114,h);
      vec3 beam=lfDirect*((.35+.59*halo)*sun+(.021+.077*halo)*rim);
      float alpha=1.-exp(-rho*dz*invY*9.3);
      sum+=pass*alpha*(ambient+beam);
      pass*=1.-alpha;
    }
  }
  float haze=smoothstep(.025,.20,ray.y);
  return mix(clear,clear*pass+sum,.92*haze);
}
`;
