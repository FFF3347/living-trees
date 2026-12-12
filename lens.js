import * as T from 'three';

// Depth-dependent image-space defocus. Only active on the film closeups.
export function closeUpLens(renderer,w,h) {
  const target=new T.WebGLRenderTarget(w,h,{depthTexture:new T.DepthTexture(w,h),samples:0});
  target.texture.generateMipmaps=true;
  target.texture.minFilter=T.LinearMipmapLinearFilter;
  const scene=new T.Scene();
  const camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const uniforms={image:{value:target.texture},depth:{value:target.depthTexture},focus:{value:1},
                  near:{value:.022},far:{value:350},strength:{value:4.8}};
  const shader=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 tex;
      void main(){tex=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 tex;
      uniform sampler2D image;
      uniform sampler2D depth;
      uniform float near;
      uniform float far;
      uniform float focus;
      uniform float strength;
      void main(){
        float d=texture2D(depth,tex).x;
        float z=near*far/(far+(near-far)*d);
        float coc=smoothstep(.13,.75,abs(z-focus)/max(.05,z));
        float lod=coc*strength;
        vec3 color=textureLod(image,tex,lod).rgb;
        vec2 around=tex-.5;
        color*=1.055-.55*dot(around,around);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`});
  scene.add(new T.Mesh(new T.PlaneGeometry(2,2),shader));
  return (world,view,distance,strength=4.8)=>{
    uniforms.focus.value=distance;
    uniforms.strength.value=strength;
    renderer.setRenderTarget(target);
    renderer.render(world,view);
    renderer.setRenderTarget(null);
    renderer.render(scene,camera);
  };
}
