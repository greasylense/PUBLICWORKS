// Run landmark inference off the rendering thread so music and preview stay responsive.
let vision,handDetector,faceDetector;
self.onmessage=async({data})=>{
  if(data.type==='init'){
    try{
      const {FilesetResolver,HandLandmarker,FaceLandmarker}=await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/vision_bundle.mjs');
      vision=await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm');
      const results=await Promise.allSettled([
        HandLandmarker.createFromOptions(vision,{baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',delegate:'CPU'},runningMode:'VIDEO',numHands:2,minHandDetectionConfidence:.6,minTrackingConfidence:.6}),
        FaceLandmarker.createFromOptions(vision,{baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',delegate:'CPU'},runningMode:'VIDEO',numFaces:1,outputFaceBlendshapes:true,minFaceDetectionConfidence:.6,minTrackingConfidence:.6})
      ]);
      handDetector=results[0].status==='fulfilled'?results[0].value:null;
      faceDetector=results[1].status==='fulfilled'?results[1].value:null;
      self.postMessage({type:'ready',hands:!!handDetector,face:!!faceDetector});
    }catch(error){self.postMessage({type:'error',message:'Tracking models could not load. Check your connection and retry.'})}
  }
  if(data.type==='frame'){
    try{
      const hands=data.hands&&handDetector?handDetector.detectForVideo(data.frame,data.timestamp).landmarks:[];
      const result=data.face&&faceDetector?faceDetector.detectForVideo(data.frame,data.timestamp):null;
      self.postMessage({type:'result',hands,face:result?.faceLandmarks?.[0]||[],expressions:result?.faceBlendshapes?.[0]?.categories||[],timestamp:data.timestamp});
    }catch(error){self.postMessage({type:'error',message:'Tracking stopped. Turn tracking off and on to retry.'})}
    finally{data.frame.close()}
  }
};
