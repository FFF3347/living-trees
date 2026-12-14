// Local pressure fluctuations shared by the branch and petiole solvers.
// A crest crosses one metre along the wind in about a quarter second.
// A second, oblique front breaks up the crests. Both have zero time mean
// at a fixed point in steady wind. The reference wind and pulses are unchanged.
export function rippleAt({x,y,z},dx,dz,time){
  const along=x*dx+z*dz,across=x*dz-z*dx;
  return .73*Math.sin(3.55*time-.94*along-.55*y)+
         .27*Math.sin(5.41*time-1.17*along+.92*across+.38*y);
}
