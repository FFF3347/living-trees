import * as T from 'three';

export function studio(scene,small=false) {
  scene.background=new T.Color(0xedece8);
  const key=new T.DirectionalLight(0xffefde,2.15);
  key.position.set(-9,16,6);
  key.target.position.set(0,4.7,0);
  key.castShadow=true;
  key.shadow.mapSize.setScalar(small?1024:2048);
  Object.assign(key.shadow.camera,{left:-10,right:10,bottom:-10,top:10,near:.3,far:40});
  key.shadow.bias=-.0002;
  key.shadow.normalBias=.016;
  key.shadow.radius=3;
  const rim=new T.DirectionalLight(0xffe9bd,1.95);
  rim.position.set(-8,7,-12);
  scene.add(key,key.target,rim,new T.HemisphereLight(0xf9faf4,0xc7b9a8,1.23));
  const plane=new T.Mesh(new T.PlaneGeometry(95,95).rotateX(-Math.PI/2),
    new T.ShadowMaterial({opacity:.135,color:0x383b3b,depthWrite:false}));
  plane.position.y=-.009;
  plane.receiveShadow=true;
  scene.add(plane);
  const floor=new T.Mesh(plane.geometry,new T.MeshBasicMaterial({color:0xedece8}));
  floor.position.y=-.012;
  scene.add(floor);
  const contact={value:null},coverage={value:0};
  const shade=new T.Mesh(new T.PlaneGeometry(18,18).rotateX(-Math.PI/2),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{contact,coverage},
    vertexShader:`varying vec2 p; void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;
    uniform sampler2D contact;
    uniform float coverage;
    void main(){
      float d=length(p);
      float foot=coverage*texture2D(contact,vec2(.5)+p*.25).r;
      float ambient=.39*exp(-1.1*d*d)+.16*exp(-.22*d*d)+.062*exp(-.041*d*d);
      gl_FragColor=vec4(.016,.013,.01,mix(ambient,.98,foot));
      #include <colorspace_fragment>
    }`
  }));
  shade.renderOrder=1;
  scene.add(shade);
  return (camera,sim,view)=>{
    contact.value=view?.rootContact??null;
    coverage.value=contact.value?1:0;
    shade.scale.setScalar(contact.value?sim.nodes[0].thickness:.20+.80*sim.settings.age);
  };
}
