import {mkdir,copyFile} from 'node:fs/promises';
const source='node_modules/@vladmandic/face-api';
const out='public/terminal/vendor';
await mkdir(out+'/model',{recursive:true});
await copyFile(source+'/dist/face-api.js',out+'/face-api.js');
await copyFile(source+'/LICENSE',out+'/LICENSE');
for (const name of ['tiny_face_detector_model','face_landmark_68_model','face_recognition_model']) {
 for (const suffix of ['.bin','-weights_manifest.json']) {
  await copyFile(source+'/model/'+name+suffix,out+'/model/'+name+suffix);
 }
}
