// Keep a single hardware encoder attached to the live WebGL drawing buffer.
// Deliver one access unit per simulation tick, in presentation order.
export async function avcCapture(canvas,fps,bitrate=155000000){
  const config={codec:'avc1.640034',width:canvas.width,height:canvas.height,
    bitrate,framerate:fps,hardwareAcceleration:'prefer-hardware',
    latencyMode:'realtime',avc:{format:'annexb'}};
  if(!(await VideoEncoder.isConfigSupported(config)).supported)throw Error('AVC unsupported');
  const time=i=>Math.round(i*1e6/fps);
  let error,output=0,sent=0,pending=Promise.resolve();
  const encoder=new VideoEncoder({
    error:e=>{error=e;},
    output(chunk){
      // WebKit may round a timestamp down by one microsecond on its way
      // through the platform's media clock. A missing tick costs 16667 µs.
      if(Math.abs(chunk.timestamp-time(output))>2)error=Error(
        'AVC timestamp '+chunk.timestamp+' for frame '+output+' expected '+time(output));
      const bytes=new Uint8Array(chunk.byteLength);
      chunk.copyTo(bytes);
      const index=output++;
      pending=pending.then(async()=>{
        let binary;
        if(bytes.toBase64)binary=bytes.toBase64();
        else{
          let s='';
          for(let n=0;n<bytes.length;n+=8192)s+=String.fromCharCode(...bytes.subarray(n,n+8192));
          binary=btoa(s);
        }
        await window.report({binary,log:index%60===0?'AVC frame '+index:undefined});
        sent++;
      });
    }
  });
  encoder.configure(config);
  async function flush(){
    if(error)throw error;
    await encoder.flush();
    await pending;
    if(error)throw error;
  }
  return {async frame(i){
    const frame=new VideoFrame(canvas,{timestamp:time(i),duration:time(i+1)-time(i)});
    try{encoder.encode(frame,{keyFrame:i%(2*fps)===0});}finally{frame.close();}
    if(i-sent>4)await flush();
    if(error)throw error;
  },async finish(count){
    await flush();
    encoder.close();
    if(sent!==count)throw Error('Incorrect number of frames '+sent+' / '+count);
  }};
}
