// XZ coordinates in metres. Read the exact Float32 triangles given to the GPU.
// Each tile has its own vertex buffer. Adjacent tiles evaluate shared vertices
// at identical integer grid coordinates. The diagonal runs from b to c.
export class Terrain {
  constructor({bounds, columns, rows=columns, height, tileSize=64}) {
    const [x0,z0,x1,z1]=bounds;
    if(!(x0<x1 && z0<z1) || ![columns,rows,tileSize].every(v=>Number.isInteger(v)&&v>0))
      throw new RangeError('Invalid terrain dimensions');
    this.bounds=[...bounds];
    this.columns=columns;
    this.rows=rows;
    this.tileSize=tileSize;
    this.tiles=[];
    this.stride=Math.ceil(columns/tileSize);
    for(let j=0;j<rows;j+=tileSize) for(let i=0;i<columns;i+=tileSize){
      const w=Math.min(tileSize,columns-i), h=Math.min(tileSize,rows-j);
      const positions=new Float32Array((w+1)*(h+1)*3);
      const indices=new Uint32Array(w*h*6);
      let v=0,k=0;
      for(let a=0;a<=h;a++) for(let b=0;b<=w;b++){
        const x=Math.fround(x0+(i+b)*(x1-x0)/columns);
        const z=Math.fround(z0+(j+a)*(z1-z0)/rows);
        const y=height(x,z);
        if(!Number.isFinite(y))throw new RangeError('Invalid terrain height');
        positions[v++]=x;positions[v++]=y;positions[v++]=z;
        if(b<w && a<h){
          const n=a*(w+1)+b;
          indices[k++]=n;indices[k++]=n+w+1;indices[k++]=n+1;
          indices[k++]=n+1;indices[k++]=n+w+1;indices[k++]=n+w+2;
        }
      }
      this.tiles.push({positions,indices,w,h});
    }
  }
  heightAt(x,z){
    const [x0,z0,x1,z1]=this.bounds;
    if(x<x0||z<z0||x>x1||z>z1)return null;
    const i=Math.min(this.columns-1,Math.floor((x-x0)*this.columns/(x1-x0)));
    const j=Math.min(this.rows-1,Math.floor((z-z0)*this.rows/(z1-z0)));
    const s=this.tileSize, tile=this.tiles[Math.floor(j/s)*this.stride+Math.floor(i/s)];
    const p=tile.positions,d=(tile.w+1)*3, a=j%s*d+i%s*3;
    const u=(x-p[a])/(p[a+3]-p[a]),v=(z-p[a+2])/(p[a+d+2]-p[a+2]);
    const b=p[a+4],c=p[a+d+1];
    return u+v<=1?p[a+1]*(1-u-v)+b*u+c*v:p[a+d+4]*(u+v-1)+b*(1-v)+c*(1-u);
  }
}

export function gradient(surface,x,z,step=.08) {
  const h=surface.heightAt(x,z);
  const dx=((surface.heightAt(x+step,z)??h)-(surface.heightAt(x-step,z)??h))/(2*step);
  const dz=((surface.heightAt(x,z+step)??h)-(surface.heightAt(x,z-step)??h))/(2*step);
  return [dx,dz];
}

// Resolve a sphere against a Y-up surface. Finite differences are only used
// for the contact normal. The height itself comes from the collision triangle.
export function clearance(surface,x,y,z,r,normal) {
  if(!surface){normal.set(0,1,0);return y-r}
  const h=surface.heightAt(x,z);
  if(h==null)return Infinity;
  const [dx,dz]=gradient(surface,x,z,.01);
  normal.set(-dx,1,-dz).normalize();
  return (y-h)*normal.y-r;
}
