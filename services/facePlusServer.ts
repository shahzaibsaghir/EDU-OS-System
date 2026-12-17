import { Express, NextFunction, Request, Response } from 'express';
import { extractTenantSession } from './tenantAuthServer';
import { verifyAttendanceHubBearerTokenAsync } from './platformAdminAuthServer';

const FACESET_OUTER_ID = 'orasoft_classroom_gallery';

function getFacePlusCredentials(): { apiKey: string; apiSecret: string } | null {
  const apiKey = (process.env.FACEPLUSPLUS_API_KEY || '').trim();
  const apiSecret = (process.env.FACEPLUSPLUS_API_SECRET || '').trim();
  if (!apiKey || !apiSecret) return null;
  return { apiKey, apiSecret };
}

function stripBase64Prefix(raw: string): string {
  return raw.includes(',') ? raw.split(',')[1] : raw;
}

async function requireTenantOrHubAuth(req: Request, res: Response, next: NextFunction) {
  const tenant = extractTenantSession(req);
  if (tenant) return next();

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const raw = authHeader.slice(7).trim();
    if (raw.startsWith('eduos_hub_')) {
      const check = await verifyAttendanceHubBearerTokenAsync(raw);
      if (check.valid) return next();
    }
  }
  return res.status(401).json({ error: 'Authenticated tenant or Attendance Hub session required.' });
}

export function registerFacePlusRoutes(app: Express) {
  app.post('/api/face/liveness', requireTenantOrHubAuth, async (req: Request, res: Response) => {
    const creds = getFacePlusCredentials();
    if (!creds) {
      return res.json({
        ok: false,
        configured: false,
        isLive: false,
        error: 'Face++ server credentials are not configured.',
      });
    }
    const { imageBase64 } = req.body || {};
    if (!imageBase64 || typeof imageBase64 !== 'string') {
      return res.status(400).json({ error: 'imageBase64 is required.' });
    }

    try {
      const body = new URLSearchParams({
        api_key: creds.apiKey,
        api_secret: creds.apiSecret,
        image_base64: stripBase64Prefix(imageBase64),
        return_attributes: 'blur,eyestatus,facequality,liveness',
      });
      const response = await fetch('https://api-us.faceplusplus.com/facepp/v3/detect', {
        method: 'POST',
        body,
      });
      const data = await response.json();
      if (data.error_message) {
        return res.json({ ok: false, configured: true, isLive: false, error: data.error_message });
      }
      if (data.faces && data.faces.length > 0) {
        const face = data.faces[0].attributes || {};
        const isGoodQuality = (face.facequality?.value ?? 0) > 65;
        const isNotBlurry = (face.blur?.blurness?.value ?? 100) < 40;
        const livenessScore = face.liveness?.liveness_score ?? 100;
        const isLive = livenessScore > 50;
        return res.json({
          ok: true,
          configured: true,
          isLive: Boolean(isGoodQuality && isNotBlurry && isLive),
        });
      }
      return res.json({ ok: true, configured: true, isLive: false });
    } catch (err: any) {
      return res.status(502).json({
        ok: false,
        configured: true,
        isLive: false,
        error: err.message || 'Face++ request failed.',
      });
    }
  });

  app.post('/api/face/detect', requireTenantOrHubAuth, async (req: Request, res: Response) => {
    const creds = getFacePlusCredentials();
    if (!creds) {
      return res.json({ ok: false, configured: false, faceToken: null });
    }
    const { imageBase64 } = req.body || {};
    if (!imageBase64 || typeof imageBase64 !== 'string') {
      return res.status(400).json({ error: 'imageBase64 is required.' });
    }

    try {
      const body = new URLSearchParams({
        api_key: creds.apiKey,
        api_secret: creds.apiSecret,
        image_base64: stripBase64Prefix(imageBase64),
      });
      const response = await fetch('https://api-us.faceplusplus.com/facepp/v3/detect', {
        method: 'POST',
        body,
      });
      const data = await response.json();
      const faceToken = data.faces?.[0]?.face_token || null;
      return res.json({ ok: true, configured: true, faceToken });
    } catch (err: any) {
      return res.status(502).json({ ok: false, faceToken: null, error: err.message });
    }
  });

  app.post('/api/face/enroll', requireTenantOrHubAuth, async (req: Request, res: Response) => {
    const creds = getFacePlusCredentials();
    if (!creds) {
      return res.json({ ok: false, configured: false, enrolled: false });
    }
    const { faceToken, outerId = FACESET_OUTER_ID } = req.body || {};
    if (!faceToken || typeof faceToken !== 'string') {
      return res.status(400).json({ error: 'faceToken is required.' });
    }

    try {
      await fetch('https://api-us.faceplusplus.com/facepp/v3/faceset/create', {
        method: 'POST',
        body: new URLSearchParams({
          api_key: creds.apiKey,
          api_secret: creds.apiSecret,
          outer_id: String(outerId),
        }),
      });

      const response = await fetch('https://api-us.faceplusplus.com/facepp/v3/faceset/addface', {
        method: 'POST',
        body: new URLSearchParams({
          api_key: creds.apiKey,
          api_secret: creds.apiSecret,
          outer_id: String(outerId),
          face_tokens: faceToken,
        }),
      });
      const data = await response.json();
      return res.json({ ok: true, configured: true, enrolled: Boolean(data.face_added) });
    } catch (err: any) {
      return res.status(502).json({ ok: false, enrolled: false, error: err.message });
    }
  });

  app.post('/api/face/search', requireTenantOrHubAuth, async (req: Request, res: Response) => {
    const creds = getFacePlusCredentials();
    if (!creds) {
      return res.json({ ok: false, configured: false, results: [] });
    }
    const { imageBase64, outerId = FACESET_OUTER_ID } = req.body || {};
    if (!imageBase64 || typeof imageBase64 !== 'string') {
      return res.status(400).json({ error: 'imageBase64 is required.' });
    }

    try {
      const response = await fetch('https://api-us.faceplusplus.com/facepp/v3/search', {
        method: 'POST',
        body: new URLSearchParams({
          api_key: creds.apiKey,
          api_secret: creds.apiSecret,
          image_base64: stripBase64Prefix(imageBase64),
          outer_id: String(outerId),
        }),
      });
      const data = await response.json();
      const results = Array.isArray(data.results)
        ? data.results.map((r: any) => ({
            face_token: r.face_token,
            confidence: r.confidence,
          }))
        : [];
      return res.json({ ok: true, configured: true, results });
    } catch (err: any) {
      return res.status(502).json({ ok: false, results: [], error: err.message });
    }
  });

  app.post('/api/face/compare', requireTenantOrHubAuth, async (req: Request, res: Response) => {
    const creds = getFacePlusCredentials();
    if (!creds) {
      return res.json({ ok: false, configured: false, match: false });
    }
    const { face1Base64, face2Base64 } = req.body || {};
    if (!face1Base64 || !face2Base64) {
      return res.status(400).json({ error: 'Both face1Base64 and face2Base64 are required.' });
    }

    try {
      const response = await fetch('https://api-us.faceplusplus.com/facepp/v3/compare', {
        method: 'POST',
        body: new URLSearchParams({
          api_key: creds.apiKey,
          api_secret: creds.apiSecret,
          image_base64_1: stripBase64Prefix(String(face1Base64)),
          image_base64_2: stripBase64Prefix(String(face2Base64)),
        }),
      });
      const data = await response.json();
      const confidence = Number(data.confidence || 0);
      return res.json({
        ok: true,
        configured: true,
        confidence,
        match: confidence > 75,
      });
    } catch (err: any) {
      return res.status(502).json({ ok: false, match: false, error: err.message });
    }
  });
}
