import * as T from 'three';
import {readRelief,engrave} from './relief.js';
import {stemNormals,stemSides} from './stem.js';
import {barkGrain} from './bark-grain.js';
import {limbNormals} from './limbs.js';

// Poly Haven, Bark Brown 02. Modules and photographs travel together, including
// when an application bundles the package. No runtime CDN or network service.
const maps=[
  new URL('./assets/brown-diff.jpg',import.meta.url),
  new URL('./assets/brown-nor_gl.jpg',import.meta.url),
  new URL('./assets/brown-arm.jpg',import.meta.url),
  new URL('./assets/brown-disp.jpg',import.meta.url)
];

export function barkMaterial(uniforms,geometry,barkSkin,shaft,limbs,kind){
  const grain=kind==='maple'?null:barkGrain(kind);
  uniforms.woodKind={value:{maple:0,oak:1,birch:2,willow:3}[kind]};
  uniforms.grainMap={value:grain?.map??null};
  const loader=new T.TextureLoader();
  const textures=[];
  const pending=maps.map((url,i)=>new Promise((resolve,reject)=>{
    const map=loader.load(url.href,()=>resolve(),undefined,()=>reject(new Error('Missing bark map '+url.href)));
    textures.push(map);
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.anisotropy=i===3?1:8;
    if(i===0)map.colorSpace=T.SRGBColorSpace;
  }));
  const [map,normalMap,roughnessMap,height]=textures;
  const material=new T.MeshStandardMaterial({map,normalMap,roughnessMap,side:T.DoubleSide});
  uniforms.barkLoaded={value:0};
  uniforms.barkClay={value:0};
  let disposed=false;
  material.addEventListener('dispose',()=>{disposed=true;grain?.map.dispose();});
  const ready=Promise.all(pending).then(()=>{
    if(disposed)return;
    const field=readRelief(height.image,roughnessMap.image);
    const {position,normal,uv}=geometry.attributes;
    const offsets=Float32Array.from({length:position.count},(_,i)=>{
      const amplitude=barkSkin[2*i+1];
      if(!amplitude)return 0;
      const u=uv.getX(i),v=uv.getY(i),detail=field(u,v);
      if(!grain)return amplitude*detail;
      const trunk=geometry.attributes.woodAxis.getX(i)<=0;
      const foot=kind==='birch'&&trunk?Math.max(0,Math.min(1,1.44-2*v)):0;
      const scan=kind==='birch'?.085+.76*foot:kind==='oak'?.75:.49;
      return amplitude*(scan*detail+grain.relief(u,v)*(kind==='birch'?.62:1));
    });
    engrave(position.array,normal.array,offsets);
    if(shaft){
      // Evaluate normals on the sculpted positions, including real creases.
      // This also gives a continuous untextured study of the same relief.
      stemNormals(shaft,position.array,normal.array);
      const base=geometry.userData.rootBase,neck=3*(stemSides+1);
      geometry.userData.rootOffsets=offsets.slice(base);
      normal.array.copyWithin(3*base,0,neck);
      position.array.copyWithin(3*base,0,neck);
    }
    limbNormals(limbs,position.array,normal.array);
    normal.clearUpdateRanges();
    normal.needsUpdate=true;
    position.clearUpdateRanges();
    position.needsUpdate=true;
    geometry.boundingSphere=null;
    uniforms.barkLoaded.value=1;
  }).finally(()=>height.dispose());
  // A host can render immediately, or await ready before a capture. A missing
  // file leaves a neutral material on screen and still rejects the host promise.
  ready.catch(()=>{});
  return {material,ready};
}

// Keep axial texture coordinates in the undeformed frame. Two staggered
// patches of the same scan hide the vertical recurrence of the large knots.
// Variable offsets are constant within each patch, including at the UV seam.
const offsets=`
  uniform float woodKind;
  uniform sampler2D grainMap;
  varying float stemMask;
  uniform float barkLoaded;
  uniform float barkClay;
  varying vec3 vGraft;
  vec4 barkPatch(vec2 p){
    float band=p.y*.71+.048*sin(p.x*6.2831853)+.019*sin(p.x*18.849556+3.*p.y);
    float f=fract(band);
    return vec4(floor(band)*vec2(.38197,.147),smoothstep(.87,1.,f),0.);
  }
`;
const sampling=`
  vec4 growthTex(vec2 p,vec4 layer){
    vec2 uv=p+layer.xy;
    vec2 dx=dFdx(p),dy=dFdy(p);
    return mix(textureGrad(grainMap,uv,dx,dy),textureGrad(grainMap,uv+vec2(.38197,.147),dx,dy),layer.z);
  }
  vec3 barkTex(sampler2D tex,vec2 p,vec4 layer){
    vec2 a=p+layer.xy;
    vec2 dx=dFdx(p),dy=dFdy(p);
    vec3 c=textureGrad(tex,a,dx,dy).rgb;
    if(layer.z>0.) c=mix(c,textureGrad(tex,a+vec2(.38197,.147),dx,dy).rgb,layer.z);
    return c;
  }
`;

export const barkVertex=`attribute vec3 jointWeight;
attribute vec3 graft;
varying float stemMask;
varying vec3 vGraft;
`;

export const barkPose=`
  float w=jointWeight.x;
  if(w>0.||jointWeight.y>0.){
    int next=jointWeight.y>0.?int(jointWeight.y):n+1;
    ivec2 at=ivec2((next%1024)*2,next/1024);
    vec4 endPoint=texelFetch(poseTable,at,0);
    anchor=mix(anchor,endPoint,w);
    if(jointWeight.z>.5)anchor.w=endPoint.w;
    vec4 endQ=texelFetch(poseTable,at+ivec2(1,0),0);
    quat=normalize(mix(quat,dot(quat,endQ)<0.?-endQ:endQ,w));
    vStress=mix(vStress,texelFetch(extraTable,ivec2(next%1024,next/1024),0).r,w);
  }
  vec3 local=position*anchor.w;
  vAgeShade=ageShade;
  if(woodAxis>0. && ageShade.x>0.)vAgeShade.x*=smoothstep(.14,.95,anchor.w);
  vGraft=graft;
  stemMask=woodAxis<=0.?1.:0.;
`;

export function shadeBark(s){
  s.fragmentShader=offsets+sampling+s.fragmentShader
    .replace('#include <map_fragment>',`
      vec4 layer=barkPatch(vMapUv);
      float maturity=max(0.,vAgeShade.x);
      float bud=max(0.,-vAgeShade.x);
      vec3 wood=vec3(.155,.096,.058);
      vec2 surface=vec2(1.,.86);
      // Smaller fibres stay anchored in the same frame at grazing angles.
      vec2 grainUV=vMapUv*vec2(8.,5.);
      float micro=(1.-smoothstep(1.3,3.8,length(vViewPosition)));
      if(barkLoaded>.5 && barkClay<.5){
        wood=barkTex(map,vMapUv,layer);
        surface=barkTex(roughnessMap,vMapUv,layer).rg;
        if(micro>.001){
          float grain=texture2D(map,grainUV).g;
          float speck=texture2D(map,grainUV*2.41).r;
          wood*=1.+micro*clamp(1.83*(grain-.13)+1.08*(speck-.16),-.39,.65);
        }
        // Carry the parent grain into the first few centimetres of a limb.
        if(vGraft.z>.001){
          vec4 parentPatch=barkPatch(vGraft.xy);
          wood=mix(wood,barkTex(map,vGraft.xy,parentPatch),vGraft.z);
          surface=mix(surface,barkTex(roughnessMap,vGraft.xy,parentPatch).rg,vGraft.z);
        }
      }
      vec4 grainDetail=vec4(.5);
      float basal=0.;
      if(woodKind>.5){
        grainDetail=growthTex(vMapUv,layer);
        if(vGraft.z>.001)grainDetail=mix(grainDetail,growthTex(vGraft.xy,barkPatch(vGraft.xy)),vGraft.z);
        basal=stemMask*(1.-smoothstep(.18,.78,vMapUv.y+.38*(grainDetail.r-.5)+.65*(wood.g-.12)));
      }
      float cavity=mix(1.,pow(max(surface.r,.07),1.15),maturity);
      // Reddish new shoots, interrupted by pale horizontal lenticels.
      vec2 cell=vMapUv*vec2(21.,44.);
      float fleck=fract(sin(dot(floor(cell),vec2(37.1,73.7)))*1351.957);
      float pore=length((fract(cell)-.5)*vec2(2.7,6.1));
      float mark=smoothstep(.78,.99,fleck)*(1.-smoothstep(.4,1.,pore));
      vec3 young=vec3(.153,.052,.026)+wood*.37+vec3(.24,.17,.104)*mark*micro;
      if(bud>.5){
        // The edges of the bud scales overlap, alternating around each tip.
        float angle=vMapUv.x*6.2831853;
        float axial=vMapUv.y;
        vec3 scale=vec3(.162,.019,.009)+wood*.24;
        for(int i=0;i<3;i++){
          float layer=float(i);
          float edge=axial-(.27+layer*.24+.18*cos(2.*angle+layer*3.14159)+.038*sin(angle*5.+layer));
          float seam=1.-smoothstep(.008,.044,abs(edge));
          float lip=1.-smoothstep(.0,.039,abs(edge+.038));
          scale*=1.-.72*seam;
          scale+=vec3(.24,.092,.035)*lip*(.42+.58*axial);
        }
        young=mix(vec3(.20,.026,.015)+.24*wood,scale,micro);
      }
      vec3 weathered=wood*vec3(1.46,1.33,1.28);
      float markDepth=grainDetail.g;
      if(woodKind>.5&&woodKind<1.5){
        float grey=dot(wood,vec3(.32,.58,.10));
        weathered=mix(wood,vec3(grey),.66)*vec3(1.26,1.16,1.03);
        weathered*=max(.22,.67+1.11*grainDetail.r-.61*markDepth);
        young=vec3(.095,.063,.029)+.37*wood+mark*micro*.13;
      }else if(woodKind>1.5&&woodKind<2.5){
        vec3 paper=vec3(.76,.735,.642)*(.85+.68*wood.g+.33*grainDetail.r);
        float wound=smoothstep(.14,.41,1.-vAgeShade.y);
        float veins=smoothstep(.14,.65,markDepth);
        float black=clamp(veins+.79*wound+basal*(.32+1.6*(1.-surface.r)),0.,1.);
        weathered=mix(paper,wood*vec3(.85,.70,.68),black);
        young=vec3(.115,.058,.029)+.28*wood;
        cavity=mix(1.,cavity,.19+.81*basal);
        surface.g=mix(.65,surface.g,black);
      }else if(woodKind>2.5){
        weathered=wood*vec3(1.06,1.11,.82)*max(.18,.52+1.44*grainDetail.r-.61*markDepth);
        young=vec3(.135,.124,.027)+.19*wood+mark*micro*.06;
      }
      diffuseColor.rgb*=mix(young,weathered,maturity)*vAgeShade.y*cavity;
      if(barkClay>.5)diffuseColor.rgb=vec3(.58,.494,.38);
    `)
    .replace('#include <roughnessmap_fragment>',`
      float roughnessFactor=clamp(mix(.51,surface.g,maturity),.47,.99);
    `)
    .replace('#include <normal_fragment_maps>',`
      vec3 reliefNormal=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
      if(barkLoaded>.5 && barkClay<.5){
        vec3 ns=barkTex(normalMap,vMapUv,layer)*2.-1.;
        ns.xy*=mix(.16,.83,maturity)*(1.-.56*vGraft.z);
        if(micro>.001){
          ns.xy+=micro*.32*(texture2D(normalMap,grainUV).rg*2.-1.);
          ns.xy+=micro*.17*(texture2D(normalMap,grainUV*2.41).rg*2.-1.);
        }
        if(woodKind>.5){
          if(woodKind>1.5&&woodKind<2.5)ns.xy*=.12+.77*basal;
          ns.xy+=(grainDetail.ba-.5)*mix(.29,1.47,maturity);
        }
        normal=normalize(tbn*ns+.075*maturity*(reliefNormal-normal));
      }
    `);
}
