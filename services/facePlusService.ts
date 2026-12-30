/**
 * Face++ Client Service (Backend Proxy Mode)
 * All Face++ API keys & secrets stay strictly on the server (`/api/face/*`).
 */

let activeFaceAuthToken: string | null = null;
let cachedFacePlusConfigured: boolean | null = null;
let cachedHealthPromise: Promise<Record<string, any>> | null = null;
let cachedHealthExpiresAt = 0;

export const fetchHealthDiagnostics = async (): Promise<Record<string, any>> => {
  const now = Date.now();
  if (cachedHealthPromise && now < cachedHealthExpiresAt) {
    return cachedHealthPromise;
  }
  cachedHealthExpiresAt = now + 30_000;
  cachedHealthPromise = fetch('/api/health', { credentials: 'include' })
    .then(async (res) => {
      const data = await res.json().catch(() => ({}));
      if (typeof data?.facePlusConfigured === 'boolean') {
        cachedFacePlusConfigured = data.facePlusConfigured;
      }
      return data;
    })
    .catch(() => {
      cachedHealthPromise = null;
      cachedHealthExpiresAt = 0;
      return {};
    });
  return cachedHealthPromise;
};

export const setFaceAuthToken = (token: string | null) => {
  activeFaceAuthToken = token;
};

export const isFacePlusConfigured = async (): Promise<boolean> => {
  if (cachedFacePlusConfigured !== null) return cachedFacePlusConfigured;
  const data = await fetchHealthDiagnostics();
  cachedFacePlusConfigured = Boolean(data?.facePlusConfigured);
  return cachedFacePlusConfigured;
};

function buildFaceHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'EduOS-Platform',
  };
  if (activeFaceAuthToken) {
    headers.Authorization = `Bearer ${activeFaceAuthToken}`;
  }
  return headers;
}

export const checkLivenessWithFacePlus = async (imageBase64: string): Promise<boolean> => {
  try {
    const response = await fetch('/api/face/liveness', {
      method: 'POST',
      headers: buildFaceHeaders(),
      credentials: 'include',
      body: JSON.stringify({ imageBase64 }),
    });
    if (!response.ok) return false;
    const data = await response.json();
    return Boolean(data.isLive);
  } catch (error) {
    console.error('Face++ Liveness proxy failed:', error);
    return false;
  }
};

export const detectFaceAndGetToken = async (imageBase64: string): Promise<string | null> => {
  try {
    const response = await fetch('/api/face/detect', {
      method: 'POST',
      headers: buildFaceHeaders(),
      credentials: 'include',
      body: JSON.stringify({ imageBase64 }),
    });
    if (!response.ok) return null;
    const data = await response.json();
    return data.faceToken || null;
  } catch (error) {
    console.error('Face++ Detection proxy failed:', error);
    return null;
  }
};

export const enrollInFaceSet = async (faceToken: string): Promise<boolean> => {
  try {
    const response = await fetch('/api/face/enroll', {
      method: 'POST',
      headers: buildFaceHeaders(),
      credentials: 'include',
      body: JSON.stringify({ faceToken }),
    });
    if (!response.ok) return false;
    const data = await response.json();
    return Boolean(data.enrolled);
  } catch (error) {
    console.error('Face++ Enrollment proxy failed:', error);
    return false;
  }
};

export const findStudentsInImage = async (
  imageBase64: string
): Promise<{ face_token: string; confidence: number }[]> => {
  try {
    const response = await fetch('/api/face/search', {
      method: 'POST',
      headers: buildFaceHeaders(),
      credentials: 'include',
      body: JSON.stringify({ imageBase64 }),
    });
    if (!response.ok) return [];
    const data = await response.json();
    return Array.isArray(data.results) ? data.results : [];
  } catch (error) {
    console.error('Face++ Group Search proxy failed:', error);
    return [];
  }
};

export const compareFaces = async (
  face1Base64: string,
  face2Base64: string
): Promise<boolean> => {
  try {
    const response = await fetch('/api/face/compare', {
      method: 'POST',
      headers: buildFaceHeaders(),
      credentials: 'include',
      body: JSON.stringify({ face1Base64, face2Base64 }),
    });
    if (!response.ok) return false;
    const data = await response.json();
    return Boolean(data.match);
  } catch (error) {
    console.error('Face++ Comparison proxy failed:', error);
    return false;
  }
};
