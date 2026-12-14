import {TreeSimulation,species} from '../lib/tree.js';
import {Vector3} from '../lib/three.core.min.js';
import {rootReach} from './roots.js';
import {Terrain} from './terrain.js';

// Keep every mechanical coordinate in the same local space as the studio.
// The CPU and the GPU contact pass both read the host's existing triangles.
export function plantTree({surface,x=0,z=0,rocks=[],...options}){
  if(!Number.isFinite(x)||!Number.isFinite(z))throw new TypeError('Expected finite X and Z');
  const y=surface.heightAt(x,z);
  if(!Number.isFinite(y))throw new RangeError('No ground at this planting point');
  const profile=species[options.species??'maple'];
  if(!profile)throw new RangeError('Unknown species');
  const local={
    heightAt(u,v){
      const h=surface.heightAt(x+u,z+v);
      return h==null?null:h-y;
    }
  };
  // A wide lower stem can exceed the nominal species radius after the
  // branch pipe areas are accumulated. Include its entire buried skirt.
  const tree=new TreeSimulation({...options,surface:local});
  const reach=rootReach*Math.max(profile.radius,tree.nodes[0].r0);
  for(const rock of rocks){
    if(!(rock.radius>0))throw new RangeError('Invalid rock radius');
    if(Math.hypot(rock.x-x,rock.z-z)<rock.radius+reach)throw new RangeError('Rock in the root zone');
  }
  if(surface.bounds){
    const [a,b,c,d]=surface.bounds;
    if(x-reach<a||x+reach>c||z-reach<b||z+reach>d)throw new RangeError('Root zone crosses terrain edge');
    local.bounds=[a-x,b-z,c-x,d-z];
  }
  if(surface instanceof Terrain){
    const {columns,rows,tiles,stride,tileSize}=surface;
    Object.assign(local,{columns,rows,tiles,stride,tileSize,elevationOffset:y});
  }
  tree.origin=new Vector3(x,y,z);
  return tree;
}
