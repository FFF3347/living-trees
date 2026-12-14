// Contact envelope shared by the independent surface audit and the solver.
// Keep the root of each petiole fixed. Under compression let the blade slide
// out, then curl its margin upward instead of flattening the entire tip.
// The last height sample protects against crossing a terrain diagonal.
export function supportBlade(surface,heel,p){
  let ground=(surface?.heightAt(p.x,p.z)??0)+.001;
  if(p.y>=ground+.012)return p;
  const x=p.x-heel.x,y=p.y-heel.y,z=p.z-heel.z;
  const radial=x*x+z*z,length2=radial+y*y;
  if(length2<1e-14)return p;
  for(let i=0;i<(surface?3:1);i++){
    const gap=heel.y+y-ground;
    const rise=gap<=-.012?-gap:Math.max(0,.012-gap)**2/.048;
    p.y=heel.y+y+rise+.013*rise/(.072+rise);
    const dy=p.y-heel.y;
    const span=Math.sqrt(Math.max(0,length2-dy*dy));
    // Limit lateral amplification at the vertical singularity.
    const factor=Math.max(1,span/Math.sqrt(radial+.000025));
    p.x=heel.x+x*factor;p.z=heel.z+z*factor;
    if(!surface)break;
    ground=(surface.heightAt(p.x,p.z)??0)+.001;
  }
  p.y=Math.max(p.y,ground);
  return p;
}

// The same function runs in the colour and depth passes. On a flat stage
// the compiler eliminates all the terrain reads (including the early-out).
export const bladeGroundGLSL=`
vec3 supportBlade(vec3 heel,vec3 point){
  float ground=floorHeight(point.xz,0.)+.001;
  if(point.y>=ground+.012)return point;
  vec3 arm=point-heel;
  float l2=dot(arm,arm);
  if(l2<1.e-14)return point;
  float radial=dot(arm.xz,arm.xz);
  vec3 p=point;
  #ifdef BLADE_TERRAIN
    for(int i=0;i<3;i++){
  #endif
    float gap=point.y-ground;
    float blend=max(0.,.012-gap);
    float rise=gap<=-.012?-gap:blend*blend/.048;
    p.y=point.y+rise+.013*rise/(.072+rise);
    float y=p.y-heel.y;
    float span=sqrt(max(0.,l2-y*y));
    p.xz=heel.xz+arm.xz*max(1.,span*inversesqrt(radial+.000025));
  #ifdef BLADE_TERRAIN
    ground=floorHeight(p.xz,0.)+.001;
    }
  #endif
  p.y=max(p.y,ground);
  return p;
}`;
