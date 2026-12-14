// An isolated experiment, never used for drawing the tree. Can WebGPU replace
// the orientation calculation while retaining the original Float32 inputs to
// WebGL? Include the cost of making the output available to that renderer.
import {orientInWind,windState} from '../lib/orientation.js';

const source=`
struct Blade { axis:vec4f, shelter:vec4f, joint:vec4f }
struct Pose { frame:vec4f, end:vec4f }
struct Wind { flow:vec4f, shape:vec4f }
@group(0) @binding(0) var<storage,read> blades:array<Blade>;
@group(0) @binding(1) var<storage,read> poses:array<Pose>;
@group(0) @binding(2) var<uniform> wind:Wind;
@group(0) @binding(3) var<storage,read_write> result:array<vec2f>;
@compute @workgroup_size(128)
fn main(@builtin(global_invocation_id) gid:vec3u) {
  let i=gid.x;
  if(i>=arrayLength(&blades)){return;}
  let b=blades[i];
  let p=poses[u32(b.joint.x)];
  let q=p.frame;
  let h=wind.flow.xy;
  let shelter=vec2f(select(b.shelter.x,b.shelter.y,h.x<0.),
                     select(b.shelter.z,b.shelter.w,h.y<0.));
  let u=wind.flow.z*dot(abs(h),shelter)/(abs(h.x)+abs(h.y));
  let a=b.axis.xyz;
  let t=2.*cross(q.xyz,a);
  let v=a+q.w*t+cross(q.xyz,t);
  let facing=dot(h,v.xz);
  let phase=.58*p.end.y-.83*dot(h,p.end.xz)+p.end.w*.19;
  let wave=sin(wind.flow.w*4.1+phase);
  let flutter=sin(wind.flow.w*8.3+phase+f32(i)*.65);
  let pressure=.185*u*u*facing*abs(facing);
  let twist=wind.shape.x*u*(.078*wave+.047*flutter+.088*facing);
  let angle=pressure+u*(.071*wave+.029*flutter)-
    wind.shape.y*wind.shape.z*wind.shape.w*v.y*min(1.28,b.axis.w/.17);
  result[i]=vec2f(angle,twist);
}`;

function measure(a){
  const sorted=a.slice().sort((x,y)=>x-y);
  return {median:sorted[Math.ceil(.5*a.length)-1],p95:sorted[Math.ceil(.95*a.length)-1],
    mean:a.reduce((n,x)=>n+x,0)/a.length};
}
export async function experiment(adapter,tree,solver){
  if(!adapter)return {available:false};
  const device=await adapter.requestDevice();
  const {blades,shelter}=solver, n=blades.length;
  const inputs=new Float32Array(n*12),poses=new Float32Array(tree.nodes.length*8);
  const ref=new Float32Array(n*2),actual=new Float32Array(ref.length);
  for(const b of blades){
    b.normal.toArray(inputs,b.id*12);
    inputs[b.id*12+3]=b.L;
    inputs.set(shelter.subarray(4*b.id,4*b.id+4),b.id*12+4);
    inputs[b.id*12+8]=b.node;
  }
  const make=(size,usage)=>device.createBuffer({size,usage});
  const U=GPUBufferUsage;
  const buffers=[
    make(inputs.byteLength,U.STORAGE|U.COPY_DST),
    make(poses.byteLength,U.STORAGE|U.COPY_DST),
    make(32,U.UNIFORM|U.COPY_DST),
    make(ref.byteLength,U.STORAGE|U.COPY_SRC)
  ];
  const read=make(ref.byteLength,U.MAP_READ|U.COPY_DST);
  const module=device.createShaderModule({code:source});
  const pipeline=await device.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint:'main'}});
  const group=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),
    entries:buffers.map((buffer,binding)=>({binding,resource:{buffer}}))});
  device.queue.writeBuffer(buffers[0],0,inputs);
  const cpu=[],gpu=[];
  let maxError=0,different=0;
  for(let i=-8;i<80;i++){
    tree.step();
    const w=windState(tree),t0=performance.now();
    for(const b of blades){
      orientInWind(tree.nodes[b.node],b,w,shelter);
      ref[2*b.id]=b.base;
      ref[2*b.id+1]=b.twist;
    }
    const t1=performance.now();
    for(const node of tree.nodes){
      node.frame.toArray(poses,8*node.id);
      node.end.toArray(poses,8*node.id+4);
      poses[8*node.id+7]=node.phase;
    }
    device.queue.writeBuffer(buffers[1],0,poses);
    device.queue.writeBuffer(buffers[2],0,new Float32Array([w.x,w.z,w.strength,w.clock,w.habit.torsion,w.habit.droop,w.gravity,w.area]));
    const commands=device.createCommandEncoder();
    const pass=commands.beginComputePass();
    pass.setPipeline(pipeline);
    pass.setBindGroup(0,group);
    pass.dispatchWorkgroups(Math.ceil(n/128));
    pass.end();
    commands.copyBufferToBuffer(buffers[3],0,read,0,ref.byteLength);
    device.queue.submit([commands.finish()]);
    await read.mapAsync(GPUMapMode.READ);
    actual.set(new Float32Array(read.getMappedRange()));
    read.unmap();
    const t2=performance.now();
    if(i<0)continue;
    cpu.push(t1-t0);gpu.push(t2-t1);
    for(let k=0;k<ref.length;k++){
      if(!Number.isFinite(actual[k]))throw Error('Nonfinite GPU angle');
      if(actual[k]!==ref[k])different++;
      maxError=Math.max(maxError,Math.abs(actual[k]-ref[k]));
    }
  }
  for(const b of buffers)b.destroy();
  read.destroy();
  device.destroy();
  return {available:true,leaves:n,frames:cpu.length,jsMs:measure(cpu),webgpuWithTransferMs:measure(gpu),
    compared:ref.length*cpu.length,different,maxAbsoluteRadians:maxError};
}
