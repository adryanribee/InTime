export default {
  serverExternalPackages: ['@tensorflow/tfjs', '@tensorflow/tfjs-backend-wasm', '@vladmandic/face-api', 'jpeg-js'],
  outputFileTracingIncludes: {
    '/api/punch': [
      './node_modules/@tensorflow/tfjs-backend-wasm/dist/*.wasm',
      './node_modules/@vladmandic/face-api/model/tiny_face_detector*',
      './node_modules/@vladmandic/face-api/model/face_landmark_68_model*',
      './node_modules/@vladmandic/face-api/model/face_recognition*'
    ]
  }
};
