import * as T from 'three';

// Keep the split and vertex elevations identical to Terrain.heightAt. This
// sampler is shared by the tree studio (including the depth pass) and grove.
export function groundUniforms(surface){
  const grid=surface?.tiles;
  const w=grid?surface.columns+1:1,h=grid?surface.rows+1:1;
  const data=new Float32Array(w*h);
  if(grid)for(let n=0;n<grid.length;n++){
    const tile=grid[n],x0=n%surface.stride*surface.tileSize,z0=Math.floor(n/surface.stride)*surface.tileSize;
    for(let j=0;j<=tile.h;j++)for(let i=0;i<=tile.w;i++)
      data[x0+i+(z0+j)*w]=tile.positions[(j*(tile.w+1)+i)*3+1]-(surface.elevationOffset??0);
  }
  const texture=new T.DataTexture(data,w,h,T.RedFormat,T.FloatType);
  texture.needsUpdate=true;
  return {elevations:{value:texture},gridBounds:{value:new T.Vector4(...(grid?surface.bounds:[0,0,1,1]))}};
}

export const surfaceGLSL=`
uniform highp sampler2D elevations;
uniform vec4 gridBounds;
float floorHeight(vec2 point,float fallbackHeight){
  ivec2 n=textureSize(elevations,0)-1;
  if(n.x<1)return fallbackHeight;
  vec2 cell=clamp((point-gridBounds.xy)/(gridBounds.zw-gridBounds.xy),0.,1.)*vec2(n);
  ivec2 uv=min(ivec2(cell),n-1);
  vec2 f=cell-vec2(uv);
  float b=texelFetch(elevations,uv+ivec2(1,0),0).r;
  float c=texelFetch(elevations,uv+ivec2(0,1),0).r;
  if(f.x+f.y<=1.)return texelFetch(elevations,uv,0).r*(1.-f.x-f.y)+b*f.x+c*f.y;
  return texelFetch(elevations,uv+ivec2(1,1),0).r*(f.x+f.y-1.)+b*(1.-f.y)+c*(1.-f.x);
}`;
