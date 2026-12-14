import * as T from 'three';
import {rng} from '../lib/tree.js';

// One draw, no screen-space history. Seeds live in a box around the light
// target and wrap through a dark border. Only sunlit points near backlight
// contribute and the opaque tree depth hides points behind a blade.
export function pollenField(count,span,target,light,time){
  const random=rng(5717),xyz=new Float32Array(count*3),seed=new Float32Array(count*2);
  for(let i=0;i<xyz.length;i++)xyz[i]=2*random()-1;
  for(let i=0;i<seed.length;i++)seed[i]=random();
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(xyz,3));
  geometry.setAttribute('grain',new T.BufferAttribute(seed,2));
  const height={value:1},viewport=new T.Vector4();
  const material=new T.ShaderMaterial({
    lights:true,toneMapped:false,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.lights),lfSun:light.lfSun,lfDirect:light.lfDirect,
      lfShadow:light.lfShadow,lfSeconds:time,lfHeight:height,lfRadius:{value:span},lfCenter:{value:target}},
    vertexShader:`
      attribute vec2 grain;
      uniform vec3 lfCenter,lfSun;
      uniform float lfSeconds,lfHeight,lfRadius;
      uniform mat4 lfShadow;
      varying float energy;
      varying vec3 sunCoord;
      void main(){
        float t=lfSeconds,phase=grain.x*6.283185;
        float drift=t*(.048+.041*grain.x);
        vec3 a=position+drift*vec3(.34,-.067,-.96);
        a+=vec3(.043*sin(phase+1.63*t),.034*sin(2.*phase+1.9*t),.027*cos(phase+1.26*t));
        vec3 q=mod(a+1.,2.)-1.;
        vec3 point=lfCenter+lfRadius*q*vec3(1.,.74,1.);
        vec4 world=modelMatrix*vec4(point,1.);
        sunCoord=(lfShadow*world).xyz;
        vec3 ray=world.xyz-cameraPosition;
        float d=max(.001,length(ray));
        float mu=dot(ray/d,lfSun);
        float fade=1.-smoothstep(.78,1.,max(max(abs(q.x),abs(q.y)),abs(q.z)));
        fade*=smoothstep(1.1,3.4,d)*(1.-smoothstep(14.,26.,d));
        energy=fade*smoothstep(.90,.992,mu)*(.29+.71*grain.y);
        vec4 eye=viewMatrix*world;
        gl_Position=projectionMatrix*eye;
        float width=(.0026+.0052*grain.y)*lfHeight*projectionMatrix[1][1]*.5/d;
        gl_PointSize=clamp(width,1.8,6.5);
        energy*=smoothstep(.22,1.8,width);
      }`,
    fragmentShader:`
      #include <packing>
      #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS>0
        uniform sampler2D directionalShadowMap[NUM_DIR_LIGHT_SHADOWS];
      #endif
      uniform vec3 lfDirect;
      varying vec3 sunCoord;
      varying float energy;
      void main(){
        float r=length(gl_PointCoord*2.-1.);
        if(r>=1.||energy<.006)discard;
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS>0 && !defined(SHADOWMAP_TYPE_VSM)
          if(any(lessThan(sunCoord,vec3(0.)))||any(greaterThan(sunCoord,vec3(1.))))discard;
          float depth=unpackRGBAToDepth(textureLod(directionalShadowMap[0],sunCoord.xy,0.));
          if(sunCoord.z>depth+.00018)discard;
        #endif
        vec3 gold=sqrt(max(vec3(0.),lfDirect)*.21);
        gl_FragColor=vec4(gold,energy*(1.-smoothstep(.12,1.,r)));
      }`
  });
  const points=new T.Points(geometry,material);
  points.name='Backlit pollen';
  points.frustumCulled=false;
  points.receiveShadow=true;
  points.onBeforeRender=renderer=>{height.value=renderer.getCurrentViewport(viewport).w;};
  return points;
}
