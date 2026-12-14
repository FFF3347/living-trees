// Keep the studio's older film scripts callable with their existing shot
// functions. A macro shot uses the same drawing buffer as a wide shot.
export function closeUpLens(renderer) {
  return (scene,camera)=>renderer.render(scene,camera);
}

// Match the display density up to a UHD pixel budget. Keep the aspect ratio
// unchanged on portrait displays and respect the current GPU's texture limit.
export function displayDensity(width,height,ratio,limit){
  return Math.min(ratio,Math.sqrt(3840*2160/(width*height)),limit/Math.max(width,height));
}
