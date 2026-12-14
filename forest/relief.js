// Work in metres in the rest frame. The surface itself is engraved before
// skinning, so its outline, shadow and printable geometry all agree.
const TAU=2*Math.PI;
const mix=(a,b,f)=>a+(b-a)*f;
const fract=x=>x-Math.floor(x);

export function reliefField(height,occlusion,size){
  // Both inputs are periodic red channels in image order, top row first.
  function sample(x,y){
    const i=((size-1-((y+size)%size))*size+(x+size)%size);
    // The broad swell of each plate sits above a much narrower fissure.
    const pore=1-occlusion[i]/255;
    return height[i]/255-.194-.175*pore*pore;
  }
  return sampleRelief(sample,size);
}

export function sampleRelief(sample,size){
  function at(u,v){
    const x=fract(u)*size-.5,y=fract(v)*size-.5;
    const i=Math.floor(x),j=Math.floor(y),s=x-i;
    return mix(mix(sample(i,j),sample(i+1,j),s),
      mix(sample(i,j+1),sample(i+1,j+1),s),y-j);
  }
  return (u,v)=>{
    const band=v*.71+.048*Math.sin(u*TAU)+.019*Math.sin(u*TAU*3+3*v);
    const key=Math.floor(band);
    const x=u+.38197*key,y=v+.147*key;
    const h=at(x,y);
    const w=Math.max(0,(fract(band)-.87)/.13);
    const d=w===0?h:mix(h,at(x+.38197,y+.147),w*w*(3-2*w));
    return Math.min(.49,Math.max(-.30,d));
  };
}

export function readRelief(height,arm){
  const canvas=document.createElement('canvas');
  const size=canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  function red(image){
    ctx.drawImage(image,0,0,size,size);
    const pixels=ctx.getImageData(0,0,size,size).data;
    return Uint8Array.from({length:size*size},(_,i)=>pixels[i*4]);
  }
  return reliefField(red(height),red(arm),size);
}

export function engrave(position,normal,relief){
  for(let i=0;i<relief.length;i++){
    const offset=relief[i];
    for(let j=3*i;j<3*i+3;j++)position[j]+=normal[j]*offset;
  }
}
