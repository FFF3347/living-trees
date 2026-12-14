import {rng, clamp, species} from '../lib/tree.js';
import {gradient} from './terrain.js';
import {rootReach} from './roots.js';

export const kinds=Object.keys(species);
const sat=x=>clamp(x,0,1);
const rad=Math.PI/180;
const finite=(v,k)=>{if(!Number.isFinite(v))throw new TypeError(k+' must be finite');return v};
const key=(i,j)=>i+65536*j;

function succession(wet,light) {
  return {willow:Math.pow(wet,6)*4,birch:light**3*.84,oak:.64*(1-wet),maple:.27+.25*wet};
}
function choose(weights,allowed,rand){
  const total=allowed.reduce((n,k)=>n+(weights[k]||0),0);
  let v=total*rand();
  for(const k of allowed)if((v-=weights[k]||0)<0)return k;
  return allowed[allowed.length-1];
}

// The forest owns no scene, renderer, clock or animation loop. Generation is
// prefix-stable, including exclusions. Space competition affects growth later.
export class Forest {
  constructor({surface,bounds=surface?.bounds, seed=19,count=1000, species:allowed=kinds,
    year=100,density=1,habitat=()=>({}),rocks=[],plants=[],spacing=2.6,wind=4,heading=0}={}){
    if(!bounds||bounds.length!==4||!surface?.heightAt)throw new TypeError('Supply surface and bounds');
    if(!allowed.length||allowed.some(k=>!kinds.includes(k)))throw new RangeError('Invalid species');
    if(!Number.isInteger(count)||count<plants.length||!(spacing>0))throw new RangeError('Invalid count or spacing');
    if(typeof density==='number'){
      count=plants.length+Math.round((count-plants.length)*sat(finite(density,'density')));
      density=1;
    }
    this.seed=finite(seed,'seed')|0;
    this.bounds=[...bounds];this.surface=surface;
    this.trees=[];this.gusts=[];this.cells=new Map();
    this.cellSize=24;
    this.time=0;this.version=0;
    this.rocks=rocks;
    const [x0,z0,x1,z1]=bounds;
    const rand=rng(this.seed);
    const grid=new Map(),obstacles=new Map(),bin=Math.max(6,spacing);
    function insert(index,i,j,item){
      const id=key(i,j);
      if(!index.has(id))index.set(id,[]);
      index.get(id).push(item);
    }
    for(const b of rocks){
      if(!(b.radius>0))throw new RangeError('Invalid rock radius');
      for(let i=Math.floor((b.x-b.radius)/bin);i<=Math.floor((b.x+b.radius)/bin);i++)
        for(let j=Math.floor((b.z-b.radius)/bin);j<=Math.floor((b.z+b.radius)/bin);j++)
          insert(obstacles,i,j,b);
    }
    const plant=(x,z,p)=>{
      const y=surface.heightAt(x,z);
      if(!Number.isFinite(y))return false;
      const site=habitat(x,z,y);
      if(!site)return false;
      const wet=sat(site.moisture??.4),light=sat(site.light??.75);
      if(!p && rand()>=sat((site.density??1)*(typeof density==='function'?density(x,z,y):density)))return false;
      const kind=p?.species??choose(site.weights??succession(wet,light),allowed,rand);
      if(!allowed.includes(kind))throw new RangeError('Unknown or excluded species '+kind);
      const profile=species[kind];
      const size=p?.size??(.76+.79*rand())*(.78+.22*light)*(.88+.19*wet);
      if(!Number.isFinite(size)||size<=0)throw new RangeError('Invalid plant size');
      const area=rootReach*profile.radius*size;
      if(x-area<x0||x+area>x1||z-area<z0||z+area>z1)return false;
      const i=Math.floor(x/bin),j=Math.floor(z/bin),span=Math.ceil(Math.max(spacing,area)/bin);
      for(let a=i-span;a<=i+span;a++)for(let b=j-span;b<=j+span;b++){
        for(const q of grid.get(key(a,b))||[])if((q.x-x)**2+(q.z-z)**2<spacing**2)return false;
        for(const q of obstacles.get(key(a,b))||[])if((q.x-x)**2+(q.z-z)**2<(area+q.radius)**2)return false;
      }
      const [dx,dz]=gradient(surface,x,z);
      if(!p && Math.hypot(dx,dz)>1.18)return false;
      const tree={x,y,z,id:this.trees.length,species:kind,kind:kinds.indexOf(kind),size,
        seed:Math.floor(rand()*2147483647),rotation:p?.rotation??rand()*6.283185,
        phase:rand()*6.283185,variation:rand(),birth:p?.birth??Math.floor(rand()**1.8*91),
        light,moisture:wet,fixed:!!p,neighbors:[],competition:0};
      if(!Number.isFinite(tree.birth)||tree.birth>=100)throw new RangeError('Invalid birth year');
      this.trees.push(tree);
      insert(grid,i,j,tree);
      const k=Math.floor(x/this.cellSize),l=Math.floor(z/this.cellSize);
      insert(this.cells,k,l,tree);
      return true;
    };
    for(const p of plants)if(!plant(p.x,p.z,p))throw new RangeError('Reserved plant has no clear footprint');
    const limit=Math.max(500,count*48);
    for(let i=0;i<limit && this.trees.length<count;i++)plant(x0+rand()*(x1-x0),z0+rand()*(z1-z0));
    for(const t of this.trees){
      const i=Math.floor(t.x/bin),j=Math.floor(t.z/bin);
      for(let a=i-2;a<=i+2;a++)for(let b=j-2;b<=j+2;b++){
        for(const q of grid.get(key(a,b))||[]){
          if(q===t)continue;
          const dx=t.x-q.x,dz=t.z-q.z,d2=dx*dx+dz*dz;
          if(d2>144)continue;
          const d=Math.sqrt(d2);
          t.neighbors.push({id:q.id,dx:dx/d,dz:dz/d,weight:1-d/12});
          t.competition+=Math.max(0,1-d/7)*(.5+.5*q.size);
        }
      }
    }
    this.setYear(year);
    this.setWind(wind,heading);
  }

  setYear(value){
    const year=clamp(finite(value,'year'),0,100);
    if(this.year===year)return this;
    this.year=year;this.version++;
    for(const t of this.trees){
      const p=species[t.species],age=t.age=Math.max(0,year-t.birth);
      const growth=age>0?1-Math.exp(-age/(t.species==='birch'?19:32)):0;
      const access=t.fixed?1:1/(1+.065*t.competition);
      const scale=t.size*growth;
      t.height=p.height*scale*(.8+.2*access);
      t.radius=p.radius*scale*access;
      t.width=p.spread*scale*access*(.77+.25*t.variation);
    }
    this.shelter();
    return this;
  }
  setWind(speed,heading=this.heading??0){
    const angle=finite(heading,'heading')*rad;
    this.speed=clamp(finite(speed,'wind'),0,35);
    this.heading=heading;
    this.dx=Math.cos(angle);this.dz=Math.sin(angle);
    this.shelter();
    return this;
  }
  shelter(){
    if(this.dx===undefined)return;
    for(const t of this.trees){
      let shadow=0;
      for(const q of t.neighbors){
        const upwind=Math.max(0,q.dx*this.dx+q.dz*this.dz);
        const other=this.trees[q.id];
        shadow+=upwind*upwind*upwind*upwind*q.weight*sat((other.height+other.y-t.y)/Math.max(.1,t.height));
      }
      t.exposure=(.68+.32*t.light)/(1+.47*shadow);
    }
  }
  gust(x,z,{at=this.time,speed=20,strength=1,range=90}={}){
    for(const v of [x,z,at,speed,strength,range])finite(v,'gust');
    if(speed<=0||range<=0)throw new RangeError('Invalid wave speed or range');
    this.gusts.push({x,z,at,speed,strength,range});
    return this;
  }
  clearGusts(){
    this.gusts.length=0;
    return this;
  }
  seek(seconds){
    this.time=finite(seconds,'time');
    return this;
  }
  // Closed-form underdamped impulse, so a seek never depends on frame rate.
  // Base displacement is shared across all levels. Two extra bending modes
  // on the small limbs are evaluated only in the inner physical radius.
  motion(t,detail=1,out={}){
    const time=this.time,phase=t.phase;
    const breeze=this.speed*.075;
    const wave=time*1.54-(t.x*this.dx+t.z*this.dz)*.18;
    let pulse=0;
    for(const g of this.gusts){
      const d=Math.sqrt((t.x-g.x)**2+(t.z-g.z)**2);
      const dt=time-g.at-d/g.speed;
      if(dt<0||dt>5||d>g.range)continue;
      const f=3.55+.55*Math.cos(phase);
      pulse+=g.strength*sat((1-d/g.range)*3)*Math.exp(-1.76*dt)*Math.sin(dt*f)*1.96;
    }
    const load=t.exposure*(pulse+breeze*(.48+.53*Math.sin(wave)+.32*Math.sin(time*2.7+phase)));
    const tip=t.height*(t.species==='birch'?.106:.079)*load;
    out.x=tip*this.dx;out.z=tip*this.dz;
    out.pulse=pulse*t.exposure;
    out.flex=0;
    if(detail>0){
      // Reconstruct two coupled damped modes in a finite window. Backward
      // Euler integrates both bending inertia and the flexible twig lag.
      // Sampling the same window after any seek avoids LOD-dependent state.
      const dt=1/40, k=26+17*t.variation, kTip=96+22*Math.cos(phase);
      let b=0,bv=0,c=0,cv=0;
      const arrivals=[];
      for(const g of this.gusts){
        const d=Math.hypot(t.x-g.x,t.z-g.z);
        const delay=time-g.at-d/g.speed;
        if(delay>=0&&delay<4&&d<g.range)arrivals.push([delay,g.strength*sat((1-d/g.range)*3)]);
      }
      for(let i=56;i>=0;i--){
        const u=time-i*dt;
        let force=breeze*(.6*Math.sin(4.9*u+phase)+.3*Math.sin(7.13*u+phase*.5));
        for(const [delay,amplitude] of arrivals){
          const age=delay-i*dt;
          if(age>0&&age<.61)force+=amplitude*Math.sin(age*Math.PI/.61);
        }
        bv=(bv+dt*(k*(force*t.exposure-b)+8*(c-b)))/(1+dt*4.3+dt*dt*k);
        b+=dt*bv;
        cv=(cv+dt*kTip*(b-c))/(1+dt*5.7+dt*dt*kTip);
        c+=dt*cv;
      }
      out.flex=detail*(.20*c+.068*b);
    }
    return out;
  }
  nearest(x,z,maxDistance=Infinity){
    let hit=null,d2=maxDistance*maxDistance;
    for(const t of this.trees){
      const d=(x-t.x)**2+(z-t.z)**2;
      if(t.height>0&&d<=d2){hit=t;d2=d}
    }
    return hit;
  }
  dispose(){
    this.cells.clear();this.trees.length=0;this.gusts.length=0;
  }
}
