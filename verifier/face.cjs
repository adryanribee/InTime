const path = require('node:path');
const jpeg = require('jpeg-js');
const tf = require('@tensorflow/tfjs');
const wasm = require('@tensorflow/tfjs-backend-wasm');
const faceapi = require('@vladmandic/face-api/dist/face-api.node-wasm.js');

let initialized;
async function initialize() {
  wasm.setThreadsCount(1);
  const wasmDir = path.join(process.cwd(), 'node_modules/@tensorflow/tfjs-backend-wasm/dist');
  wasm.setWasmPaths(wasmDir + path.sep);
  if (!await tf.setBackend('wasm')) throw new Error('Backend facial indisponível');
  await tf.ready();
  const models = path.join(process.cwd(), 'node_modules/@vladmandic/face-api/model');
  await Promise.all([faceapi.nets.tinyFaceDetector, faceapi.nets.faceLandmark68Net, faceapi.nets.faceRecognitionNet]
    .map(net => net.loadFromDisk(models)));
}

async function descriptor(encoded) {
  if (!initialized) initialized = initialize().catch(error => { initialized = undefined; throw error; });
  await initialized;
  let image;
  try {
    image = jpeg.decode(Buffer.from(encoded, 'base64'), {
      useTArray: true, formatAsRGBA: false, maxResolutionInMP: 0.41, maxMemoryUsageInMB: 48
    });
  } catch { return null; }
  if (Math.max(image.width, image.height) > 640) return null;
  const tensor = tf.tensor3d(image.data, [image.height, image.width, 3], 'int32');
  try {
    const faces = await faceapi.detectAllFaces(tensor, new faceapi.TinyFaceDetectorOptions({
      inputSize: 320, scoreThreshold: 0.5
    })).withFaceLandmarks().withFaceDescriptors();
    return faces.length === 1 ? faces[0].descriptor : null;
  } finally { tensor.dispose(); }
}

async function verified(capture, reference) {
  const live = await descriptor(capture);
  if (!live) return false;
  const enrolled = await descriptor(reference);
  return !!enrolled && faceapi.euclideanDistance(live, enrolled) <= 0.48;
}
module.exports = { verified };
