import * as T from 'three';
import {species,rng} from '../lib/tree.js';
import {V,Timber,buffers} from './geometry.js';
import {bladeTexture} from './materials.js';
import {material} from './shaders.js';

// A low, outward-growing bough for close observation. Attachments and camera
// landmarks use the same normalised coordinates as the deforming stem.
export function specimen(forest,tree,uniforms){
  if(!tree)throw new RangeError('Missing specimen');
  const random=rng(tree.seed);
  const profile=species[tree.species];
  const H=profile.height,W=profile.spread;
  const group=new T.Group();
  group.position.set(tree.x,tree.y,tree.z);
  const limb=new Timber();
  const p=[V(0,H*.19,0),V(W*.18,H*.213,W*.05),V(W*.31,H*.207,W*.081),
    V(W*.46,H*.236,W*.101),V(W*.55,H*.245,W*.176),V(W*.637,H*.263,W*.217),
    V(W*.695,H*.254,W*.273)];
  limb.limb(p,[.147,.115,.084,.066,.042,.018,.004],14);
  const pos=[],uv=[],tri=[],flutter=[];
  function leaf(base,dir,l,phase,tile){
    const side=V(-dir.y,dir.x,0).normalize().multiplyScalar(l*profile.aspect);
    dir.normalize().multiplyScalar(l);
    const normal=V().crossVectors(side,dir).normalize();
    for(let j=0;j<=16;j++)for(let i=0;i<=12;i++){
      const s=i/12-.5,t=j/16;
      const pt=base.clone().addScaledVector(dir,t).addScaledVector(side,s)
        .addScaledVector(normal,l*(.26*Math.abs(s)*t+.092*Math.sin(t*3.14)+s*t*.24));
      const k=pos.length/3;
      pos.push(pt.x,pt.y,pt.z);flutter.push(t*t,phase,l);
      uv.push((s+.5+tile%2)*.5,(t+(tile<2?1:0))*.5);
      if(i&&j)tri.push(k-14,k-13,k,k,k-1,k-14);
    }
  }
  // Deliberately leave a window under the first leaf.
  const tip=p.at(-1),direction=V(.71,-.87,.03).normalize(),size=profile.leaf*.93;
  const focal=tip.clone().addScaledVector(direction,size*.59);
  leaf(tip,direction.clone(),size,0,0);
  for(let i=1;i<=5;i++){
    for(let j=0;j<3;j++){
      const base=p[i].clone().lerp(p[i+1],.15+j*.23);
      const end=base.clone().add(V(random()*.38-.15,.17+random()*.44,-.22-random()*.36));
      const knee=base.clone().lerp(end,.55).add(V(.08,.025,.016));
      limb.limb([base,knee,end],[.017,.012,.003],7);
      for(let k=0;k<8;k++){
        const a=k*2.39996+random();
        const from=knee.clone().lerp(end,k/7);
        const to=from.clone().add(V(.15*Math.cos(a),random()*.08-.04,.15*Math.sin(a)));
        limb.limb([from,to],[.004,.0017],4);
        leaf(to,V(Math.cos(a),random()-.64,Math.sin(a)),(.81+random()*.35)*profile.leaf,a,k%4);
      }
    }
  }
  const map=bladeTexture(tree.species),motion={value:V()},pressure={value:0};
  const branch=limb.geometry(false);
  const wood=material({...uniforms,kind:{value:tree.kind},motion},'roots');
  wood.fragmentShader=wood.fragmentShader.replace('float coverage=1.-smoothstep(25.,35.', 'float coverage=1.-smoothstep(61.,80.');
  wood.vertexShader='attribute vec3 swell; uniform vec3 motion;\n'+wood.vertexShader
    .replace('axis=normal','axis=normalize(swell)').replace('vec4(position,1.)','vec4(position+swell+motion*position.y*position.y,1.)');
  const ao=new Float32Array(branch.attributes.position.count).fill(1);
  branch.setAttribute('ao',new T.BufferAttribute(ao,1));
  const foliage=buffers({position:[pos,3],uv:[uv,2],flutter:[flutter,3]},tri);
  const mat=new T.ShaderMaterial({
    uniforms:{...uniforms,motion,blade:{value:map},pressure},side:T.DoubleSide,
    vertexShader:`attribute vec3 flutter;
    varying vec2 st; varying vec3 P; varying float phase;
    uniform float clock,pressure; uniform vec3 motion;
    void main(){
      st=uv;phase=flutter.y;
      vec3 q=position+motion*position.y*position.y;
      float wave=sin(clock*7.8+phase)+.37*sin(clock*16.3+phase);
      q.yz+=vec2(.31,1.)*flutter.x*wave*flutter.z*pressure;
      P=(modelMatrix*vec4(q,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
    }`,
    fragmentShader:`uniform sampler2D blade;
    uniform vec3 sun; varying vec2 st; varying vec3 P; varying float phase;
    void main(){
      vec4 sampleLeaf=texture2D(blade,st);
      if(sampleLeaf.a<.47)discard;
      vec3 n=normalize(cross(dFdx(P),dFdy(P)));
      float back=abs(dot(n,sun));
      float vein=smoothstep(.713,.90,sampleLeaf.b);
      float lit=clamp(.31+.70*back+.18*sin(P.x*21.+P.y*8.),.3,1.3);
      vec3 color=mix(vec3(.38,.53,.057),vec3(1.,.693,.112),.48+.39*sin(phase-.74));
      color*=sampleLeaf.rgb*lit;
      color+=vec3(.29,.147,.042)*pow(back,3.)+vec3(.026,.068,.044);
      color=mix(color,vec3(1.,.927,.55),vein*.93);
      gl_FragColor=vec4(color,1.);
    }`
  });
  group.add(new T.Mesh(branch,wood),new T.Mesh(foliage,mat));
  function point(v){
    return v.clone().addScaledVector(motion.value,v.y**2).multiplyScalar(group.scale.x).add(group.position);
  }
  return {group,resize(){group.scale.setScalar(tree.height/H)},
    update(eye){
      group.visible=tree.height>.001&&group.position.distanceTo(eye)<90;
      const m=forest.motion(tree);
      motion.value.set(m.x,0,m.z).divideScalar(Math.max(.01,group.scale.x)*H*H);
      pressure.value=.016*forest.speed+.095*Math.abs(m.pulse);
    },
    landmarks(){return {leaf:point(focal),tip:point(tip),branch:p.map(point),foot:group.position.clone()}},
    dispose(){branch.dispose();wood.dispose();foliage.dispose();mat.dispose();map.dispose();group.removeFromParent()}
  };
}
