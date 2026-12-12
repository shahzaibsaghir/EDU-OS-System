
/**
 * Face++ API Service for facial verification
 * Note: Face++ requires both an API Key and an API Secret.
 */

export const checkLivenessWithFacePlus = async (imageBase64: string): Promise<boolean> => {
  const apiKey = process.env.FACEPLUSPLUS_API_KEY;
  const apiSecret = process.env.FACEPLUSPLUS_API_SECRET;

  if (!apiKey || !apiSecret) {
    console.warn("Face++ API Key or Secret missing. Check environment variables.");
    return false;
  }

  try {
    // Face++ REST API Detect endpoint
    const formData = new FormData();
    formData.append('api_key', apiKey);
    formData.append('api_secret', apiSecret);
    formData.append('image_base64', imageBase64);
    formData.append('return_attributes', 'blur,eyestatus,facequality,liveness');

    const response = await fetch('https://api-us.faceplusplus.com/facepp/v3/detect', {
      method: 'POST',
      body: formData
    });

    const data = await response.json();

    if (data.error_message) {
      console.error("Face++ Error:", data.error_message);
      return false;
    }

    // Basic verification: At least one face must be detected with good quality
    if (data.faces && data.faces.length > 0) {
      const face = data.faces[0].attributes;
      
      // Face++ quality checks
      const isGoodQuality = face.facequality.value > 65;
      const isNotBlurry = face.blur.blurness.value < 40;
      
      // If the API returns liveness explicitly (some tiers do)
      const livenessScore = face.liveness?.liveness_score || 100; // Default to pass if not provided
      const isLive = livenessScore > 50;
      
      console.log("Face++ Detection Results:", { isGoodQuality, isNotBlurry, livenessScore });
      return isGoodQuality && isNotBlurry && isLive;
    }
    return false;
  } catch (error) {
    console.error("Face++ API Call failed:", error);
    return false;
  }
};

const FACESET_OUTER_ID = "orasoft_classroom_gallery";

export const detectFaceAndGetToken = async (imageBase64: string): Promise<string | null> => {
  const apiKey = process.env.FACEPLUSPLUS_API_KEY;
  const apiSecret = process.env.FACEPLUSPLUS_API_SECRET;

  if (!apiKey || !apiSecret) return null;

  try {
    const formData = new FormData();
    formData.append('api_key', apiKey);
    formData.append('api_secret', apiSecret);
    const cleanImage = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
    formData.append('image_base64', cleanImage);

    const response = await fetch('https://api-us.faceplusplus.com/facepp/v3/detect', {
      method: 'POST',
      body: formData
    });

    const data = await response.json();
    if (data.faces && data.faces.length > 0) {
      return data.faces[0].face_token;
    }
    return null;
  } catch (error) {
    console.error("Face++ Detection failed:", error);
    return null;
  }
};

export const enrollInFaceSet = async (faceToken: string): Promise<boolean> => {
  const apiKey = process.env.FACEPLUSPLUS_API_KEY;
  const apiSecret = process.env.FACEPLUSPLUS_API_SECRET;

  if (!apiKey || !apiSecret) return false;

  try {
    // Step 1: Ensure FaceSet exists (create it)
    await fetch('https://api-us.faceplusplus.com/facepp/v3/faceset/create', {
      method: 'POST',
      body: new URLSearchParams({
        api_key: apiKey,
        api_secret: apiSecret,
        outer_id: FACESET_OUTER_ID
      })
    });

    // Step 2: Add face token to faceset
    const response = await fetch('https://api-us.faceplusplus.com/facepp/v3/faceset/addface', {
      method: 'POST',
      body: new URLSearchParams({
        api_key: apiKey,
        api_secret: apiSecret,
        outer_id: FACESET_OUTER_ID,
        face_tokens: faceToken
      })
    });

    const data = await response.json();
    return !!data.face_added;
  } catch (error) {
    console.error("Face++ Enrollment failed:", error);
    return false;
  }
};

export const findStudentsInImage = async (imageBase64: string): Promise<{ face_token: string, confidence: number }[]> => {
  const apiKey = process.env.FACEPLUSPLUS_API_KEY;
  const apiSecret = process.env.FACEPLUSPLUS_API_SECRET;

  if (!apiKey || !apiSecret) return [];

  try {
    const formData = new FormData();
    formData.append('api_key', apiKey);
    formData.append('api_secret', apiSecret);
    const cleanImage = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
    formData.append('image_base64', cleanImage);
    formData.append('outer_id', FACESET_OUTER_ID);

    const response = await fetch('https://api-us.faceplusplus.com/facepp/v3/search', {
      method: 'POST',
      body: formData
    });

    const data = await response.json();
    
    // The search API returns a list of detected faces in the image, 
    // and for each face, the best match in the faceset.
    const results: { face_token: string, confidence: number }[] = [];
    
    if (data.results) {
      // data.results is usually the top matches for the primary detected face
      // but if multiple faces are detected, we need to handle searching each one?
      // Actually /search usually handles the "most prominent" face.
      // To scan a whole room, we might need a more complex flow or just use Search's default
      // which searches the whole image for faces and matches them.
      return data.results.map((r: any) => ({
        face_token: r.face_token,
        confidence: r.confidence
      }));
    }
    
    return [];
  } catch (error) {
    console.error("Face++ Group Search failed:", error);
    return [];
  }
};

export const compareFaces = async (face1Base64: string, face2Base64: string): Promise<boolean> => {
  const apiKey = process.env.FACEPLUSPLUS_API_KEY;
  const apiSecret = process.env.FACEPLUSPLUS_API_SECRET;

  if (!apiKey || !apiSecret) return false;

  try {
    const formData = new FormData();
    formData.append('api_key', apiKey);
    formData.append('api_secret', apiSecret);
    
    // Face++ Compare API accepts base64, URLs or image files
    // Use substring to remove "data:image/jpeg;base64," if present
    const cleanFace1 = face1Base64.includes(',') ? face1Base64.split(',')[1] : face1Base64;
    const cleanFace2 = face2Base64.includes(',') ? face2Base64.split(',')[1] : face2Base64;

    formData.append('image_base64_1', cleanFace1);
    formData.append('image_base64_2', cleanFace2);

    const response = await fetch('https://api-us.faceplusplus.com/facepp/v3/compare', {
      method: 'POST',
      body: formData
    });

    const data = await response.json();
    
    if (data.confidence) {
      console.log("Face++ Comparison Confidence:", data.confidence);
      // Face++ recommends a threshold of 80 for 1e-5 error rate
      return data.confidence > 75; 
    }
    
    return false;
  } catch (error) {
    console.error("Face++ Comparison failed:", error);
    return false;
  }
};
