
import * as faceapi from '@vladmandic/face-api';

/**
 * Local Face Recognition Service using face-api.js (TensorFlow.js)
 * This replaces third-party APIs with free, open-source local processing.
 */

const MODEL_URL = 'https://cdn.jsdelivr.net/gh/vladmandic/face-api/model/';

let isModelLoaded = false;

export const loadModels = async () => {
  if (isModelLoaded) return;
  
  try {
    await Promise.all([
      faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URL), // Accurate but heavy
      faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL), // Fast but light
      faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
      faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL)
    ]);
    isModelLoaded = true;
    console.log("✅ Local Face-API models (SSD & Tiny) loaded successfully");
  } catch (error) {
    console.error("❌ Failed to load Face-API models:", error);
  }
};

/**
 * Extracts a facial descriptor (128-float array) from an image
 */
export const extractFaceDescriptor = async (imageSrc: string | HTMLImageElement): Promise<Float32Array | null> => {
  await loadModels();
  
  const img = typeof imageSrc === 'string' ? await faceapi.fetchImage(imageSrc) : imageSrc;
  
  const detection = await faceapi.detectSingleFace(img, new faceapi.TinyFaceDetectorOptions())
    .withFaceLandmarks()
    .withFaceDescriptor();
    
  return detection ? detection.descriptor : null;
};

/**
 * Scans a classroom photo and identifies students by comparing their facial descriptors
 */
export const identifyStudentsLocally = async (
  classroomImageBase64: string,
  labeledDescriptors: { label: string, descriptor: Float32Array }[],
  useHighAccuracy: boolean = false
) => {
  await loadModels();
  
  const img = await faceapi.fetchImage(classroomImageBase64);
  
  // Choose detector based on accuracy needs
  // TinyFaceDetector for speed, SSD Mobilenet for precision (multiple small faces)
  const detectorOptions = useHighAccuracy 
    ? new faceapi.SsdMobilenetv1Options({ minConfidence: 0.4 }) 
    : new faceapi.TinyFaceDetectorOptions({ inputSize: 512, scoreThreshold: 0.3 });

  const detections = await faceapi.detectAllFaces(img, detectorOptions)
    .withFaceLandmarks()
    .withFaceDescriptors();
    
  if (!detections.length) return [];
  
  // Create a FaceMatcher with our registered students
  // If no students are provided, we just return the counts
  if (!labeledDescriptors.length) {
    return detections.map(() => ({ label: 'unknown', distance: 1 }));
  }
  
  const faceMatcher = new faceapi.FaceMatcher(
    labeledDescriptors.map(ld => new faceapi.LabeledFaceDescriptors(ld.label, [ld.descriptor])),
    0.6 // Distance threshold (Lower is stricter)
  );
  
  const results = detections.map(d => {
    const bestMatch = faceMatcher.findBestMatch(d.descriptor);
    return {
      label: bestMatch.label,
      distance: bestMatch.distance,
      box: d.detection.box
    };
  });
  
  return results;
};

/**
 * Compare two face descriptors locally
 */
export const compareFaceDescriptors = (descriptor1: Float32Array, descriptor2: Float32Array): boolean => {
  const distance = faceapi.euclideanDistance(descriptor1, descriptor2);
  return distance < 0.6; // Same threshold as the matcher
};
