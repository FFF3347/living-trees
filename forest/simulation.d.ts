import type {Vector3} from 'three';
import type {Species,Surface,TreeSimulation,TreeSettings} from './tree.js';
export * from './tree.js';
export type Bounds=readonly [number,number,number,number];
export interface Tile {positions:Float32Array;indices:Uint32Array;w:number;h:number}
export class Terrain implements Surface {
  constructor(options:{bounds:Bounds;columns:number;rows?:number;tileSize?:number;height:(x:number,z:number)=>number});
  readonly bounds:Bounds; readonly columns:number; readonly rows:number; readonly tileSize:number;
  readonly tiles:Tile[];
  heightAt(x:number,z:number):number|null;
}
export function gradient(surface:Surface,x:number,z:number,step?:number):[number,number];
export const rootReach:number;
export function rootMesh(surface:Surface,options:{radius:number;x?:number;z?:number;y?:number;seed?:number}):{
  positions:number[];indices:number[];uv:number[];shade:number[];
  rim:{u:number;v:number;h:number;a:number;rib:number}[];contact:[number,number][];
};
export const kinds:readonly Species[];
export type Density=(x:number,z:number,y:number)=>number;
export interface Habitat {density?:number;moisture?:number;light?:number;weights?:Partial<Record<Species,number>>}
export interface Plant {x:number;z:number;species?:Species;size?:number;birth?:number;rotation?:number}
export interface Rock {x:number;z:number;radius:number}
export interface ForestOptions {
  surface:Surface; bounds?:Bounds; count?:number; seed?:number; species?:readonly Species[];
  year?:number; spacing?:number; density?:number|Density; wind?:number; heading?:number;
  habitat?:(x:number,z:number,y:number)=>Habitat|null;
  plants?:readonly Plant[]; rocks?:readonly Rock[];
}
export interface Tree extends Required<Plant> {
  readonly id:number;readonly y:number;readonly seed:number;readonly phase:number;
  readonly age:number;readonly radius:number;readonly width:number;readonly height:number;
  readonly exposure:number;readonly competition:number;readonly light:number;readonly moisture:number;
}
export interface Gust {x:number;z:number;at:number;speed:number;strength:number;range:number}
export interface Motion {x:number;z:number;pulse:number;flex:number}
export class Forest {
  constructor(options:ForestOptions);
  readonly seed:number;readonly surface:Surface;readonly bounds:Bounds;readonly trees:readonly Tree[];
  readonly year:number;readonly time:number;readonly speed:number;readonly heading:number;
  readonly gusts:readonly Gust[];
  setYear(year:number):this;
  setWind(speed:number,heading?:number):this;
  gust(x:number,z:number,options?:Partial<Omit<Gust,'x'|'z'>>):this;
  clearGusts():this;
  seek(seconds:number):this;
  motion(tree:Tree,detail?:number,out?:Motion):Motion;
  nearest(x:number,z:number,maxDistance?:number):Tree|null;
  dispose():void;
}

export function plantTree(options:Partial<TreeSettings>&{
  surface:Surface;x?:number;z?:number;species?:Species;seed?:number;sapling?:boolean;rocks?:readonly Rock[];
}):TreeSimulation & {readonly origin:Vector3};

export const windPulses:readonly (readonly [number,number])[];
export function weatherAt(seconds:number):Pick<TreeSettings,'wind'|'heading'|'turbulence'>;
export function windSequence(tree:TreeSimulation,offsetSeconds?:number):{
  advance(seconds:number):void;readonly time:number;
};
