import * as T from 'three';
import {terrainGeometry, rng} from 'living-forest';
import {sun,mist,bounds,haze,bank} from './site.js';

const atmos=`
uniform vec3 sun,mist;
uniform float clock,haze;
varying vec3 P;
float hash(vec2 p) {
  vec3 p3=fract(vec3(p.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
}
vec3 air(vec3 color){
  vec3 delta=P-cameraPosition;
  float d=length(delta);
  float beam=pow(max(0.,dot(delta/max(.001,d),sun)),6.);
  vec3 fog=mix(mist,vec3(1.,.793,.535),beam);
  float extinction=haze*(.64+.62*exp(-max(P.y,0.)*.046));
  return mix(color,fog,1.-exp(-d*extinction));
}
vec3 sky(vec3 v){
  float u=max(v.y,0.);
  float s=length(v-sun);
  vec3 col=mix(vec3(.966,.753,.553),vec3(.312,.552,.696),smoothstep(.0,.65,u));
  col=mix(col,vec3(.18,.30,.46),smoothstep(.59,1.,u));
  vec2 p=v.xz/(.06+u)*vec2(.82,2.53);
  float w=noise(p*.81)*.52+.30*noise(p*2.5)+.18*noise(p*6.);
  col=mix(col,vec3(.97,.83,.68),smoothstep(.48,.78,w)*smoothstep(.02,.24,u)*.59);
  col+=vec3(.87,.55,.238)*exp(-s*7.2)+vec3(.23,.119,.035)*exp(-s*2.);
  col+=vec3(1.,.895,.63)*(1.-smoothstep(.027,.031,s));
  return col;
}
`;
const groundVertex=`
attribute float wetbank;
varying float shore;
varying vec3 P,N;
void main(){
  shore=wetbank;
  N=normal;
  P=position;
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`;
const ground=atmos+`
uniform sampler2D shadowMapField,contactMap;
uniform vec4 contactBounds;
uniform vec4 bounds;
varying float shore;
varying vec3 N;
void main(){
  vec2 p=P.xz;
  float low=noise(p*.52),medium=noise(p*2.75);
  float fine=noise(p*24.)*.72+noise(p*62.)*.28;
  float stones=smoothstep(.51,.61,noise(p*8.7)+.18*fine);
  float damp=1.-smoothstep(.12,1.67,shore+.54*medium);
  float soil=smoothstep(.37,.59,medium*.24+low*.43+.33*fine);
  vec3 base=mix(vec3(.182,.171,.089),vec3(.52,.55,.213),soil);
  float contact=texture2D(shadowMapField,(p-bounds.xy)/(bounds.zw-bounds.xy)).r;
  float scatter=smoothstep(.29,.74,noise(p*1.87)+medium*.25+fine*.11);
  vec3 earth=mix(vec3(.191,.119,.079),vec3(.435,.314,.178),stones);
  base=mix(base,earth,1.-smoothstep(.02,.74,contact+.45*medium-.17));
  base=mix(base,mix(vec3(.36,.28,.195),vec3(.54,.466,.329),stones),damp);
  float lit=max(0.,dot(normalize(N),sun));
  vec3 light=vec3(.39,.47,.51)+vec3(1.54,1.24,.72)*(.19+lit)*min(1.,contact*(.42+1.19*scatter));
  vec2 uv=(p-contactBounds.xy)/(contactBounds.zw-contactBounds.xy);
  float edge=1.-smoothstep(.34,.493,max(abs(uv.x-.5),abs(uv.y-.5)));
  float shadow=mix(1.,texture2D(contactMap,uv).r,edge);
  float grit=noise(p*139.)*.23+noise(p*277.)*.15+.78;
  base=mix(vec3(.235,.151,.076)*(.56+fine),base,.19+.81*shadow);
  vec3 color=base*light*grit*(.52+.89*fine)*(.47+.53*shadow)+vec3(.008,.019,.023);
  gl_FragColor=vec4(air(color),1.);
}`;
const river=atmos+`
void main(){
  vec3 eye=normalize(P-cameraPosition);
  vec2 p=vec2(P.x-.64*sin(.1*P.z),P.z+clock*.44);
  float n=noise(p*vec2(2.7,12.9)+clock*.17);
  float m=noise(p*vec2(8.,3.2)-clock*.26);
  vec3 normal=normalize(vec3((m-.5)*.19,1.,(n-.5)*.32));
  vec3 ray=reflect(eye,normal);
  float glare=pow(max(0.,dot(sun,ray)),260.);
  float fresnel=.17+.73*pow(1.-max(0.,dot(normal,-eye)),3.);
  float shade=noise(P.xz*.29);
  vec3 reflectColor=mix(vec3(.101,.231,.197),sky(ray),smoothstep(.13,.46,ray.y+.34*shade));
  vec3 depth=mix(vec3(.056,.221,.224),vec3(.192,.473,.451),shade);
  vec3 color=mix(depth,reflectColor,fresnel)+vec3(1.,.846,.49)*glare*1.8;
  float sparkle=smoothstep(.76,.85,n*.62+m*.54)*pow(max(0.,dot(ray,sun)),12.);
  gl_FragColor=vec4(air(color+sparkle*.74),1.);
}`;

function stoneGeometry(rocks){
  const shape=new T.IcosahedronGeometry(1,1);
  const points=[],rand=rng(824);
  const a=shape.attributes.position;
  for(const {x,y,z,radius:r} of rocks){
    const k=rand()*.48+.26;
    for(let i=0;i<a.count;i++){
      const v=new T.Vector3().fromBufferAttribute(a,i);
      v.multiplyScalar(r*(.86+.128*Math.sin(v.x*7+x+v.z*3)*Math.cos(6*v.y+z)));
      points.push(x+v.x,y+v.y*k,z+v.z*.86);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.computeVertexNormals();
  shape.dispose();
  return g;
}

export function landscape(scene,surface,rocks,{shadowMap,contactMap,contactBounds}){
  const uniforms={contactMap:{value:contactMap},contactBounds:{value:contactBounds},shadowMapField:{value:shadowMap},bounds:{value:new T.Vector4(...bounds)},clock:{value:0},
    sun:{value:new T.Vector3(...sun).normalize()},mist:{value:new T.Vector3(...mist)},haze:{value:haze}};
  const group=new T.Group(),terrain=[];
  const flat=`varying vec3 P; void main(){
    P=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }`;
  function draw(g,m){
    const mesh=new T.Mesh(g,m);
    group.add(mesh);return mesh;
  }
  const land=new T.ShaderMaterial({uniforms,vertexShader:groundVertex,fragmentShader:ground});
  for(const tile of surface.tiles){
    const g=terrainGeometry(tile),a=g.attributes.position;
    const shore=new Float32Array(a.count);
    for(let i=0;i<a.count;i++)shore[i]=bank(a.getX(i),a.getZ(i));
    g.setAttribute('wetbank',new T.BufferAttribute(shore,1));
    terrain.push(draw(g,land));
  }
  const water=draw(new T.PlaneGeometry(105,512).rotateX(-Math.PI/2),new T.ShaderMaterial({uniforms,vertexShader:flat,fragmentShader:river}));
  water.position.set(13,0,-64);
  for(const m of terrain)m.renderOrder=-2;
  water.renderOrder=-1;
  const stone=draw(stoneGeometry(rocks),new T.ShaderMaterial({uniforms,
    vertexShader:`varying vec3 P,N; void main(){P=position;N=normal;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
    fragmentShader:atmos+`varying vec3 N; void main(){
      float lichen=noise(P.xz*16.+P.y*4.);
      vec3 col=mix(vec3(.215,.209,.193),vec3(.38,.334,.245),lichen);
      col*=vec3(.446,.538,.607)+max(0.,dot(N,sun))*vec3(1.33,1.12,.82);
      gl_FragColor=vec4(air(col),1.);
    }`}));
  const dome=draw(new T.SphereGeometry(730,48,28),new T.ShaderMaterial({uniforms,side:T.BackSide,
    vertexShader:flat,fragmentShader:atmos+`void main(){
      vec3 v=normalize(P-cameraPosition);
      vec3 c=sky(v);
      for(int i=0;i<3;i++){
        float k=float(i),a=atan(v.z,v.x)*7.0+7.*k;
        float edge=.099-.054*k+.081*noise(vec2(a,.5))+.027*noise(vec2(4.*a,.3))+.012*noise(vec2(11.*a,1.));
        if(v.y<edge-.006*cameraPosition.y*.19)c=mix(vec3(.57,.609,.645),c,.73-.16*k);
      }
      gl_FragColor=vec4(c,1.);
    }`,depthWrite:false}));
  dome.renderOrder=9;
  scene.add(group);
  return {terrain:[...terrain,stone,water],update(time,camera){uniforms.clock.value=time;dome.position.copy(camera.position)},
    dispose(){
      const mats=new Set();
      for(const m of group.children){mats.add(m.material);m.geometry.dispose()}
      for(const m of mats)m.dispose();
      group.removeFromParent();
    }};
}
