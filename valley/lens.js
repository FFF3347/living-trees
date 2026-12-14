import * as T from 'three';
import {sun} from './site.js';

// Real depth from the valley render drives a small circle of confusion.
// Sample the depth along the sun vector for light shafts behind the leaves.
export function lens(renderer,width,height){
  const dst=new T.WebGLRenderTarget(width,height,{depthTexture:new T.DepthTexture(width,height)});
  const camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const uniforms={frame:{value:dst.texture},depth:{value:dst.depthTexture},sun:{value:new T.Vector3()},
    pixel:{value:new T.Vector2(1/width,1/height)},optics:{value:new T.Vector4()}};
  const filter=new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      varying vec2 st;
      uniform vec2 pixel;
      uniform vec3 sun;
      uniform vec4 optics;
      uniform sampler2D frame,depth;
      float random(vec2 st){return fract(52.982*fract(dot(st,vec2(.06711056,.00583715))));}
      void main(){
        float d=texture2D(depth,st).x;
        float z=optics.x*optics.y/(optics.y-d*(optics.y-optics.x));
        float r=clamp(abs(1.-optics.z/max(z,.001))-.045,0.,1.)*optics.w;
        vec3 c=texture2D(frame,st).rgb;
        float rnd=random(gl_FragCoord.xy);
        if(r>.035){
          vec3 total=c;float weight=1.;
          vec2 dir=vec2(cos(rnd*6.283),sin(rnd*6.283));
          for(int i=0;i<21;i++){
            dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
            vec2 uv=st+dir*pixel*r*sqrt(float(i+1))*.213;
            vec3 sampleColor=texture2D(frame,uv).rgb;
            float w=.31+dot(sampleColor,sampleColor);
            total+=sampleColor*w;weight+=w;
          }
          c=total/weight;
        }
        if(sun.z>0.){
          vec2 dir=sun.xy-st;
          float beam=0.;
          for(int i=0;i<11;i++){
            vec2 p=st+dir*(float(i)+rnd)*.068;
            beam+=smoothstep(.9982,.99998,texture2D(depth,p).r);
          }
          float strength=exp(-length(dir)*2.1)*sun.z;
          c+=vec3(.91,.61,.26)*strength*(.062+.021*beam);
        }
        vec2 q=st-.5;
        c*=1.068-.44*dot(q,q);
        c=mix(c,vec3(dot(c,vec3(.26,.65,.09))),-.103);
        c=c*(1.15-.065*c)-.034;
        c+=vec3(.006,.023,.042)*max(0.,1.-c.g*2.);
        gl_FragColor=vec4(c+(rnd-.5)*.011,1.);
      }`
  });
  const screen=new T.Mesh(new T.PlaneGeometry(2,2),filter);
  return {resize(w,h){dst.setSize(w,h);uniforms.pixel.value.set(1/w,1/h)},
    draw(scene,eye,{focus=4,aperture=0}={}){
      const s=uniforms.sun.value.set(...sun).transformDirection(eye.matrixWorldInverse);
      const fade=T.MathUtils.smoothstep(-s.z,.58,.97);
      s.applyMatrix4(eye.projectionMatrix);
      s.set(.5+.5*s.x,.5+.5*s.y,fade);
      uniforms.optics.value.set(eye.near,eye.far,focus,aperture*dst.height*.016);
      renderer.setRenderTarget(dst);renderer.render(scene,eye);
      renderer.setRenderTarget(null);renderer.render(screen,camera);
    },
    dispose(){dst.dispose();screen.geometry.dispose();filter.dispose()}
  };
}
