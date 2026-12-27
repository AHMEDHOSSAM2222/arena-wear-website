// Loaded exclusively in the browser when a shopper selects their own photo.
export async function findPose(image){
  const {FilesetResolver,PoseLandmarker}=await import('@mediapipe/tasks-vision')
  const runtime=await FilesetResolver.forVisionTasks('/fitting/wasm')
  const detector=await PoseLandmarker.createFromOptions(runtime,{
    baseOptions:{modelAssetPath:'/fitting/pose.task'},runningMode:'IMAGE',numPoses:2
  })
  try{
    return detector.detect(image).landmarks
  }finally{detector.close()}
}
