// Passes through the original instance, folds and UVs. The only change to
// coverage is the temporary display of edges outside the cutout. Keep the
// shadow pass on the natural silhouette during the whole inspection.
export const anatomyMask=`
  float coverage=sampledDiffuseColor.a;
  float gridInk=0.;
  float paper=0.;
  float ribs=0.;
  float gridWeight=0.;
  float focusTime=vInspection;
  if(focusTime>=0.){
    // Same [0, .24, .62, 1] rows, central fold and diagonal as the mesh.
    vec2 cells=vec2(2.*vBlade.x,min(vBlade.y/.24,1.+(vBlade.y-.24)/.38));
    vec3 coord=vec3(cells,cells.x+cells.y);
    vec3 d=abs(fract(coord+.5)-.5)/max(fwidth(coord),vec3(.00001));
    float ink=1.-smoothstep(.38,1.36,min(d.x,min(d.y,d.z)));
    float pin=1.-smoothstep(2.2,3.8,length(d.xy));
    float reach=.76*vBlade.y+.24*abs(vBlade.x-.5);
    float peel=smoothstep(reach-.14,reach+.04,focusTime*4.5-.15);
    float fill=smoothstep(reach-.16,reach+.08,(focusTime-.68)*4.-.14);
    float blade=smoothstep(reach-.11,reach+.06,(focusTime-.30)*4.6-.08);
    ribs=smoothstep(reach-.045,reach+.05,(focusTime-.40)*3.5-.07);
    paper=peel*(1.-fill);
    gridWeight=paper*(1.-blade);
    gridInk=max(ink,pin)*gridWeight;
    diffuseColor.a=max(diffuseColor.a,gridInk);
  }`;
export const anatomyLight=`
  if(vInspection>=0.){
    float edge=1.-smoothstep(.44,.95,coverage);
    vec3 ink=vec3(1.45,1.10,.55);
    vec3 vellum=mix(vec3(.013,.051,.074),vec3(.026,.132,.161),
                    clamp(.47+pigment*1.7+.48*sampledDiffuseColor.r,0.,1.));
    vellum*=.72+.28*abs(dot(normal,eye));
    float network=clamp(vein*1.45+stalk,0.,1.)*ribs;
    vec3 study=mix(vellum,ink,max(network,edge*.7));
    study=mix(study,vec3(.56,1.27,1.43),gridInk);
    outgoingLight=mix(outgoingLight,study,paper);
  }`;
