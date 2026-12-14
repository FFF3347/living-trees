import * as T from '../lib/three.core.min.js';
import {bladeGrid} from './leaf-curvature.js';
import {leafTexture} from '../leaf.js';

// The same positions feed the section and both cameras, with a single clock.
const vertexShader=`
varying vec2 blade;
varying vec3 face;
varying vec3 projection;
uniform mat4 lightSpace;
void main(){
  projection=(lightSpace*modelMatrix*vec4(position,1.)).xyz*.5+.5;
  blade=uv;
  face=normalMatrix*normal;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const fragmentShader=`
varying vec2 blade;
varying vec3 face;
varying vec3 projection;
uniform sampler2D folio;
uniform vec3 tile, tint;
uniform float stage, pixel, density;
uniform bool depthPass,lit;
uniform vec3 sunDirection;
uniform sampler2D depthField;
float shadow(){
  float weight=0.;
  for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){
    vec2 delta=vec2(float(i),float(j));
    if(dot(delta,delta)>5.)continue;
    float z=texture2D(depthField,projection.xy+delta/1024.).r;
    weight+=smoothstep(.0006,.0022,projection.z-z);
  }
  return weight/21.;
}
void main(){
  vec2 cells=vec2(2.*blade.x,min(blade.y/.24,1.+(blade.y-.24)/.38));
  vec3 lattice=vec3(cells,cells.x+cells.y);
  vec3 dist=abs(fract(lattice+.5)-.5)/max(fwidth(lattice)*pixel,vec3(.00001));
  float edge=1.-smoothstep(.45,1.32,min(dist.x,min(dist.y,dist.z)));
  float pin=1.-smoothstep(2.45,3.8,length(dist.xy));
  vec3 fine=lattice*density;
  vec3 df=abs(fract(fine+.5)-.5)/max(fwidth(fine)*pixel,vec3(.00001));
  float net=1.-smoothstep(.17,.84,min(df.x,min(df.y,df.z)));
  vec2 st=(tile.xy+clamp(blade,.00098,.99902))*tile.z;
  vec4 tex=texture2D(folio,st);
  float outline=clamp(fwidth(tex.a)*pixel*2.,0.,1.);
  float pigment=tex.g-.5;
  float ridge=clamp((dFdx(tex.r)-dFdy(tex.r))*pixel,-.35,.4)*smoothstep(.03,.38,abs(normalize(face).z));
  float reach=.76*blade.y+.32*abs(blade.x-.5);
  float mask=smoothstep(reach-.14,reach+.14,(stage-.14)*3.26);
  float veins=smoothstep(reach-.09,reach+.04,(stage-.154)*3.68);
  float colour=smoothstep(reach-.16,reach+.14,(stage-.55)*2.65);
  float wire=(1.-mask)*max(edge*.94,pin);
  bool inside=tex.a>=.5&&blade.y<.99902;
  if(depthPass){
    if(!inside)discard;
    gl_FragColor=vec4(1.);
    return;
  }
  if(!inside && (density>1. || wire<.04))discard;

  vec3 n=normalize(face);
  n*=sign(n.z);
  vec3 light=lit?mat3(viewMatrix)*sunDirection:normalize(vec3(-.52,.76,.29));
  float occlusion=lit?shadow():0.;
  float incidence=dot(n,light);
  float sun=.5+.5*max(incidence,-.64*incidence);
  float glint=pow(max(0.,dot(n,normalize(light+vec3(0.,0.,1.)))),17.);
  float rim=pow(1.-abs(n.z),2.);
  vec3 sap=vec3(1.,.64+.54*tint.g,.205);
  vec3 tissue=tint*vec3(.92,.78,.82)*max(vec3(.06),vec3(1.01,.83,.65)+vec3(1.38,1.63,1.35)*pigment);
  float blush=smoothstep(.26,.62,length((blade-vec2(.50,.39))*vec2(1.17,.93))-.67*pigment);
  tissue=mix(tissue,vec3(.54,.02,.002)*tint.r,blush*.64);
  tissue*=1.-.68*(1.-smoothstep(-.42,-.20,pigment));
  // Transmitted light through thin tissue, warmer absorption at the rim.
  vec3 flesh=mix(tissue,sap,tex.b*.82);
  float red=1.-smoothstep(.21,.50,tint.g);
  vec3 filterColor=mix(vec3(1.12,1.12,.95),vec3(.96,.62,.64),red);
  tissue=flesh*filterColor*max(.16,.15+1.45*sun+1.65*ridge);
  tissue+=glint*(.065+.15*tex.b)*vec3(1.,.76,.46);
  tissue+=.11*rim*sap+.17*outline*sap;
  tissue*=mix(vec3(1.),vec3(.48,.29,.19),occlusion);
  tissue*=mix(.79,.74,red);
  tissue+=.075*pow(1.-abs(dot(n,light)),2.)*sap;
  vec3 natural=pow(max(tissue,vec3(0.)),vec3(.54));
  vec3 pen=mix(vec3(1.,.414,.20),vec3(1.,.84,.41),smoothstep(.21,.50,tint.g));
  vec3 tissueView=pen*(.21+.55*outline+.19*pigment+.11*sun+.22*ridge);
  tissueView+=mix(pen,vec3(1.),.45)*veins*pow(tex.b,.64);
  vec3 mounted=mix(tissueView,natural,colour);
  // For a refined plate show the topology inside the real blade boundary
  // from the first frame. Keep holes, petioles and teeth readable throughout.
  vec3 construction=density>1. ? pen*(.11+.41*net+.53*outline+.30*tex.b)+.14*natural : .033*pen;
  vec3 base=inside?mix(construction,mounted,mask):vec3(0.);
  gl_FragColor=vec4(mix(base,mix(pen,vec3(1.),pin),wire),1.);
}`;

function geometryFor(n){
  const {uv,tri}=bladeGrid(n),g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(3*uv.length),3).setUsage(T.DynamicDrawUsage));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv.flatMap(([u,v])=>[u,1-v]),2));
  g.setIndex(tri.flat());
  return g;
}

export function leafPlate(study,ids){
  const source=study.geometry.attributes;
  if(!ids.length||new Set(ids).size!==ids.length)throw RangeError('Choose distinct local leaf indices');
  const origins=ids.map(i=>{
    if(!study.sampleLeaf(i))throw RangeError('Expected a live leaf');
    return source.sourceId.getX(i);
  });
  const group=new T.Group(),atlas=leafTexture(study.tree.species);
  const stage={value:1},pixel={value:1};
  const shadow={depthPass:{value:false},lit:{value:false},lightSpace:{value:new T.Matrix4()},
    depthField:{value:null},sunDirection:{value:new T.Vector3()}};
  const light=new T.OrthographicCamera(),bounds=new T.Box3(),centre=new T.Vector3();
  let target;
  const meshes=ids.map(i=>{
    const geometry=geometryFor(1);
    const tile=source.folio?new T.Vector3(source.folio.getX(i)%4,3-Math.floor(source.folio.getX(i)/4),.25):
      new T.Vector3(source.tile.getX(i),source.tile.getY(i),.5);
    const tint=new T.Vector3().fromBufferAttribute(source.tint,i);
    const material=new T.ShaderMaterial({vertexShader,fragmentShader,side:T.DoubleSide,toneMapped:false,
      uniforms:{...shadow,folio:{value:atlas},stage,pixel,density:{value:1},tint:{value:tint},tile:{value:tile}}});
    const mesh=new T.Mesh(geometry,material);
    mesh.frustumCulled=false;
    group.add(mesh);
    return mesh;
  });
  let disposed=false;
  function display(samples,progress=1,pixelScale=1){
    if(disposed)throw Error('Plate disposed');
    if(samples.length!==meshes.length||samples.some((s,i)=>s?.sourceId!==origins[i]||s.vertices.length!==3*bladeGrid(s.subdivisions).uv.length))
      throw RangeError('Samples must match the original leaf order');
    stage.value=progress;pixel.value=pixelScale;shadow.lit.value=false;
    for(const [i,mesh] of meshes.entries()){
      const n=samples[i].subdivisions??1;
      if(mesh.material.uniforms.density.value!==n){
        mesh.geometry.dispose();
        mesh.geometry=geometryFor(n);
        mesh.material.uniforms.density.value=n;
      }
      const {geometry}=mesh;
      geometry.attributes.position.array.set(samples[i].vertices);
      geometry.attributes.position.needsUpdate=true;
      geometry.computeVertexNormals();
    }
  }
  // One orthographic depth pass for both cameras. Only real tissue blocks
  // light, even when the viewer is looking at the wire or vein layers.
  function shade(renderer,direction){
    if(disposed)throw Error('Plate disposed');
    if(!direction.lengthSq())throw RangeError('Expected a light direction');
    if(!target){
      target=new T.WebGLRenderTarget(1024,1024);
      target.depthTexture=new T.DepthTexture(1024,1024);
    }
    group.updateWorldMatrix(true,true);
    bounds.setFromObject(group,true).getCenter(centre);
    const r=2**Math.ceil(Math.log2(Math.max(.001,centre.distanceTo(bounds.max))));
    const axis=shadow.sunDirection.value.copy(direction).normalize();
    light.position.copy(centre).addScaledVector(axis,2*r);
    light.up.set(0,1,0);
    if(Math.abs(axis.y)>.99)light.up.set(0,0,1);
    light.lookAt(centre);
    Object.assign(light,{left:-r,right:r,top:r,bottom:-r,near:0,far:4*r});
    light.updateProjectionMatrix();light.updateMatrixWorld();
    shadow.lightSpace.value.multiplyMatrices(light.projectionMatrix,light.matrixWorldInverse);
    const previous=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel();
    shadow.depthField.value=null;shadow.depthPass.value=true;
    try{
      renderer.setRenderTarget(target);renderer.clear();
      renderer.render(group,light);
    }finally{
      renderer.setRenderTarget(previous,face,level);
      shadow.depthPass.value=false;
    }
    shadow.depthField.value=target.depthTexture;
    shadow.lit.value=true;
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    group.removeFromParent();
    for(const mesh of meshes){mesh.geometry.dispose();mesh.material.dispose();}
    group.clear();atlas.dispose();target?.dispose();
  }
  display(ids.map(i=>study.sampleLeaf(i)));
  return {group,display,shade,dispose};
}
