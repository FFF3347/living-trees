import type {Vector3,Quaternion} from 'three';
export type Species='oak'|'maple'|'birch'|'willow';
export interface Profile {
  name:string; latin:string; height:number; spread:number; radius:number; crown:number;
  lift:number; bend:number; rho:number; E:number; leaf:number; aspect:number; area:number; color:number[];
}
export const species:Readonly<Record<Species,Profile>>;
export function rng(seed?:number):()=>number;
export function clamp(value:number,lo:number,hi:number):number;
export function flexuralRigidity(E:number,r:number):number;
export function bendingStress(moment:number,r:number):number;
export function windForce(speed:number,area:number,rho?:number,Cd?:number):number;
export interface TreeSettings {
  wind:number; heading:number; turbulence:number; leafBreeze:number; windRipple:number; trunkFlex:number; modulus:number; damping:number;
  gravity:number; age:number; foliage:number; payload:number;
}
export interface Surface {
  heightAt(x:number,z:number):number|null;
  bounds?:readonly [number,number,number,number];
}
export interface Span {
  id:number; branch:number; order:number; parent:Span|null; frame:Quaternion;
  dir:Vector3; rest:Vector3; end:Vector3; vector:Vector3; angle:Vector3; omega:Vector3;
  force:Vector3; moment:Vector3; center:Vector3; length:number; fullLength:number;
  r0:number; r1:number; radius:number; thickness:number; stress:number; inertia:number;
  growth:number; mass:number; birth:number; leafCount:number; phase:number;
}
export class TreeSimulation {
  constructor(options?:Partial<TreeSettings>&{species?:Species;seed?:number;sapling?:boolean;surface?:Surface|null});
  readonly sapling:boolean; readonly species:Species; readonly seed:number; readonly surface:Surface|null;
  readonly profile:Profile; readonly nodes:Span[]; readonly branches:Span[][];
  readonly contacts:{active:boolean;floor:number;pairs:number;anchor:Vector3;ball:Vector3;
    tether:number;radius:number;strike(velocity?:number):void};
  settings:TreeSettings; time:number; speed:number; mass:number; height:number; leaves:number;
  segmentCount:number; peakStress:number; rootMoment:number; baseStress:number;
  configure(options:Partial<TreeSettings>):this;
  step(seconds?:number):this;
  advance(seconds:number,beforeStep?:(tree:this)=>void):this;
  gust(speed?:number):this;
  pose():void;
  evaluate():void;
}
