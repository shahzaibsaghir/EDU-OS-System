import crypto from 'crypto';
import { Express, Request, Response } from 'express';
import {
  AttendanceHubDevice,
  AttendanceHubTokenScope,
  CameraAssignment,
  CameraDevice,
  CameraHealthSource,
  CameraStatus,
  CameraType,
} from '../types';
import {
  cameraRepository,
  computeEffectiveCameraStatus,
  isCameraTypeAllowedForHubScope,
  isValidCameraIpOrHost,
  VALID_CAMERA_STATUSES,
  VALID_CAMERA_TYPES,
} from './cameraRepository';
import { eduosRepository } from './eduosRepository';
import { extractPlatformAdminSession } from './platformAdminAuthServer';
import { requireTenantAuth, TenantAuthedRequest } from './tenantAuthServer';

export function registerCameraRoutes(app: Express) {
  // ==================== UNIVERSITY ADMIN CAMERA CRUD (TENANT-ISOLATED) ====================

  app.get(
    '/api/tenant/cameras',
    requireTenantAuth(['admin']),
    async (req: TenantAuthedRequest, res: Response) => {
      try {
        const instId = req.tenantAuth!.institutionId;
        const hubId = typeof req.query.hubId === 'string' && req.query.hubId.trim() ? req.query.hubId.trim() : undefined;
        const building =
          typeof req.query.building === 'string' && req.query.building.trim()
            ? req.query.building.trim()
            : undefined;
        const rawType = typeof req.query.cameraType === 'string' ? req.query.cameraType.trim() : '';
        const cameraType = VALID_CAMERA_TYPES.includes(rawType as CameraType)
          ? (rawType as CameraType)
          : undefined;
        const rawStatus = typeof req.query.status === 'string' ? req.query.status.trim() : '';
        const status = VALID_CAMERA_STATUSES.includes(rawStatus as CameraStatus)
          ? (rawStatus as CameraStatus)
          : undefined;

        const [cameras, assignments] = await Promise.all([
          cameraRepository.listCameras(instId, { hubId, cameraType, status, building }),
          cameraRepository.listAssignments(instId),
        ]);
        const hubsById = new Map(
          eduosRepository.getAttendanceHubs(instId).map((h) => [h.id, h])
        );

        const enriched = cameras.map((cam) => {
          const { effectiveStatus, isStale } = computeEffectiveCameraStatus(cam);
          const camAssignments = assignments.filter((a) => a.cameraId === cam.id);
          const hub = hubsById.get(cam.hubId);
          return {
            ...cam,
            effectiveStatus,
            isStale,
            hubName: hub?.hubName || cam.hubId,
            hubCheckpointType: hub?.checkpointType,
            assignments: camAssignments,
          };
        });

        return res.json({ ok: true, cameras: enriched });
      } catch (err: any) {
        console.error('GET /api/tenant/cameras error:', err);
        return res.status(500).json({ error: err?.message || 'Failed to load cameras.' });
      }
    }
  );

  app.post(
    '/api/tenant/cameras',
    requireTenantAuth(['admin']),
    async (req: TenantAuthedRequest, res: Response) => {
      try {
        const instId = req.tenantAuth!.institutionId;
        const {
          hubId,
          cameraName,
          cameraType,
          cameraIp,
          cameraLocation,
          building = '',
          floor = '',
          room = '',
          status = 'online',
        } = req.body || {};

        if (typeof hubId !== 'string' || !hubId.trim()) {
          return res.status(400).json({ error: 'hubId is required.' });
        }
        const hub = eduosRepository
          .getAttendanceHubs(instId)
          .find((h) => h.id === hubId.trim());
        if (!hub) {
          return res.status(404).json({ error: 'Attendance Hub not found in your institution.' });
        }

        if (typeof cameraName !== 'string' || !cameraName.trim()) {
          return res.status(400).json({ error: 'cameraName is required.' });
        }
        if (!VALID_CAMERA_TYPES.includes(cameraType as CameraType)) {
          return res.status(400).json({
            error: `Invalid cameraType. Allowed: ${VALID_CAMERA_TYPES.join(', ')}`,
          });
        }
        if (!isCameraTypeAllowedForHubScope(cameraType as CameraType, hub.checkpointType)) {
          return res.status(400).json({
            error: `Camera type "${cameraType}" is incompatible with hub checkpoint scope "${hub.checkpointType}".`,
          });
        }
        if (typeof cameraIp !== 'string' || !isValidCameraIpOrHost(cameraIp)) {
          return res.status(400).json({
            error: 'Valid cameraIp (IPv4, IPv6, or LAN hostname without protocol) is required.',
          });
        }
        if (typeof cameraLocation !== 'string' || !cameraLocation.trim()) {
          return res.status(400).json({ error: 'cameraLocation is required.' });
        }

        const safeStatus: CameraStatus = VALID_CAMERA_STATUSES.includes(status as CameraStatus)
          ? (status as CameraStatus)
          : 'online';

        const nowIso = new Date().toISOString();
        const cam: CameraDevice = {
          id: cameraRepository.newId('cam'),
          institutionId: instId,
          hubId: hub.id,
          cameraName: cameraName.trim(),
          cameraType: cameraType as CameraType,
          cameraIp: cameraIp.trim(),
          cameraLocation: cameraLocation.trim(),
          building: typeof building === 'string' ? building.trim() : '',
          floor: typeof floor === 'string' ? floor.trim() : '',
          room: typeof room === 'string' ? room.trim() : '',
          status: safeStatus,
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        const saved = await cameraRepository.upsertCamera(cam);
        await cameraRepository.appendHealthLog({
          id: cameraRepository.newId('camlog'),
          institutionId: instId,
          hubId: hub.id,
          cameraId: saved.id,
          status: saved.status,
          source: 'admin_action',
          message: `Camera registered in ${saved.cameraLocation}`,
          recordedAt: nowIso,
        });

        return res.status(201).json({ ok: true, camera: saved });
      } catch (err: any) {
        console.error('POST /api/tenant/cameras error:', err);
        return res.status(500).json({ error: err?.message || 'Failed to register camera.' });
      }
    }
  );

  app.patch(
    '/api/tenant/cameras/:cameraId',
    requireTenantAuth(['admin']),
    async (req: TenantAuthedRequest, res: Response) => {
      try {
        const instId = req.tenantAuth!.institutionId;
        const cameraId = String(req.params.cameraId);
        const existing = await cameraRepository.getCameraById(instId, cameraId);
        if (!existing) {
          return res.status(404).json({ error: 'Camera not found in your institution.' });
        }

        const patch = req.body || {};
        const nextHubId =
          typeof patch.hubId === 'string' && patch.hubId.trim()
            ? patch.hubId.trim()
            : existing.hubId;
        const hub = eduosRepository.getAttendanceHubs(instId).find((h) => h.id === nextHubId);
        if (!hub) {
          return res.status(404).json({ error: 'Target Attendance Hub not found in your institution.' });
        }

        const nextType: CameraType = patch.cameraType
          ? (patch.cameraType as CameraType)
          : existing.cameraType;
        if (!VALID_CAMERA_TYPES.includes(nextType)) {
          return res.status(400).json({ error: 'Invalid cameraType.' });
        }
        if (!isCameraTypeAllowedForHubScope(nextType, hub.checkpointType)) {
          return res.status(400).json({
            error: `Camera type "${nextType}" is incompatible with hub checkpoint scope "${hub.checkpointType}".`,
          });
        }

        let nextIp = existing.cameraIp;
        if (typeof patch.cameraIp === 'string') {
          if (!isValidCameraIpOrHost(patch.cameraIp)) {
            return res.status(400).json({ error: 'Invalid cameraIp format.' });
          }
          nextIp = patch.cameraIp.trim();
        }

        let nextStatus = existing.status;
        if (typeof patch.status === 'string') {
          if (!VALID_CAMERA_STATUSES.includes(patch.status as CameraStatus)) {
            return res.status(400).json({ error: 'Invalid camera status.' });
          }
          nextStatus = patch.status as CameraStatus;
        }

        const updated: CameraDevice = {
          ...existing,
          hubId: hub.id,
          cameraName:
            typeof patch.cameraName === 'string' && patch.cameraName.trim()
              ? patch.cameraName.trim()
              : existing.cameraName,
          cameraType: nextType,
          cameraIp: nextIp,
          cameraLocation:
            typeof patch.cameraLocation === 'string' && patch.cameraLocation.trim()
              ? patch.cameraLocation.trim()
              : existing.cameraLocation,
          building: typeof patch.building === 'string' ? patch.building.trim() : existing.building,
          floor: typeof patch.floor === 'string' ? patch.floor.trim() : existing.floor,
          room: typeof patch.room === 'string' ? patch.room.trim() : existing.room,
          status: nextStatus,
        };

        const saved = await cameraRepository.upsertCamera(updated);
        if (nextStatus !== existing.status) {
          await cameraRepository.appendHealthLog({
            id: cameraRepository.newId('camlog'),
            institutionId: instId,
            hubId: saved.hubId,
            cameraId: saved.id,
            status: saved.status,
            source: 'admin_action',
            message: `Admin changed camera status from ${existing.status} to ${saved.status}`,
            recordedAt: new Date().toISOString(),
          });
        }

        return res.json({ ok: true, camera: saved });
      } catch (err: any) {
        console.error('PATCH /api/tenant/cameras/:cameraId error:', err);
        return res.status(500).json({ error: err?.message || 'Failed to update camera.' });
      }
    }
  );

  app.delete(
    '/api/tenant/cameras/:cameraId',
    requireTenantAuth(['admin']),
    async (req: TenantAuthedRequest, res: Response) => {
      try {
        const instId = req.tenantAuth!.institutionId;
        const deleted = await cameraRepository.deleteCamera(instId, String(req.params.cameraId));
        if (!deleted) {
          return res.status(404).json({ error: 'Camera not found in your institution.' });
        }
        return res.json({ ok: true });
      } catch (err: any) {
        console.error('DELETE /api/tenant/cameras/:cameraId error:', err);
        return res.status(500).json({ error: err?.message || 'Failed to delete camera.' });
      }
    }
  );

  app.get(
    '/api/tenant/cameras/:cameraId/health-logs',
    requireTenantAuth(['admin']),
    async (req: TenantAuthedRequest, res: Response) => {
      try {
        const instId = req.tenantAuth!.institutionId;
        const cameraId = String(req.params.cameraId);
        const cam = await cameraRepository.getCameraById(instId, cameraId);
        if (!cam) {
          return res.status(404).json({ error: 'Camera not found in your institution.' });
        }
        const limitRaw = Number(req.query.limit || 50);
        const logs = await cameraRepository.listHealthLogs(
          instId,
          cameraId,
          Number.isFinite(limitRaw) ? limitRaw : 50
        );
        return res.json({ ok: true, camera: cam, logs });
      } catch (err: any) {
        console.error('GET /api/tenant/cameras/:cameraId/health-logs error:', err);
        return res.status(500).json({ error: err?.message || 'Failed to fetch camera health logs.' });
      }
    }
  );

  app.get(
    '/api/tenant/camera-health-logs',
    requireTenantAuth(['admin']),
    async (req: TenantAuthedRequest, res: Response) => {
      try {
        const instId = req.tenantAuth!.institutionId;
        const cameraId =
          typeof req.query.cameraId === 'string' && req.query.cameraId.trim()
            ? req.query.cameraId.trim()
            : undefined;
        const validSources: CameraHealthSource[] = [
          'hub_heartbeat',
          'admin_action',
          'watchdog_timeout',
          'scan_activity',
        ];
        const rawSource = typeof req.query.source === 'string' ? req.query.source.trim() : '';
        const source = validSources.includes(rawSource as CameraHealthSource)
          ? (rawSource as CameraHealthSource)
          : undefined;
        const rawStatus = typeof req.query.status === 'string' ? req.query.status.trim() : '';
        const status =
          rawStatus === 'error' || VALID_CAMERA_STATUSES.includes(rawStatus as CameraStatus)
            ? (rawStatus as CameraStatus | 'error')
            : undefined;
        const limitRaw = Number(req.query.limit || 120);

        const logs = await cameraRepository.listHealthLogs(
          instId,
          cameraId,
          Number.isFinite(limitRaw) ? limitRaw : 120,
          { source, status }
        );
        return res.json({ ok: true, logs });
      } catch (err: any) {
        console.error('GET /api/tenant/camera-health-logs error:', err);
        return res.status(500).json({ error: err?.message || 'Failed to fetch health telemetry logs.' });
      }
    }
  );

  // ==================== UNIVERSITY ADMIN ATTENDANCE HUBS (TENANT-ISOLATED) ====================

  app.get(
    '/api/tenant/attendance-hubs',
    requireTenantAuth(['admin']),
    async (req: TenantAuthedRequest, res: Response) => {
      try {
        const instId = req.tenantAuth!.institutionId;
        const [hubs, cameras] = await Promise.all([
          Promise.resolve(eduosRepository.getAttendanceHubs(instId)),
          cameraRepository.listCameras(instId),
        ]);

        const enrichedHubs = hubs.map((hub) => {
          const hubCams = cameras
            .filter((c) => c.hubId === hub.id)
            .map((c) => ({ ...c, ...computeEffectiveCameraStatus(c) }));
          return {
            ...hub,
            connectedCameraCount: hubCams.length,
            onlineCameraCount: hubCams.filter((c) => c.effectiveStatus === 'online').length,
            cameras: hubCams,
          };
        });

        return res.json({ ok: true, hubs: enrichedHubs });
      } catch (err: any) {
        console.error('GET /api/tenant/attendance-hubs error:', err);
        return res.status(500).json({ error: err?.message || 'Failed to load Attendance Hubs.' });
      }
    }
  );

  app.post(
    '/api/tenant/attendance-hubs',
    requireTenantAuth(['admin']),
    async (req: TenantAuthedRequest, res: Response) => {
      try {
        const instId = req.tenantAuth!.institutionId;
        const inst = eduosRepository.getInstitutionById(instId);
        if (!inst) {
          return res.status(404).json({ error: 'Institution not found.' });
        }

        const {
          campusId,
          hubName,
          deviceSerial,
          locationName,
          checkpointType = 'all_checkpoints',
          firmwareVersion = '1.2.0',
        } = req.body || {};

        if (typeof hubName !== 'string' || !hubName.trim()) {
          return res.status(400).json({ error: 'hubName is required.' });
        }
        if (typeof deviceSerial !== 'string' || !deviceSerial.trim()) {
          return res.status(400).json({ error: 'deviceSerial is required.' });
        }
        if (typeof locationName !== 'string' || !locationName.trim()) {
          return res.status(400).json({ error: 'locationName is required.' });
        }

        const resolvedCampusId =
          typeof campusId === 'string' && campusId.trim()
            ? campusId.trim()
            : inst.campuses[0]?.id || 'main';
        if (inst.campuses?.length > 0 && !inst.campuses.some((c) => c.id === resolvedCampusId)) {
          return res.status(400).json({ error: 'Selected campus does not belong to your institution.' });
        }

        const allowedScopes: AttendanceHubTokenScope[] = [
          'gate_entry',
          'gate_exit',
          'classroom_kiosk',
          'all_checkpoints',
        ];
        const safeScope: AttendanceHubTokenScope = allowedScopes.includes(checkpointType)
          ? checkpointType
          : 'all_checkpoints';

        const duplicateSerial = eduosRepository
          .getAttendanceHubs(instId)
          .find((h) => h.deviceSerial.toLowerCase() === deviceSerial.trim().toLowerCase());
        if (duplicateSerial) {
          return res.status(409).json({
            error: `An Attendance Hub with serial "${deviceSerial.trim()}" already exists in your institution.`,
          });
        }

        const nowIso = new Date().toISOString();
        const hub: AttendanceHubDevice = {
          id: `hub-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
          institutionId: instId,
          campusId: resolvedCampusId,
          tokenId: 'tenant-admin-registered',
          hubName: hubName.trim(),
          deviceSerial: deviceSerial.trim(),
          locationName: locationName.trim(),
          checkpointType: safeScope,
          firmwareVersion: typeof firmwareVersion === 'string' && firmwareVersion.trim() ? firmwareVersion.trim() : '1.2.0',
          status: 'online',
          registeredAt: nowIso,
          lastSyncAt: nowIso,
          totalScansProcessed: 0,
        };

        const saved = eduosRepository.upsertAttendanceHub(hub);
        return res.status(201).json({
          ok: true,
          hub: {
            ...saved,
            connectedCameraCount: 0,
            onlineCameraCount: 0,
            cameras: [],
          },
        });
      } catch (err: any) {
        console.error('POST /api/tenant/attendance-hubs error:', err);
        return res.status(500).json({ error: err?.message || 'Failed to register Attendance Hub.' });
      }
    }
  );

  // ==================== UNIVERSITY ADMIN CAMERA ASSIGNMENTS (TENANT-ISOLATED) ====================

  app.get(
    '/api/tenant/camera-assignments',
    requireTenantAuth(['admin']),
    async (req: TenantAuthedRequest, res: Response) => {
      try {
        const instId = req.tenantAuth!.institutionId;
        const cameraId =
          typeof req.query.cameraId === 'string' && req.query.cameraId.trim()
            ? req.query.cameraId.trim()
            : undefined;
        const assignments = await cameraRepository.listAssignments(instId, { cameraId });
        return res.json({ ok: true, assignments });
      } catch (err: any) {
        console.error('GET /api/tenant/camera-assignments error:', err);
        return res.status(500).json({ error: err?.message || 'Failed to list camera assignments.' });
      }
    }
  );

  app.post(
    '/api/tenant/camera-assignments',
    requireTenantAuth(['admin']),
    async (req: TenantAuthedRequest, res: Response) => {
      try {
        const auth = req.tenantAuth!;
        const instId = auth.institutionId;
        const {
          cameraId,
          campusId,
          facultyId,
          departmentId,
          courseId,
          subjectId,
          timetableEntryId,
          checkpointLabel,
          scheduleDays = [],
          startTime,
          endTime,
          isActive = true,
        } = req.body || {};

        if (typeof cameraId !== 'string' || !cameraId.trim()) {
          return res.status(400).json({ error: 'cameraId is required.' });
        }
        const camera = await cameraRepository.getCameraById(instId, cameraId.trim());
        if (!camera) {
          return res.status(404).json({ error: 'Camera not found in your institution.' });
        }

        const inst = eduosRepository.getInstitutionById(instId);
        if (!inst) {
          return res.status(404).json({ error: 'Institution not found.' });
        }

        // Validate referenced academic entities strictly belong to this institution
        if (campusId && !inst.campuses?.some((c) => c.id === campusId)) {
          return res.status(400).json({ error: 'campusId does not belong to your institution.' });
        }
        if (facultyId && !inst.faculties?.some((f) => f.id === facultyId)) {
          return res.status(400).json({ error: 'facultyId does not belong to your institution.' });
        }
        if (departmentId && !inst.departments?.some((d) => d.id === departmentId)) {
          return res.status(400).json({ error: 'departmentId does not belong to your institution.' });
        }
        if (courseId && !eduosRepository.getCoursesByInst(instId).some((c) => c.id === courseId)) {
          return res.status(400).json({ error: 'courseId does not belong to your institution.' });
        }
        if (subjectId && !eduosRepository.getSubjectsByInst(instId).some((s) => s.id === subjectId)) {
          return res.status(400).json({ error: 'subjectId does not belong to your institution.' });
        }
        if (
          timetableEntryId &&
          !eduosRepository.getTimetableByInst(instId).some((t) => t.id === timetableEntryId)
        ) {
          return res.status(400).json({
            error: 'timetableEntryId does not belong to your institution.',
          });
        }

        if (
          camera.cameraType === 'classroom' &&
          !courseId &&
          !subjectId &&
          !timetableEntryId
        ) {
          return res.status(400).json({
            error: 'Classroom camera assignments require courseId, subjectId, or timetableEntryId.',
          });
        }
        if (camera.cameraType === 'faculty' && !facultyId && !departmentId) {
          return res.status(400).json({
            error: 'Faculty camera assignments require facultyId or departmentId.',
          });
        }

        const label =
          typeof checkpointLabel === 'string' && checkpointLabel.trim()
            ? checkpointLabel.trim()
            : camera.cameraLocation;

        const nowIso = new Date().toISOString();
        const assignment: CameraAssignment = {
          id: cameraRepository.newId('camassign'),
          institutionId: instId,
          cameraId: camera.id,
          assignmentScope: camera.cameraType,
          campusId: typeof campusId === 'string' && campusId.trim() ? campusId.trim() : undefined,
          facultyId: typeof facultyId === 'string' && facultyId.trim() ? facultyId.trim() : undefined,
          departmentId:
            typeof departmentId === 'string' && departmentId.trim()
              ? departmentId.trim()
              : undefined,
          courseId: typeof courseId === 'string' && courseId.trim() ? courseId.trim() : undefined,
          subjectId: typeof subjectId === 'string' && subjectId.trim() ? subjectId.trim() : undefined,
          timetableEntryId:
            typeof timetableEntryId === 'string' && timetableEntryId.trim()
              ? timetableEntryId.trim()
              : undefined,
          checkpointLabel: label,
          scheduleDays: Array.isArray(scheduleDays)
            ? scheduleDays.filter((d) => typeof d === 'string' && d.trim()).map((d) => d.trim())
            : [],
          startTime: typeof startTime === 'string' && startTime.trim() ? startTime.trim() : undefined,
          endTime: typeof endTime === 'string' && endTime.trim() ? endTime.trim() : undefined,
          isActive: Boolean(isActive),
          assignedBy: auth.userId,
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        const saved = await cameraRepository.upsertAssignment(assignment);
        return res.status(201).json({ ok: true, assignment: saved });
      } catch (err: any) {
        console.error('POST /api/tenant/camera-assignments error:', err);
        return res.status(500).json({ error: err?.message || 'Failed to create camera assignment.' });
      }
    }
  );

  app.patch(
    '/api/tenant/camera-assignments/:assignmentId',
    requireTenantAuth(['admin']),
    async (req: TenantAuthedRequest, res: Response) => {
      try {
        const instId = req.tenantAuth!.institutionId;
        const existing = await cameraRepository.getAssignmentById(
          instId,
          String(req.params.assignmentId)
        );
        if (!existing) {
          return res.status(404).json({ error: 'Camera assignment not found in your institution.' });
        }

        const patch = req.body || {};
        const inst = eduosRepository.getInstitutionById(instId);
        if (!inst) {
          return res.status(404).json({ error: 'Institution not found.' });
        }
        if (patch.campusId && !inst.campuses?.some((c) => c.id === patch.campusId)) {
          return res.status(400).json({ error: 'campusId does not belong to your institution.' });
        }
        if (patch.facultyId && !inst.faculties?.some((f) => f.id === patch.facultyId)) {
          return res.status(400).json({ error: 'facultyId does not belong to your institution.' });
        }
        if (patch.departmentId && !inst.departments?.some((d) => d.id === patch.departmentId)) {
          return res.status(400).json({ error: 'departmentId does not belong to your institution.' });
        }
        if (
          patch.courseId &&
          !eduosRepository.getCoursesByInst(instId).some((c) => c.id === patch.courseId)
        ) {
          return res.status(400).json({ error: 'courseId does not belong to your institution.' });
        }
        if (
          patch.subjectId &&
          !eduosRepository.getSubjectsByInst(instId).some((s) => s.id === patch.subjectId)
        ) {
          return res.status(400).json({ error: 'subjectId does not belong to your institution.' });
        }
        if (
          patch.timetableEntryId &&
          !eduosRepository.getTimetableByInst(instId).some((t) => t.id === patch.timetableEntryId)
        ) {
          return res.status(400).json({
            error: 'timetableEntryId does not belong to your institution.',
          });
        }

        const updated: CameraAssignment = {
          ...existing,
          campusId: patch.campusId !== undefined ? patch.campusId || undefined : existing.campusId,
          facultyId: patch.facultyId !== undefined ? patch.facultyId || undefined : existing.facultyId,
          departmentId:
            patch.departmentId !== undefined ? patch.departmentId || undefined : existing.departmentId,
          courseId: patch.courseId !== undefined ? patch.courseId || undefined : existing.courseId,
          subjectId: patch.subjectId !== undefined ? patch.subjectId || undefined : existing.subjectId,
          timetableEntryId:
            patch.timetableEntryId !== undefined
              ? patch.timetableEntryId || undefined
              : existing.timetableEntryId,
          checkpointLabel:
            typeof patch.checkpointLabel === 'string' && patch.checkpointLabel.trim()
              ? patch.checkpointLabel.trim()
              : existing.checkpointLabel,
          scheduleDays: Array.isArray(patch.scheduleDays)
            ? patch.scheduleDays.filter((d: unknown) => typeof d === 'string' && d.trim())
            : existing.scheduleDays,
          startTime: patch.startTime !== undefined ? patch.startTime || undefined : existing.startTime,
          endTime: patch.endTime !== undefined ? patch.endTime || undefined : existing.endTime,
          isActive: typeof patch.isActive === 'boolean' ? patch.isActive : existing.isActive,
        };

        const saved = await cameraRepository.upsertAssignment(updated);
        return res.json({ ok: true, assignment: saved });
      } catch (err: any) {
        console.error('PATCH /api/tenant/camera-assignments/:assignmentId error:', err);
        return res.status(500).json({ error: err?.message || 'Failed to update assignment.' });
      }
    }
  );

  app.delete(
    '/api/tenant/camera-assignments/:assignmentId',
    requireTenantAuth(['admin']),
    async (req: TenantAuthedRequest, res: Response) => {
      try {
        const instId = req.tenantAuth!.institutionId;
        const deleted = await cameraRepository.deleteAssignment(
          instId,
          String(req.params.assignmentId)
        );
        if (!deleted) {
          return res.status(404).json({ error: 'Camera assignment not found in your institution.' });
        }
        return res.json({ ok: true });
      } catch (err: any) {
        console.error('DELETE /api/tenant/camera-assignments/:assignmentId error:', err);
        return res.status(500).json({ error: err?.message || 'Failed to delete assignment.' });
      }
    }
  );

  // ==================== PLATFORM ADMIN FLEET MONITORING (HIDDEN PORTAL) ====================

  app.get(
    '/api/platform/cameras/summary',
    async (req: Request, res: Response) => {
      try {
        const adminSession = extractPlatformAdminSession(req);
        if (!adminSession) {
          return res.status(401).json({ error: 'Platform Admin authentication required.' });
        }
        const summary = await cameraRepository.getPlatformFleetSummary();
        return res.json({ ok: true, summary });
      } catch (err: any) {
        console.error('GET /api/platform/cameras/summary error:', err);
        return res.status(500).json({ error: err?.message || 'Failed to compute camera fleet summary.' });
      }
    }
  );
}
