import {Vector3,Triangle,MathUtils} from '../lib/three.core.min.js';

const rows=[0,.24,.62,1],grids=new Map();
const V=()=>new Vector3();

// Each small triangle is wholly contained in one of the original twelve.
// Keep the original diagonal, including at the attachment.
export function bladeGrid(n=1){
  if(!Number.isInteger(n)||n<1||n>24)throw RangeError('Expected 1–24 subdivisions');
  if(grids.has(n))return grids.get(n);
  const stride=2*n+1,uv=[],tri=[],weights=[];
  function quadratic(t){return [(t-1)*(t-2)*.5,t*(2-t),t*(t-1)*.5];}
  for(let j=0;j<=3*n;j++)for(let k=0;k<=2*n;k++){
    const r=Math.min(2,Math.floor(j/n)),c=Math.min(1,Math.floor(k/n));
    const x=k/n-c,y=j/n-r,a=r*3+c;
    const i=j*stride+k;
    if(j<3*n&&k<2*n)tri.push([i,i+1,i+stride],[i+1,i+stride+1,i+stride]);
    uv.push([k/(2*n),1-(rows[r]+(rows[r+1]-rows[r])*y)]);
    const upper=x+y>1;
    weights.push({
      indices:upper?[a+1,a+4,a+3]:[a,a+1,a+3],
      linear:upper?[1-y,x+y-1,1-x]:[1-x-y,x,y],
      across:quadratic(k/n),along:j<n?[1-y,y,0,0]:[0,...quadratic(j/n-1)]
    });
  }
  const grid={tri,uv,weights};
  grids.set(n,grid);
  return grid;
}

// A quadratic patch through the solved base, mid-blade and tip, preserving
// both margins and the midrib. Each sample is already bent and twisted.
// Refine in the sample's own frame, so the result follows a moving camera
// or twig without introducing a separate phase or a new rest shape.
export function refineLeaves(samples,subdivisions=12){
  const grid=bladeGrid(subdivisions),coarse=bladeGrid();
  const controls=samples.map(s=>{
    if(!s||s.vertices.length!==36)throw RangeError('Expected unrefined leaf samples');
    const points=coarse.uv.map((_,i)=>V().fromArray(s.vertices,3*i));
    const triangles=coarse.tri.map(t=>new Triangle(...t.map(i=>points[i])));
    let diameter=0;
    for(const {a,b,c} of triangles)
      diameter=Math.max(diameter,a.distanceTo(b),b.distanceTo(c),a.distanceTo(c));
    return {points,triangles,radius:diameter/subdivisions};
  });
  return samples.map((sample,i)=>{
    const {points,radius}=controls[i];
    const others=controls.filter((_,j)=>j!==i).flatMap(s=>s.triangles);
    const p=V(),delta=V(),nearest=V(),vertices=new Float64Array(grid.uv.length*3);
    for(const [index,{indices,linear,across,along}] of grid.weights.entries()){
      p.set(0,0,0);delta.set(0,0,0);
      for(let k=0;k<3;k++)p.addScaledVector(points[indices[k]],linear[k]);
      for(let r=0;r<4;r++)for(let c=0;c<3;c++)delta.addScaledVector(points[3*r+c],along[r]*across[c]);
      delta.sub(p);
      // The distance to another triangle can shrink by at most the size of
      // a microtriangle inside it. Leave intersecting cells exactly planar.
      // Else spend at most 1/3 of the remaining clearance on either side.
      let d2=Infinity;
      for(const t of others){
        t.closestPointToPoint(p,nearest);
        d2=Math.min(d2,p.distanceToSquared(nearest));
        if(d2<=radius*radius)break;
      }
      const gap=Math.sqrt(d2)-radius;
      const w=gap<=0?0:Math.min(MathUtils.smoothstep(gap,0,2*radius),gap/(3*delta.length()+1e-15));
      p.addScaledVector(delta,w).toArray(vertices,3*index);
    }
    return {...sample,subdivisions,vertices};
  });
}
