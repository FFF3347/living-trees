import * as T from 'three';
import {rng} from '../lib/tree.js';
import {buffers} from './geometry.js';

// Optional ground cover. The callback describes habitat only. All generated
// blades start inside the same triangle surface as their parent tuft.
export function groundCover(forest,uniforms,field,{bounds=forest.bounds,count=40000,density=()=>1}={}){
  const [x0,z0,x1,z1]=bounds;
  const rand=rng(forest.seed+906);
  const tiles=new Map();
  let pos,tri,pigment;
  function point(x,y,z,t,hue,phase){
    pos.push(x,y,z);pigment.push(t,hue,phase);
  }
  for(let i=0;i<count;i++){
    const x=x0+rand()*(x1-x0),z=z0+rand()*(z1-z0);
    const y=forest.surface.heightAt(x,z);
    if(y===null||rand()>=density(x,z,y))continue;
    const key=Math.floor(x/12)+65536*Math.floor(z/12);
    if(!tiles.has(key))tiles.set(key,{pos:[],tri:[],pigment:[]});
    ({pos,tri,pigment}=tiles.get(key));
    const phase=rand()*6.28,hue=rand(),length=.067+rand()**2*.277;
    const fern=hue>.963;
    for(let j=0;j<(fern?10:5);j++){
      const a=phase+j*2.4,C=Math.cos(a),S=Math.sin(a),w=fern?.031:.006+rand()*.009;
      const h=length*(.45+.61*rand())*(fern?1.8:1);
      const d=h*(.17+.73*rand()),k=pos.length/3;
      const u=x+C*.042,v=z+S*.042;
      point(u-S*w,y-.056,v+C*w,0,hue,phase);point(u+S*w,y-.056,v-C*w,0,hue,phase);
      point(u-S*w+C*d*.24,y+h*.61,v+C*w+S*d*.24,.61,hue,phase);
      point(u+S*w+C*d*.24,y+h*.61,v-C*w+S*d*.24,.61,hue,phase);
      point(u+C*d,y+h,v+S*d,1,hue,phase);
      tri.push(k,k+1,k+2,k+2,k+1,k+3,k+2,k+3,k+4);
    }
  }
  const m=new T.ShaderMaterial({uniforms:{...uniforms,field:{value:field},bounds:{value:new T.Vector4(...forest.bounds)}},
    side:T.DoubleSide,
    vertexShader:`attribute vec3 pigment;
      varying vec3 col; uniform float clock,haze;uniform vec3 mist,sun;
      uniform vec4 bounds;uniform sampler2D field;
      void main(){
        vec3 p=position;
        float f=pigment.x;
        p.x+=sin(clock*2.6-position.z*1.2-position.x*.6+pigment.z*.64)*f*f*.046;
        float lit=texture2D(field,(p.xz-bounds.xy)/(bounds.zw-bounds.xy)).r;
        vec3 tint=mix(vec3(.155,.275,.086),vec3(.764,.626,.237),pigment.y);
        if(pigment.y>.963)tint=vec3(.23,.417,.097);
        col=tint*(.57+.66*lit)*(.40+.66*f)+vec3(.017,.045,.042)+f*f*lit*vec3(.28,.225,.078);
        float d=length(cameraPosition-p);
        p.y-=smoothstep(28.,44.,d)*(.22+.74*f);
        col=mix(col,mist,1.-exp(-haze*d));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,fragmentShader:`varying vec3 col; void main(){gl_FragColor=vec4(col,1.);}`});
  const cover=new T.Group();
  for(const {pos,tri,pigment} of tiles.values()){
    const g=buffers({position:[pos,3],pigment:[pigment,3]},tri);
    g.computeBoundingSphere();
    cover.add(new T.Mesh(g,m));
  }
  tiles.clear();
  return {cover,update(eye){
    for(const tile of cover.children){
      const sphere=tile.geometry.boundingSphere;
      tile.visible=eye.distanceToSquared(sphere.center)<(45+sphere.radius)**2;
    }
  },dispose(){
    for(const tile of cover.children)tile.geometry.dispose();
    m.dispose();cover.clear();cover.removeFromParent();
  }};
}
