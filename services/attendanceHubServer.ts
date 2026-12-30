import crypto from 'crypto';
import { Express, NextFunction, Request, Response } from 'express';
import {
  AttendanceHubDevice,
  AttendanceHubTokenScope,
  AttendanceRecord,
  AutomatedNotification,
  CameraDevice,
  CameraStatus,
  CameraType,
  CheckpointType,
  VerificationMethod,
} from '../types';
import { eduosRepository } from './eduosRepository';
import {
  cameraRepository,
  computeEffectiveCameraStatus,
  isCameraTypeAllowedForHubScope,
  isScanTypeAllowedForCameraType,
  isValidCameraIpOrHost,
  VALID_CAMERA_STATUSES,
  VALID_CAMERA_TYPES,
} from './cameraRepository';
import {
  getPlatformGlobalSettings,
  StoredAttendanceToken,
  verifyAttendanceHubBearerTokenAsync,
} from './platformAdminAuthServer';
import { getActiveHolidayForDate } from '../utils/attendanceIntelligence';

interface HubAuthedRequest extends Request {
  hubToken?: StoredAttendanceToken;
}

async function requireAttendanceHubAuth(req: HubAuthedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  const rawToken =
    authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (!rawToken) {
    return res.status(401).json({ error: 'Attendance Hub Bearer token is required.' });
  }

  const check = await verifyAttendanceHubBearerTokenAsync(rawToken);
  if (!check.valid || !check.record) {
    return res.status(401).json({ error: check.reason || 'Invalid Attendance Hub token.' });
  }

  req.hubToken = check.record;
  return next();
}

function isScopeAllowed(
  scope: AttendanceHubTokenScope,
  scanType: 'gate' | 'gate_exit' | 'class' | 'checkpoint'
): boolean {
  if (scope === 'all_checkpoints') return true;
  if (scope === 'gate_entry') return scanType === 'gate';
  if (scope === 'gate_exit') return scanType === 'gate_exit';
  if (scope === 'classroom_kiosk') return scanType === 'class' || scanType === 'checkpoint';
  return false;
}

export function registerAttendanceHubRoutes(app: Express) {
  // 1. Register or Heartbeat an Attendance Hub Terminal (+ optional connected Cameras)
  app.post(
    '/api/attendance-hub/register',
    requireAttendanceHubAuth,
    async (req: HubAuthedRequest, res: Response) => {
      try {
        const token = req.hubToken!;
        const {
          deviceSerial,
          hubName,
          locationName,
          firmwareVersion = '1.0.0',
          checkpointType,
          cameras: rawCameras,
        } = req.body || {};

        if (!deviceSerial || typeof deviceSerial !== 'string' || !deviceSerial.trim()) {
          return res.status(400).json({ error: 'deviceSerial is required to register an Attendance Hub.' });
        }

        const existing = eduosRepository
          .getAttendanceHubs(token.institutionId)
          .find((h) => h.deviceSerial === deviceSerial.trim() || h.tokenId === token.id);

        const allowedScopes: AttendanceHubTokenScope[] = [
          'gate_entry',
          'gate_exit',
          'classroom_kiosk',
          'all_checkpoints',
        ];
        const safeCheckpoint: AttendanceHubTokenScope =
          checkpointType && allowedScopes.includes(checkpointType)
            ? checkpointType
            : token.scope;

        const nowIso = new Date().toISOString();
        const hub: AttendanceHubDevice = {
          id: existing?.id || `hub-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
          institutionId: token.institutionId,
          campusId: token.campusId,
          tokenId: token.id,
          hubName:
            typeof hubName === 'string' && hubName.trim() ? hubName.trim() : token.hubName,
          deviceSerial: deviceSerial.trim(),
          locationName:
            typeof locationName === 'string' && locationName.trim()
              ? locationName.trim()
              : token.campusName || token.hubName,
          checkpointType: safeCheckpoint,
          firmwareVersion: String(firmwareVersion || '1.0.0'),
          status: 'online',
          registeredAt: existing?.registeredAt || nowIso,
          lastSyncAt: existing?.lastSyncAt,
          lastScanAt: existing?.lastScanAt,
          totalScansProcessed: existing?.totalScansProcessed || 0,
        };

        const saved = eduosRepository.upsertAttendanceHub(hub);
        const registeredCameras: CameraDevice[] = [];
        const rejectedCameras: Array<{ index: number; reason: string }> = [];

        if (Array.isArray(rawCameras)) {
          for (let i = 0; i < rawCameras.length; i++) {
            const c = rawCameras[i] || {};
            const cName = typeof c.cameraName === 'string' ? c.cameraName.trim() : '';
            const cType = c.cameraType as CameraType;
            const cIp = typeof c.cameraIp === 'string' ? c.cameraIp.trim() : '';
            const cLoc =
              typeof c.cameraLocation === 'string' && c.cameraLocation.trim()
                ? c.cameraLocation.trim()
                : saved.locationName;

            if (!cName) {
              rejectedCameras.push({ index: i, reason: 'cameraName is required.' });
              continue;
            }
            if (!VALID_CAMERA_TYPES.includes(cType)) {
              rejectedCameras.push({ index: i, reason: `Invalid cameraType "${c.cameraType}".` });
              continue;
            }
            if (!isCameraTypeAllowedForHubScope(cType, saved.checkpointType)) {
              rejectedCameras.push({
                index: i,
                reason: `cameraType "${cType}" is not permitted under hub scope "${saved.checkpointType}".`,
              });
              continue;
            }
            if (!isValidCameraIpOrHost(cIp)) {
              rejectedCameras.push({ index: i, reason: 'Invalid cameraIp format.' });
              continue;
            }

            const existingCam = await cameraRepository.findCameraInHub(token.institutionId, saved.id, {
              cameraId: typeof c.id === 'string' ? c.id.trim() : undefined,
              cameraName: cName,
            });
            const requestedStatus: CameraStatus = VALID_CAMERA_STATUSES.includes(c.status)
              ? (c.status as CameraStatus)
              : 'online';

            const preservedStatus: CameraStatus =
              existingCam && (existingCam.status === 'disabled' || existingCam.status === 'maintenance')
                ? existingCam.status
                : requestedStatus;

            const savedCam = await cameraRepository.upsertCamera({
              id: existingCam?.id || cameraRepository.newId('cam'),
              institutionId: token.institutionId,
              hubId: saved.id,
              cameraName: cName,
              cameraType: cType,
              cameraIp: cIp,
              cameraLocation: cLoc,
              building: typeof c.building === 'string' ? c.building.trim() : existingCam?.building || '',
              floor: typeof c.floor === 'string' ? c.floor.trim() : existingCam?.floor || '',
              room: typeof c.room === 'string' ? c.room.trim() : existingCam?.room || '',
              status: preservedStatus,
              lastSeenAt: nowIso,
              createdAt: existingCam?.createdAt || nowIso,
              updatedAt: nowIso,
            });

            if (!existingCam || existingCam.status !== preservedStatus) {
              await cameraRepository.appendHealthLog({
                id: cameraRepository.newId('camlog'),
                institutionId: token.institutionId,
                hubId: saved.id,
                cameraId: savedCam.id,
                status: preservedStatus,
                source: 'hub_heartbeat',
                message: existingCam
                  ? `Camera re-registered (${preservedStatus})`
                  : `Camera auto-registered on hub ${saved.hubName}`,
                recordedAt: nowIso,
              });
            }

            registeredCameras.push(savedCam);
          }
        }

        return res.json({
          ok: true,
          hub: saved,
          cameras: registeredCameras,
          ...(rejectedCameras.length > 0 ? { rejectedCameras } : {}),
          institution: {
            id: token.institutionId,
            name: token.institutionName,
            campusId: token.campusId,
            campusName: token.campusName,
            scope: token.scope,
          },
        });
      } catch (err: any) {
        console.error('POST /api/attendance-hub/register error:', err);
        return res.status(500).json({ error: err?.message || 'Hub registration failed.' });
      }
    }
  );

  // 2. Sync Roster Biometric Templates, Timetable, Active Holidays, Cameras & Camera Assignments
  app.post(
    '/api/attendance-hub/sync',
    requireAttendanceHubAuth,
    async (req: HubAuthedRequest, res: Response) => {
      try {
        const token = req.hubToken!;
        const inst = eduosRepository.getInstitutionById(token.institutionId);
        if (!inst) {
          return res.status(404).json({ error: 'Institution not found.' });
        }

        const deviceSerial =
          typeof req.body?.deviceSerial === 'string' ? req.body.deviceSerial.trim() : '';
        const existingHub = eduosRepository
          .getAttendanceHubs(token.institutionId)
          .find((h) => (deviceSerial ? h.deviceSerial === deviceSerial : h.tokenId === token.id));

        const nowIso = new Date().toISOString();
        if (existingHub) {
          eduosRepository.upsertAttendanceHub({
            ...existingHub,
            status: 'online',
            lastSyncAt: nowIso,
          });
        }

        // Build tenant-scoped lookup maps for resolving department & faculty names
        const departmentsById = new Map(
          (inst.departments || []).map((d) => [d.id, d])
        );
        const facultiesById = new Map(
          (inst.faculties || []).map((f) => [f.id, f])
        );
        const coursesById = new Map(
          eduosRepository.getCoursesByInst(token.institutionId).map((c) => [c.id, c])
        );

        // Return strictly minimal biometric & schedule payload (never passwords or parent PII)
        const students = eduosRepository
          .findUsersInInst(token.institutionId)
          .filter((u) => u.role === 'student' && u.status !== 'withdrawn')
          .map((s) => {
            const course = s.course ? coursesById.get(s.course) : undefined;
            const departmentId = s.departmentId || course?.departmentId || null;
            const dept = departmentId ? departmentsById.get(departmentId) : undefined;
            const facultyId = s.facultyId || dept?.facultyId || course?.facultyId || null;
            const fac = facultyId ? facultiesById.get(facultyId) : undefined;

            return {
              id: s.id,
              rollNo: s.rollNo,
              name: s.name,
              course: s.course,
              semester: s.semester,
              campusId: s.campusId,
              departmentId,
              department: dept?.name || null,
              facultyId,
              faculty: fac?.name || null,
              status: s.status || 'active',
              faceToken: s.faceToken || null,
              faceDescriptor: s.faceDescriptor || null,
            };
          });

        const [hubCameras, allAssignments] = await Promise.all([
          cameraRepository.listCameras(
            token.institutionId,
            existingHub ? { hubId: existingHub.id } : undefined
          ),
          cameraRepository.listAssignments(token.institutionId, { isActive: true }),
        ]);

        const hubCamIds = new Set(hubCameras.map((c) => c.id));
        const scopedAssignments = allAssignments.filter((a) => hubCamIds.has(a.cameraId));

        const subjects = eduosRepository.getSubjectsByInst(token.institutionId);
        const timetable = eduosRepository.getTimetableByInst(token.institutionId);
        const events = eduosRepository.getEventsByInst(token.institutionId);
        const today = nowIso.split('T')[0];
        const activeHoliday = getActiveHolidayForDate(events, today);
        const gs = getPlatformGlobalSettings();

        return res.json({
          ok: true,
          syncedAt: nowIso,
          institution: {
            id: inst.id,
            name: inst.name,
            shortCode: inst.shortCode,
            campusId: token.campusId,
          },
          scope: token.scope,
          minConfidence: gs.enforceBiometricGateConfidence,
          activeHoliday,
          students,
          subjects,
          timetable,
          cameras: hubCameras.map((cam) => ({
            ...cam,
            ...computeEffectiveCameraStatus(cam),
          })),
          cameraAssignments: scopedAssignments,
        });
      } catch (err: any) {
        console.error('POST /api/attendance-hub/sync error:', err);
        return res.status(500).json({ error: err?.message || 'Hub sync failed.' });
      }
    }
  );

  // 3. Edge Camera Health Heartbeat Ingestion (Hub-Scoped)
  app.post(
    '/api/attendance-hub/cameras/heartbeat',
    requireAttendanceHubAuth,
    async (req: HubAuthedRequest, res: Response) => {
      try {
        const token = req.hubToken!;
        const existingHub = eduosRepository
          .getAttendanceHubs(token.institutionId)
          .find(
            (h) =>
              (req.body?.hubId && h.id === req.body.hubId) ||
              (req.body?.deviceSerial && h.deviceSerial === req.body.deviceSerial) ||
              h.tokenId === token.id
          );

        if (!existingHub) {
          return res.status(404).json({
            error: 'Registered Attendance Hub not found for this token. Call /api/attendance-hub/register first.',
          });
        }

        const rawItems = Array.isArray(req.body?.cameras)
          ? req.body.cameras
          : Array.isArray(req.body?.heartbeats)
          ? req.body.heartbeats
          : req.body?.cameraId || req.body?.cameraIp || req.body?.cameraName
          ? [req.body]
          : [];

        if (rawItems.length === 0) {
          return res.status(400).json({ error: 'At least one camera heartbeat payload is required.' });
        }

        const nowIso = new Date().toISOString();
        const updatedCameras: CameraDevice[] = [];
        const rejected: Array<{ index: number; reason: string }> = [];

        for (let i = 0; i < rawItems.length; i++) {
          const item = rawItems[i] || {};
          const cam = await cameraRepository.findCameraInHub(token.institutionId, existingHub.id, {
            cameraId: typeof item.cameraId === 'string' ? item.cameraId.trim() : undefined,
            cameraIp: typeof item.cameraIp === 'string' ? item.cameraIp.trim() : undefined,
            cameraName: typeof item.cameraName === 'string' ? item.cameraName.trim() : undefined,
          });

          if (!cam) {
            rejected.push({
              index: i,
              reason: 'Camera not registered under this Attendance Hub and institution.',
            });
            continue;
          }

          const rawStatus = typeof item.status === 'string' ? item.status.trim() : 'online';
          const logStatus: CameraStatus | 'error' =
            rawStatus === 'error'
              ? 'error'
              : VALID_CAMERA_STATUSES.includes(rawStatus as CameraStatus)
              ? (rawStatus as CameraStatus)
              : 'online';
          const targetCamStatus: CameraStatus = logStatus === 'error' ? 'degraded' : logStatus;

          const prevSeenMs = cam.lastSeenAt ? Date.parse(cam.lastSeenAt) : 0;
          const statusChanged = cam.status !== targetCamStatus;
          const intervalElapsed = !prevSeenMs || Date.now() - prevSeenMs >= 60_000;

          const updatedCam = await cameraRepository.touchCameraHeartbeat({
            institutionId: token.institutionId,
            cameraId: cam.id,
            status: targetCamStatus,
            lastSeenAt: nowIso,
          });

          if (updatedCam) {
            updatedCameras.push(updatedCam);
          }

          if (statusChanged || intervalElapsed || item.errorCode || item.forceLog) {
            await cameraRepository.appendHealthLog({
              id: cameraRepository.newId('camlog'),
              institutionId: token.institutionId,
              hubId: existingHub.id,
              cameraId: cam.id,
              status: logStatus,
              source: 'hub_heartbeat',
              latencyMs: typeof item.latencyMs === 'number' ? Math.round(item.latencyMs) : undefined,
              fps: typeof item.fps === 'number' ? Number(item.fps) : undefined,
              packetLossPct:
                typeof item.packetLossPct === 'number' ? Number(item.packetLossPct) : undefined,
              streamResolution:
                typeof item.streamResolution === 'string' ? item.streamResolution.trim() : undefined,
              errorCode: typeof item.errorCode === 'string' ? item.errorCode.trim() : undefined,
              message: typeof item.message === 'string' ? item.message.trim() : undefined,
              recordedAt: nowIso,
            });
          }
        }

        eduosRepository.upsertAttendanceHub({
          ...existingHub,
          status: 'online',
          lastSyncAt: nowIso,
        });

        return res.json({
          ok: true,
          recordedAt: nowIso,
          updatedCount: updatedCameras.length,
          rejectedCount: rejected.length,
          cameras: updatedCameras,
          rejected,
        });
      } catch (err: any) {
        console.error('POST /api/attendance-hub/cameras/heartbeat error:', err);
        return res.status(500).json({ error: err?.message || 'Camera heartbeat processing failed.' });
      }
    }
  );

  // 4. Submit Single or Batch Biometric / QR Scans from an Attendance Hub (with Camera Routing)
  app.post(
    '/api/attendance-hub/scan',
    requireAttendanceHubAuth,
    async (req: HubAuthedRequest, res: Response) => {
      try {
        const token = req.hubToken!;
        const inst = eduosRepository.getInstitutionById(token.institutionId);
        if (!inst) {
          return res.status(404).json({ error: 'Institution not found.' });
        }

        const rawScans = Array.isArray(req.body?.scans)
          ? req.body.scans
          : req.body
          ? [req.body]
          : [];

        if (rawScans.length === 0) {
          return res.status(400).json({ error: 'At least one scan payload is required.' });
        }

        const existingHub = eduosRepository
          .getAttendanceHubs(token.institutionId)
          .find(
            (h) =>
              (req.body?.hubId && h.id === req.body.hubId) ||
              (req.body?.deviceSerial && h.deviceSerial === req.body.deviceSerial) ||
              h.tokenId === token.id
          );

        const instUsers = eduosRepository.findUsersInInst(token.institutionId);
        const events = eduosRepository.getEventsByInst(token.institutionId);
        const createdRecords: AttendanceRecord[] = [];
        const createdNotifications: AutomatedNotification[] = [];
        const rejectedScans: Array<{ index: number; reason: string }> = [];
        const touchedCameraIds = new Set<string>();

        for (let idx = 0; idx < rawScans.length; idx++) {
          const scan = rawScans[idx] || {};
          const scanType = (scan.type || 'gate') as 'gate' | 'gate_exit' | 'class' | 'checkpoint';
          if (!['gate', 'gate_exit', 'class', 'checkpoint'].includes(scanType)) {
            rejectedScans.push({ index: idx, reason: `Invalid scan type "${scanType}".` });
            continue;
          }
          if (!isScopeAllowed(token.scope, scanType)) {
            rejectedScans.push({
              index: idx,
              reason: `Hub token scope (${token.scope}) does not authorize "${scanType}" scans.`,
            });
            continue;
          }

          const requestedCamId =
            typeof scan.cameraId === 'string' && scan.cameraId.trim()
              ? scan.cameraId.trim()
              : typeof req.body?.cameraId === 'string' && req.body.cameraId.trim()
              ? req.body.cameraId.trim()
              : undefined;
          const requestedCamIp =
            typeof scan.cameraIp === 'string' && scan.cameraIp.trim()
              ? scan.cameraIp.trim()
              : undefined;

          let resolvedCamera: CameraDevice | null = null;
          if (requestedCamId || requestedCamIp) {
            if (existingHub) {
              resolvedCamera = await cameraRepository.findCameraInHub(
                token.institutionId,
                existingHub.id,
                { cameraId: requestedCamId, cameraIp: requestedCamIp }
              );
            } else if (requestedCamId) {
              resolvedCamera = await cameraRepository.getCameraById(
                token.institutionId,
                requestedCamId
              );
            }

            if (!resolvedCamera) {
              rejectedScans.push({
                index: idx,
                reason: 'Specified camera is not registered under this Attendance Hub and institution.',
              });
              continue;
            }
            if (resolvedCamera.status === 'disabled' || resolvedCamera.status === 'maintenance') {
              rejectedScans.push({
                index: idx,
                reason: `Camera "${resolvedCamera.cameraName}" is currently ${resolvedCamera.status}.`,
              });
              continue;
            }
            if (!isScanTypeAllowedForCameraType(scanType, resolvedCamera.cameraType)) {
              rejectedScans.push({
                index: idx,
                reason: `Camera type "${resolvedCamera.cameraType}" does not support "${scanType}" scans.`,
              });
              continue;
            }
          }

          const timestamp =
            typeof scan.timestamp === 'string' && scan.timestamp
              ? scan.timestamp
              : new Date().toISOString();
          const date = typeof scan.date === 'string' && scan.date ? scan.date : timestamp.split('T')[0];

          const holiday = getActiveHolidayForDate(events, date);
          if (holiday && !scan.overrideHoliday) {
            rejectedScans.push({
              index: idx,
              reason: `Attendance paused on ${date} due to holiday: ${holiday.title}.`,
            });
            continue;
          }

          const allowFacultyRoles = resolvedCamera?.cameraType === 'faculty';
          const matchedUser = instUsers.find(
            (u) =>
              (allowFacultyRoles
                ? u.role === 'teacher' || u.role === 'staff' || u.role === 'student'
                : u.role === 'student') &&
              u.status !== 'withdrawn' &&
              ((scan.userId && u.id === scan.userId) ||
                (scan.rollNo && (u.rollNo || '').toLowerCase() === String(scan.rollNo).toLowerCase()))
          );
          if (!matchedUser) {
            rejectedScans.push({
              index: idx,
              reason: allowFacultyRoles
                ? 'Active faculty/staff/student member not found in tenant.'
                : 'Enrolled student not found in tenant.',
            });
            continue;
          }

          const activeAssignment = resolvedCamera
            ? await cameraRepository.resolveActiveAssignmentForCamera(
                token.institutionId,
                resolvedCamera.id,
                timestamp
              )
            : null;

          const locationName =
            typeof scan.locationName === 'string' && scan.locationName.trim()
              ? scan.locationName.trim()
              : activeAssignment?.checkpointLabel ||
                resolvedCamera?.cameraLocation ||
                existingHub?.locationName ||
                token.hubName;

          const checkpointType: CheckpointType =
            scan.checkpointType ||
            (scanType === 'gate'
              ? 'gate_entry'
              : scanType === 'gate_exit'
              ? 'gate_exit'
              : 'classroom');

          const confidence =
            typeof scan.verificationConfidence === 'number'
              ? scan.verificationConfidence
              : 96.5;

          const method: VerificationMethod = scan.verificationMethod || 'facial_recognition';

          const rec: AttendanceRecord = {
            id: `hubscan-${Date.now()}-${idx}-${crypto.randomBytes(2).toString('hex')}`,
            institutionId: token.institutionId,
            campusId: activeAssignment?.campusId || token.campusId,
            hubId: existingHub?.id || token.id,
            ...(resolvedCamera ? { cameraId: resolvedCamera.id } : {}),
            userId: matchedUser.id,
            date,
            type: scanType,
            locationName,
            checkpointType,
            verificationConfidence: confidence,
            verificationMethod: method,
            status:
              scan.status ||
              (scanType === 'gate_exit' && scan.leftEarly ? 'left-early' : 'present'),
            ...(scanType === 'gate' ? { entryTime: timestamp, gateName: locationName } : {}),
            ...(scanType === 'gate_exit'
              ? { exitTime: timestamp, exitGate: locationName, exitVerification: 'Attendance Hub' }
              : {}),
            ...(scanType === 'class' || scanType === 'checkpoint'
              ? {
                  courseId: scan.courseId || activeAssignment?.courseId || matchedUser.course,
                  subjectId: scan.subjectId || activeAssignment?.subjectId,
                  classroom: resolvedCamera?.room || locationName,
                  checkInTime: timestamp,
                }
              : {}),
          };

          createdRecords.push(rec);
          if (resolvedCamera) {
            touchedCameraIds.add(resolvedCamera.id);
          }

          if (scanType === 'gate' || scanType === 'gate_exit') {
            createdNotifications.push({
              id: `hubnotif-${Date.now()}-${idx}-${crypto.randomBytes(2).toString('hex')}`,
              institutionId: token.institutionId,
              userId: matchedUser.id,
              studentName: matchedUser.name,
              recipientPhone: matchedUser.parentPhone || matchedUser.phone || 'N/A',
              recipientEmail: matchedUser.parentEmail || matchedUser.email,
              channel: 'in_app',
              alertType: scanType === 'gate' ? 'gate_entry' : 'gate_exit',
              deliveryProvider: resolvedCamera
                ? `Attendance Hub (${existingHub?.hubName || token.hubName} · ${resolvedCamera.cameraName})`
                : `Attendance Hub (${existingHub?.hubName || token.hubName})`,
              message: `${inst.shortCode}: ${matchedUser.name} (${matchedUser.rollNo || matchedUser.id}) ${
                scanType === 'gate' ? 'entered' : 'exited'
              } ${locationName} at ${new Date(timestamp).toLocaleTimeString()} (${confidence}% confidence).`,
              timestamp,
              status: 'sent',
            });
          }
        }

        if (createdRecords.length > 0) {
          eduosRepository.appendAttendanceRecords(token.institutionId, createdRecords);
        }
        if (createdNotifications.length > 0) {
          eduosRepository.appendNotifications(token.institutionId, createdNotifications);
        }

        const nowIso = new Date().toISOString();
        for (const camId of touchedCameraIds) {
          await cameraRepository.touchCameraHeartbeat({
            institutionId: token.institutionId,
            cameraId: camId,
            status: 'online',
            lastSeenAt: nowIso,
          });
        }

        if (existingHub && createdRecords.length > 0) {
          eduosRepository.upsertAttendanceHub({
            ...existingHub,
            status: 'online',
            lastScanAt: nowIso,
            totalScansProcessed: (existingHub.totalScansProcessed || 0) + createdRecords.length,
          });
        }

        return res.json({
          ok: true,
          recordedCount: createdRecords.length,
          rejectedCount: rejectedScans.length,
          records: createdRecords,
          rejected: rejectedScans,
        });
      } catch (err: any) {
        console.error('POST /api/attendance-hub/scan error:', err);
        return res.status(500).json({ error: err?.message || 'Hub scan processing failed.' });
      }
    }
  );
}

