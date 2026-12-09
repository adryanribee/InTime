let loading;
export function loadModels(){
 if(!loading){
  const base=new URL('./vendor/model',import.meta.url).href;
  loading=Promise.all([faceapi.nets.tinyFaceDetector,faceapi.nets.faceLandmark68Net,faceapi.nets.faceRecognitionNet].map(net=>net.loadFromUri(base))).catch(e=>{loading=null;throw e;});
 }
 return loading;
}
export function landmarks(source){
 return faceapi.detectAllFaces(source,new faceapi.TinyFaceDetectorOptions({inputSize:320,scoreThreshold:0.5})).withFaceLandmarks();
}

export function detect(source){
 return landmarks(source).withFaceDescriptors();
}
export async function describe(frame, face){
 const task = new faceapi.ComputeAllFaceDescriptorsTask(Promise.resolve([face]),frame);
 const [result] = await task.run();
 return result.descriptor;
}
