import type {WebGLRenderer,Texture,Camera,MeshStandardMaterial,Vector3,Vector4,BufferGeometry,Group,Ray} from 'three';
import type {Forest,Bounds,Tree,Tile,Density} from './simulation.js';
export * from './simulation.js';
export function terrainGeometry(tile:Tile):BufferGeometry;
export interface ViewOptions {
  sun?:readonly [number,number,number];mist?:readonly [number,number,number];haze?:number;
  specimenId?:number;understory?:{bounds?:Bounds;count?:number;density?:Density};
}
export interface ViewStats {visible:number;near:number;cells:number}
export class ForestView {
  constructor(forest:Forest,options?:ViewOptions);
  readonly group:Group;readonly forest:Forest;readonly stats:ViewStats;
  readonly shadowMap:Texture;readonly contactMap:Texture;readonly contactBounds:Vector4;
  readonly visible:readonly Tree[];
  update(camera:Camera,seconds?:number):ViewStats;
  pick(ray:Ray,maxDistance?:number):{point:Vector3;tree:Tree;distance:number}|null;
  landmarks():{leaf:Vector3;tip:Vector3;branch:Vector3[];foot:Vector3}|undefined;
  dispose():void;
}

import type {InstancedBufferGeometry,PerspectiveCamera} from 'three';
import type {TreeSimulation,Span,Species} from './tree.js';

export interface LeafPair {a:number;b:number;overlap?:boolean}
export interface LeafBlade {
  readonly id:number;readonly node:number;readonly L:number;
  readonly stem:Vector3;readonly petiole:Vector3;readonly axis:Vector3;readonly normal:Vector3;
  readonly p:Vector3;readonly n:Vector3;readonly origin:Vector3;readonly d:Vector3;
  readonly angle:number;readonly base:number;readonly twist:number;
}
export interface LeafContacts {
  readonly blades:readonly LeafBlade[];readonly flex:Float32Array;readonly twist:Float32Array;
  readonly pairs:number;readonly separated:number;readonly corrected:number;
  readonly maxAngle:number;readonly best:LeafPair|null;readonly solvedAt?:number;
}
export interface LeafFocus {
  index:number;segment:Span;base:Vector3;out:Vector3;normal:Vector3;across:Vector3;extension:number;point:Vector3;
}
export interface CrownMotion {
  readonly stats:Readonly<{count:number;focus:number|null;weight:number;contacts:number;sliding:number;changes:number}>;
  hasContact(i:number,j:number):boolean;
}
export interface TreeView {
  /** Resolves when the local bark maps have loaded. */
  readonly ready:Promise<void>;
  /** Flat ground receiver, red channel over four metres centred on the root. */
  readonly rootContact:Texture|null;
  readonly crown:CrownMotion|null;
  readonly group:Group;readonly leafGeometry:InstancedBufferGeometry;
  readonly focus?:LeafFocus;readonly contact:LeafContacts;
  update(stress?:boolean,options?:{solve?:boolean;camera?:Camera;focusLeaf?:number|null}):void;
  display(options?:{anatomy?:{index:number;progress:number}|null;wire?:boolean;outline?:boolean;contacts?:boolean;isolate?:LeafPair|null;clay?:boolean;bare?:boolean;macro?:boolean|number}):void;
  dispose():void;
}
export interface LeafSample {
  sourceId:number;node:number;angle:number;target:number;curve:number;twist:number;
  /** Optional visual tessellation factor. Absent for the 12 solver vertices. */
  subdivisions?:number;
  /** Row-major xyz vertices in the coordinate frame of the supplied samples. */
  vertices:Float64Array;
}
export interface BladeContact {
  /** Intersection before separation. The normal points along the first blade's response. */
  point:Vector3;normal:Vector3;sliding:boolean;
}
export interface BranchStudy {
  readonly tree:TreeSimulation;readonly branch:number;readonly geometry:InstancedBufferGeometry;
  readonly axes:ReadonlySet<number>;readonly mode:'surface'|'disk';
  readonly stats:{controlMs:number;surfaceMs:number;contacts:number;sliding:number;friction:number};
  update():void;
  select(mode:'surface'|'disk'):void;
  /** Whether the surface solver responded to this pair of local leaf indices in its latest step. */
  hasContact(i:number,j:number):boolean;
  /** Both methods sample the surface solution even when the disk comparison is selected. */
  contactAt(i:number,j:number):BladeContact|null;
  sampleLeaf(i:number):LeafSample|null;
  /** Cut the blade where dot(position, normal) equals offset. */
  section(sample:LeafSample,normal:Vector3,offset:number):[Vector3,Vector3][];
  audit(mode?:'surface'|'disk',collect?:boolean,ids?:number[]):{
    count:number;hits:number;touched:number;stems:number;candidates:number;pairs:Set<number>|null;
  };
  dispose():void;
}
/** Curve a group of solver samples together, preserving their contact regions. */
export function refineLeaves(samples:readonly LeafSample[],subdivisions?:number):LeafSample[];
/** Browser diagnostic mesh using the original leaf atlas. Stage 0 is wire, 1 is tissue. */
export function leafPlate(study:BranchStudy,ids:readonly number[]):{
  readonly group:Group;
  display(samples:readonly LeafSample[],progress?:number,pixelScale?:number):void;
  shade(renderer:WebGLRenderer,directionToLight:Vector3):void;
  dispose():void;
};
export function branchStudy(tree:TreeSimulation,branch:number,options?:{friction?:number}):BranchStudy;
export type LightName = 'alpine'|'silver'|'dawn'|'gold'|'ember'|'storm'|'moon';
export interface SkySettings {
  lighting:LightName; bearing:number; elevation:number; scattering:number; rays:number; haze:number; exposure:number;
}
export interface LightRig {
  readonly group:Group;
  readonly settings:Readonly<SkySettings>;
  enabled:boolean;
  configure(changes?:Partial<SkySettings>):LightRig;
  readonly cloudy:boolean;
  setClouds(cells:Uint8Array|null):LightRig;
  setTime(seconds:number):LightRig;
  reset():LightRig;
  setTarget(point:Vector3):LightRig;
  /** Call once on an additional standard terrain material before the first draw. */
  applyTo(material:MeshStandardMaterial):void;
  dispose():void;
}
type RGB = readonly [number,number,number];
export const lightingPresets:Readonly<Record<LightName, {
  name:string; bearing:number; elevation:number; zenith:RGB; horizon:RGB; below:RGB;
  direct:RGB; sky:RGB; bounce:RGB; mist:number; halo:number;
}>>;
export const lightRanges:Readonly<Record<Exclude<keyof SkySettings,'lighting'>,readonly [number,number]>>;
export function cloudCells():Promise<Uint8Array>;
export function forestLight(options?:Partial<SkySettings>&{resolution?:number;span?:number;clouds?:Uint8Array|null;backlight?:boolean;pollen?:number}):LightRig;
/** Original Living Trees renderer. Each instance is one folded blade and its petiole. */
export function treeView(tree:TreeSimulation,options?:{lighting?:LightRig;stream?:boolean;study?:BranchStudy;crown?:boolean|{budget?:number;friction?:number}}):TreeView;
export interface FlightPose {eye:Vector3;target:Vector3;fov:number;bank:number;focus:number}
export const period:number;
export function flightPose(seconds:number,aspect?:number,tree?:TreeSimulation):FlightPose;
export function placeCamera(camera:PerspectiveCamera,seconds:number,tree?:TreeSimulation):FlightPose;
export interface TreeSnapshot {
  ground?:{columns:number;rows:number;stride:number;tileSize:number;bounds:number[];tiles:{w:number;h:number;positions:Float32Array}[]};
  species:Species;foliage:number;speed:number;time:number;nodes:Float64Array;
  arrays:Record<string,Float32Array>;
}
export function snapshot(tree:TreeSimulation,geometry:InstancedBufferGeometry):TreeSnapshot;
export function createAuditWorker():Worker;
export const cadence:number;
export function bladeTrack(geometry:InstancedBufferGeometry):{
  sample(tree:TreeSimulation):void;
  interpolate(tree:TreeSimulation,frame:number):void;
};
