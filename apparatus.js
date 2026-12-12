import * as T from 'three';

// The same state drives the sleeve, eye, tether, bob and collision pulse.
export function testMass() {
  const group=new T.Group();
  const gold=new T.MeshStandardMaterial({color:0xffad31,metalness:.38,roughness:.26});
  const dark=new T.MeshStandardMaterial({color:0x292e2b,roughness:.60});
  const copper=new T.MeshStandardMaterial({color:0xc65516,metalness:.37,roughness:.32});
  const trim=new T.MeshStandardMaterial({color:0xffdf97,metalness:.62,roughness:.26});
  const line=new T.MeshStandardMaterial({color:0xe0bb73,metalness:.2});
  const ringMat=new T.MeshBasicMaterial({color:0xffe8a3,transparent:true,depthWrite:true});
  function add(parent,g,m) {
    const mesh=new T.Mesh(g,m);
    parent.add(mesh);
    mesh.castShadow=mesh.receiveShadow=true;
    return mesh;
  }
  const sleeve=new T.Group();
  group.add(sleeve);
  add(sleeve,new T.CylinderGeometry(1.05,1.12,.93,48),dark);
  for(const x of [-.36,0,.36]){
    const band=add(sleeve,new T.CylinderGeometry(1.115-x*.08,1.125-x*.08,.107,48),copper);
    band.position.y=x;
  }
  const eye=add(group,new T.TorusGeometry(.025,.006,8,28),trim);
  const string=add(group,new T.CylinderGeometry(.0038,.0038,1,10),line);
  const bob=new T.Group();
  group.add(bob);
  const main=add(bob,new T.SphereGeometry(1,44,30),gold);
  add(bob,new T.CylinderGeometry(1.004,1.004,.156,44),dark);
  for(const x of [-.125,.125,.69,-.69]){
    const stripe=add(bob,new T.TorusGeometry(Math.sqrt(1-x*x),.018,8,54),trim);
    stripe.rotation.x=Math.PI/2;
    stripe.position.y=x;
  }
  const cap=add(bob,new T.CylinderGeometry(.15,.31,.23,24),dark);
  cap.position.y=.998;
  const pulse=add(group,new T.TorusGeometry(.15,.0035,8,55),ringMat);
  pulse.castShadow=pulse.receiveShadow=false;
  const up=new T.Vector3(0,1,0), d=new T.Vector3();
  function update(sim,camera) {
    const c=sim.contacts;
    group.visible=c.active;
    if(!c.active)return;
    const a=c.arm;
    sleeve.position.copy(a.end).addScaledVector(a.vector,-.42);
    sleeve.quaternion.setFromUnitVectors(up,d.copy(a.vector).normalize());
    sleeve.scale.setScalar((a.r0*.42+a.r1*.58)*a.thickness);
    eye.position.copy(c.anchor);
    eye.quaternion.copy(a.frame);
    string.position.copy(c.anchor).lerp(c.ball,.5);
    string.scale.y=c.anchor.distanceTo(c.ball);
    string.quaternion.setFromUnitVectors(up,d.subVectors(c.anchor,c.ball).normalize());
    bob.position.copy(c.ball);
    bob.quaternion.copy(string.quaternion);
    bob.scale.setScalar(c.radius);
    pulse.position.copy(c.ball);
    pulse.quaternion.copy(camera.quaternion);
    pulse.scale.setScalar(1+1.35*(1-c.impact));
    pulse.visible=c.impact>0;
    ringMat.opacity=c.impact;
    main.material.emissive.setRGB(c.impact*.46,c.impact*.18,c.impact*.044);
  }
  return {group,update};
}
