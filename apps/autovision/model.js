const sdk='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14'
const weights='https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float32/1/efficientdet_lite0.tflite'
const name='autovision-models-v1'
export async function clearModel(){
  if(globalThis.caches) await caches.delete(name)
}

// Only called from the download button. Use the same byte path online and offline.
export async function loadModel(progress) {
  const cache=await globalThis.caches?.open(name).catch(()=>null)
  let saved=!!cache
  const urls=[]
  async function bytes(url) {
    const hit=await cache?.match(url)
    if(hit) return hit.arrayBuffer()
    const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',
      cache:'no-store',signal:AbortSignal.timeout(90000)})
    if(!response.ok) throw Error('Download failed ('+response.status+')')
    const data=await response.arrayBuffer()
    if(cache) await cache.put(url,new Response(data)).catch(()=>{saved=false})
    return data
  }
  async function local(url,type='text/javascript') {
    const blob=URL.createObjectURL(new Blob([await bytes(url)],{type}))
    urls.push(blob)
    return blob
  }
  try {
    progress('Loading MediaPipe…')
    const vision=await import(await local(sdk+'/vision_bundle.mjs'))
    const paths=await vision.FilesetResolver.forVisionTasks(sdk+'/wasm')
    progress('Loading WebAssembly…')
    const wasmLoaderPath=await local(paths.wasmLoaderPath)
    const wasmBinaryPath=await local(paths.wasmBinaryPath,'application/wasm')
    progress('Loading model weights…')
    const modelAssetBuffer=new Uint8Array(await bytes(weights))
    progress('Starting inference…')
    const task=await vision.ObjectDetector.createFromOptions(
      {wasmLoaderPath,wasmBinaryPath},
      {baseOptions:{modelAssetBuffer},runningMode:'IMAGE',scoreThreshold:.1,maxResults:30})
    return {task,saved}
  } finally {
    urls.forEach(url=>URL.revokeObjectURL(url))
  }
}
