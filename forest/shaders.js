import {surfaceGLSL} from './ground-gpu.js';
import * as T from 'three';

const shared=`
uniform float clock, haze;
uniform vec3 sun, mist;
varying vec3 world;
varying vec4 speciesData;
varying float openness;
varying vec2 coord;

vec3 air(vec3 color){
  vec3 delta=world-cameraPosition;
  float d=length(delta);
  float beam=pow(max(0.,dot(delta/max(.001,d),sun)),6.);
  vec3 fog=mix(mist,vec3(1.,.793,.535),beam);
  float extinction=haze*(.64+.62*exp(-max(world.y,0.)*.046));
  return mix(color,fog,1.-exp(-d*extinction));
}
`;
const vertex=shared+surfaceGLSL+`
attribute vec4 origin,form,life,wind;
#ifdef WOOD
attribute vec3 swell;
varying vec3 axis;
#else
attribute vec4 spray;
varying vec4 pigment;
#endif
void main(){
  float kind=life.x, seed=life.y, phase=life.z, dist=life.w;
  float birch=1.-step(.1,abs(kind-2.)), willow=step(2.9,kind);
  float ht=origin.w, width=form.x;
  float s=position.y;
  float a=dot(position.xz,vec2(3.,5.))+phase;
  float reach=length(position.xz);
  vec3 q=position;
  q.xz*=width*(1.+.21*sin(phase+position.x*4.+s*6.)+.108*sin(a*4.));
  q.y+=reach*(.035*sin(a*2.)+.08*birch-.052*willow);
  q.y*=ht;
  q.xz=mat2(form.z,form.w,-form.w,form.z)*q.xz;
  vec2 offset=wind.xy*max(s,0.)*max(s,0.);
  q.xz+=offset;
  q.y+=wind.w*reach*sin(a*3.)*width*.31;
  world=origin.xyz+q;
  speciesData=vec4(kind,seed,phase,wind.z);
  openness=clamp(.36+s*.48+dot(q.xz,sun.xz)/max(.01,width)*.25,.14,1.1);
  #ifdef WOOD
    float thick=form.y;
    #if defined(STEM) || defined(POLE)
      speciesData.w=smoothstep(74.,101.,dist);
    #endif
    #ifdef LIMB
      thick*=1.-smoothstep(57.,97.,dist);
    #endif
    #ifdef TWIG
      thick*=1.-smoothstep(17.,37.,dist);
    #endif
    axis=normalize(swell);
    axis.xz=mat2(form.z,form.w,-form.w,form.z)*axis.xz;
    world+=axis*length(swell)*thick;
    coord=vec2(uv.x*3.,uv.y*ht);
  #else
    float flutter=sin(clock*4.2+phase+spray.w*3.);
    vec2 corner=(uv-.5)*spray.xy*vec2(width,ht)*1.41;
    vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
    vec3 up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
    float tilt=.19*sin(spray.w*13.+phase)+.034*flutter+.17*abs(wind.z);
    corner=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*corner;
    corner.y*=1.+.62*willow;
    corner.x*=1.-.2*willow;
    world.y-=.04*willow*ht;
    #ifdef INFILL
      corner*=1.-smoothstep(62.,152.,dist);
    #endif
    #ifdef FROND
      float grow=1.-smoothstep(15.,44.,dist);
      right=vec3(cos(spray.w+phase),.23,sin(spray.w+phase));
      up=normalize(vec3(-right.z*.78,1.+.46*flutter*wind.w,right.x*.78));
      corner*=grow;
      world.y+=wind.w*flutter*.56;
    #endif
    world+=right*corner.x+up*corner.y;
    if(world.y-origin.y<ht*.33)world.y=max(world.y,floorHeight(world.xz,origin.y)+.008);
    coord=vec2((uv.x+spray.z)*.25,(uv.y+1.-willow)*.5);
    pigment=vec4(uv, .5+.5*sin(spray.w*17.),dist);
  #endif
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}
`;

const foliage=shared+`
uniform sampler2D atlas;
varying vec4 pigment;
void main(){
  vec4 leaf=texture2D(atlas,coord);
  float edge=.43-.125*smoothstep(20.,110.,pigment.w);
  if(leaf.a<edge)discard;
  vec3 sampleRGB=leaf.rgb/max(.001,leaf.a);
  float kind=speciesData.x, v=speciesData.y, pulse=speciesData.w;
  vec3 tint;
  if(kind<.5) tint=mix(vec3(.68,.205,.063),vec3(.98,.62,.17),v);
  else if(kind<1.5) tint=mix(vec3(.22,.35,.17),vec3(.70,.69,.21),v);
  else if(kind<2.5) tint=mix(vec3(.55,.62,.25),vec3(.99,.78,.28),v);
  else tint=mix(vec3(.27,.47,.27),vec3(.65,.73,.30),v);
  float light=clamp(openness*.75+.45*(pigment.y-.5)+.29*(pigment.z-.5)
      +.48*(sampleRGB.r-.53)+.23*abs(pulse),0.,1.22);
  vec3 col=mix(vec3(.035,.105,.116)+tint*.064,tint*vec3(1.16,1.,.77),pow(light,1.57));
  col*=.84+.20*sampleRGB.g;
  float trans=pow(max(0.,dot(normalize(world-cameraPosition),sun)),5.);
  col+=vec3(.37,.19,.057)*trans*light*light;
  col+=vec3(.21,.16,.064)*max(0.,pulse)*light;
  col=mix(col,vec3(.19,.125,.084),sampleRGB.b*.78);
  gl_FragColor=vec4(air(col),1.);
}
`;

const wood=shared+`
uniform sampler2D grain;
varying vec3 axis;
void main(){
  #if defined(STEM) || defined(POLE)
    float cutover=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    #ifdef POLE
      if(cutover>=speciesData.w)discard;
      vec3 hue=abs(speciesData.x-2.)<.1?vec3(.648,.621,.547):vec3(.179,.148,.124);
      gl_FragColor=vec4(air(hue*(.75+.48*max(0.,dot(normalize(axis),sun)))),1.);
      return;
    #else
      if(cutover<speciesData.w)discard;
    #endif
  #endif
  vec2 p=coord;
  bool birch=abs(speciesData.x-2.)<.1;
  if(birch)p=p.yx*vec2(2.,.55);
  vec3 rough=texture2D(grain,p*vec2(1.,.48)).rgb;
  float cut=texture2D(grain,p*vec2(2.39,.77)).r;
  float furrow=smoothstep(.27,.72,rough.r*.72+cut*.28);
  vec3 n=normalize(axis);
  float key=clamp(dot(n,sun)+.38*(furrow-.57),0.,1.);
  vec3 tint=mix(vec3(.118,.073,.062),vec3(.45,.327,.234),furrow);
  if(birch)tint=mix(vec3(.18,.16,.144),vec3(.83,.77,.64),smoothstep(.12,.36,rough.r));
  float moss=smoothstep(.50,.69,texture2D(grain,world.xz*.41+world.y*.13).g);
  if(!birch)tint=mix(tint,vec3(.23,.30,.116),moss*.7);
  vec3 col=tint*(vec3(.57,.62,.68)+vec3(1.4,1.18,.75)*key*openness);
  col+=vec3(.018,.034,.043);
  #ifdef ROOT
    float mossPatch=smoothstep(.48,.75,texture2D(grain,world.xz*1.8+world.y*.89).g);
    col=mix(col,vec3(.19,.243,.074)*(.72+.6*key),mossPatch*(1.1-speciesData.z*.74));
    col*=speciesData.z;
    float coverage=1.-smoothstep(25.,35.,length(world-cameraPosition));
    if(coverage<fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))))discard;
  #endif
  gl_FragColor=vec4(air(col),1.);
}
`;

const anchored=shared+`
attribute float ao;
uniform float kind;
varying vec3 axis;
void main(){
  coord=uv;axis=normal;
  world=(modelMatrix*vec4(position,1.)).xyz;
  openness=.76;
  speciesData=vec4(kind,0.,ao,0.);
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`;

export function material(uniforms,part){
  const isWood=['stem','pole','limbs','twigs','roots'].includes(part);
  const defines={};
  if(isWood)defines.WOOD=1;
  if(part==='pole')defines.POLE=1;
  if(part==='stem')defines.STEM=1;
  if(part==='infill')defines.INFILL=1;
  if(part==='limbs')defines.LIMB=1;
  if(part==='twigs')defines.TWIG=1;
  if(part==='fronds')defines.FROND=1;
  if(part==='roots')defines.ROOT=1;
  return new T.ShaderMaterial({uniforms,defines,vertexShader:part==='roots'?anchored:vertex,
    fragmentShader:isWood?wood:foliage,side:T.DoubleSide});
}
