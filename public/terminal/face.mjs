let loading;
export function loadModels(){
 if(!loading){
  const base=new URL('./vendor/model',import.meta.url).href;
  loading=Promise.all([faceapi.nets.tinyFaceDetector,faceapi.nets.faceLandmark68Net,faceapi.nets.faceRecognitionNet].map(net=>net.loadFromUri(base))).catch(e=>{loading=null;throw e;});
 }
 return loading;
}
export function detect(source){
 return faceapi.detectAllFaces(source,new faceapi.TinyFaceDetectorOptions({inputSize:320,scoreThreshold:0.5})).withFaceLandmarks().withFaceDescriptors();
}
