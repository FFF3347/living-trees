import {rng} from '../lib/tree.js';

const TAU=Math.PI*2;
export const rootReach=7; // in stem radii, includes the lateral forks

// The same anchored mesh is used at every close range, regardless of crown
// LOD. Local coordinates around (x,y,z) keep the studio attachment stationary.
export function rootMesh(surface,{x=0,z=0,y=surface.heightAt(x,z),radius:r,seed=1}) {
  const positions=[],uv=[],indices=[],shade=[],rim=[],contact=[];
  const random=rng(seed),phase=random()*TAU;
  function ground(u,v){
    const h=surface.heightAt(x+u,z+v);
    if(!Number.isFinite(h))throw new RangeError('Root leaves the terrain');
    return h-y;
  }
  function vertex(u,h,v,s,t,ao){
    positions.push(u,h,v);uv.push(s,t);shade.push(ao);
  }
  function join(a,b,count){
    for(let k=0;k<count;k++)indices.push(a+k,b+k,b+k+1,a+k,b+k+1,a+k+1);
  }
  const flutes=7, sides=42;
  let top=0;
  for(let i=0;i<=sides;i++){
    const a=i/sides*TAU, rib=.5+.5*Math.cos(flutes*a+phase);
    const d=r*(1.28+rib*.64+.09*Math.sin(3*a));
    const u=Math.cos(a)*d,v=Math.sin(a)*d;
    const h=ground(u,v);
    rim.push({u,v,h,a,rib});
    top=Math.max(top,h);
  }
  // Below-grade skirt, contact line, buttresses, then a vertical neck.
  // Sample every profile independently so the uphill side is never sliced off.
  for(let j=0;j<6;j++){
    const start=shade.length;
    for(let i=0;i<=sides;i++){
      const {u,v,a,rib,h}=rim[i];
      const width=j<2?Math.hypot(u,v):[0,0,1.28+.49*rib,1.12+.30*rib,1.02+.11*rib,.87][j]*r;
      const xx=width*Math.cos(a),zz=width*Math.sin(a);
      const elevation=[h-r*.42,h,h+r*(.24+.20*rib),
        h*.65+top*.35+r*(.78+.22*rib),top+r*1.53,top+r*2.28][j];
      vertex(xx,elevation,zz,3*i/sides,elevation, [.30,.39,.58,.87,1,1][j]);
    }
    if(j)join(start-sides-1,start,sides);
  }
  // Each ribbon has an arched section. The two lips enter the soil at
  // every station and the last section sinks below grade.
  const lips=8;
  function tendril(a,sx,sz,length,width,rise,wobble,steps,fork){
    let cx=sx,cz=sz;
    for(let i=0;i<=steps;i++){
      const t=i/steps, side=Math.sin(t*5.1)*wobble*t;
      cx=sx+length*t*Math.cos(a)-side*Math.sin(a);
      cz=sz+length*t*Math.sin(a)+side*Math.cos(a);
      const start=shade.length;
      const w=width*(1-.94*t)*(1+.11*Math.sin(t*18+phase));
      for(let j=0;j<=lips;j++){
        const theta=Math.PI*j/lips;
        const u=cx-w*Math.cos(theta)*Math.sin(a),v=cz+w*Math.cos(theta)*Math.cos(a);
        const arc=Math.sin(theta);
        const height=arc*(w*.95+rise*(1-t)**5)-w*(.33+.18*t)-r*.17*t**5;
        vertex(u,ground(u,v)+height,v,j/lips*width*3,length*t,.42+.52*arc*(1-.52*t));
      }
      contact.push([start+lips/2,w]);
      if(i)join(start-lips-1,start,lips);
      if(fork&&i===Math.floor(steps*.42)){
        // Defer this fork until the main strip has been joined.
        fork[0]=cx;fork[1]=cz;
      }
    }
  }
  for(let i=0;i<flutes;i++){
    const a=(i*TAU-phase)/flutes;
    const fork=[],length=r*(3.3+2.18*random());
    tendril(a,.70*r*Math.cos(a),.70*r*Math.sin(a),length,
      r*(.40+.20*random()),r*1.03,r*(random()-.5)*1.25,16,fork);
    tendril(a+(random()<.5?1:-1)*(.50+.45*random()),...fork,
      r*(1.43+random()),r*.21,r*.16,r*.33,9);
  }
  return {positions,uv,indices,shade,rim,contact};
}
