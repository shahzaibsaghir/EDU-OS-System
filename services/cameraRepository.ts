import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { SupabaseClient } from '@supabase/supabase-js';
import {
  AttendanceHubTokenScope,
  CameraAssignment,
  CameraDevice,
  CameraHealthLog,
  CameraHealthSource,
  CameraStatus,
  CameraType,
} from '../types';
import { eduosRepository } from './eduosRepository';

interface LocalCameraStore {
  cameras: CameraDevice[];
  healthLogs: CameraHealthLog[];
  assignments: CameraAssignment[];
}

export const VALID_CAMERA_TYPES: CameraType[] = [
  'main_gate',
  'exit_gate',
  'classroom',
  'faculty',
];

export const VALID_CAMERA_STATUSES: CameraStatus[] = [
  'online',
  'offline',
  'degraded',
  'maintenance',
  'disabled',
];

const IPV4_REGEX =
  /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
const IPV6_REGEX = /^[0-9a-fA-F:]{2,45}$/;
const LAN_HOST_REGEX = /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

export function isValidCameraIpOrHost(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 255) return false;
  if (trimmed.includes('://') || trimmed.includes('/') || trimmed.includes('?') || trimmed.includes('@')) {
    return false;
  }
  return IPV4_REGEX.test(trimmed) || (trimmed.includes(':') && IPV6_REGEX.test(trimmed)) || LAN_HOST_REGEX.test(trimmed);
}

export function isCameraTypeAllowedForHubScope(
  cameraType: CameraType,
  hubScope: AttendanceHubTokenScope
): boolean {
  if (hubScope === 'all_checkpoints') return true;
  if (hubScope === 'gate_entry') return cameraType === 'main_gate';
  if (hubScope === 'gate_exit') return cameraType === 'exit_gate';
  if (hubScope === 'classroom_kiosk') return cameraType === 'classroom' || cameraType === 'faculty';
  return false;
}

export function isScanTypeAllowedForCameraType(
  scanType: 'gate' | 'gate_exit' | 'class' | 'checkpoint',
  cameraType: CameraType
): boolean {
  if (cameraType === 'main_gate') return scanType === 'gate';
  if (cameraType === 'exit_gate') return scanType === 'gate_exit';
  if (cameraType === 'classroom') return scanType === 'class' || scanType === 'checkpoint';
  if (cameraType === 'faculty') return scanType === 'checkpoint';
  return false;
}

export function computeEffectiveCameraStatus(
  cam: CameraDevice,
  staleThresholdMs = 3 * 60 * 1000
): { effectiveStatus: CameraStatus; isStale: boolean } {
  if (cam.status === 'maintenance' || cam.status === 'disabled' || cam.status === 'offline') {
    return { effectiveStatus: cam.status, isStale: false };
  }
  if (!cam.lastSeenAt) {
    return { effectiveStatus: cam.status, isStale: false };
  }
  const seenMs = Date.parse(cam.lastSeenAt);
  if (!Number.isFinite(seenMs)) {
    return { effectiveStatus: cam.status, isStale: false };
  }
  if (Date.now() - seenMs > staleThresholdMs) {
    return { effectiveStatus: 'offline', isStale: true };
  }
  return { effectiveStatus: cam.status, isStale: false };
}

function mapCameraRow(r: any): CameraDevice {
  return {
    id: r.id,
    institutionId: r.institution_id,
    hubId: r.hub_id,
    cameraName: r.camera_name,
    cameraType: r.camera_type as CameraType,
    cameraIp: r.camera_ip,
    cameraLocation: r.camera_location || '',
    building: r.building || '',
    floor: r.floor || '',
    room: r.room || '',
    status: (r.status || 'online') as CameraStatus,
    lastSeenAt: r.last_seen_at || undefined,
    createdAt: r.created_at,
    updatedAt: r.updated_at || undefined,
  };
}

function mapHealthLogRow(r: any): CameraHealthLog {
  return {
    id: r.id,
    institutionId: r.institution_id,
    hubId: r.hub_id,
    cameraId: r.camera_id,
    status: r.status,
    source: r.source,
    latencyMs: r.latency_ms != null ? Number(r.latency_ms) : undefined,
    fps: r.fps != null ? Number(r.fps) : undefined,
    packetLossPct: r.packet_loss_pct != null ? Number(r.packet_loss_pct) : undefined,
    streamResolution: r.stream_resolution || undefined,
    errorCode: r.error_code || undefined,
    message: r.message || undefined,
    recordedAt: r.recorded_at,
  };
}

function mapAssignmentRow(r: any): CameraAssignment {
  return {
    id: r.id,
    institutionId: r.institution_id,
    cameraId: r.camera_id,
    assignmentScope: r.assignment_scope as CameraType,
    campusId: r.campus_id || undefined,
    facultyId: r.faculty_id || undefined,
    departmentId: r.department_id || undefined,
    courseId: r.course_id || undefined,
    subjectId: r.subject_id || undefined,
    timetableEntryId: r.timetable_entry_id || undefined,
    checkpointLabel: r.checkpoint_label || '',
    scheduleDays: Array.isArray(r.schedule_days) ? r.schedule_days : [],
    startTime: r.start_time || undefined,
    endTime: r.end_time || undefined,
    isActive: Boolean(r.is_active),
    assignedBy: r.assigned_by || undefined,
    createdAt: r.created_at,
    updatedAt: r.updated_at || undefined,
  };
}

function toCameraRow(c: CameraDevice) {
  return {
    id: c.id,
    institution_id: c.institutionId,
    hub_id: c.hubId,
    camera_name: c.cameraName,
    camera_type: c.cameraType,
    camera_ip: c.cameraIp,
    camera_location: c.cameraLocation,
    building: c.building || '',
    floor: c.floor || '',
    room: c.room || '',
    status: c.status,
    last_seen_at: c.lastSeenAt || null,
    created_at: c.createdAt,
    updated_at: c.updatedAt || new Date().toISOString(),
  };
}

function toHealthLogRow(l: CameraHealthLog) {
  return {
    id: l.id,
    institution_id: l.institutionId,
    hub_id: l.hubId,
    camera_id: l.cameraId,
    status: l.status,
    source: l.source,
    latency_ms: l.latencyMs ?? null,
    fps: l.fps ?? null,
    packet_loss_pct: l.packetLossPct ?? null,
    stream_resolution: l.streamResolution || null,
    error_code: l.errorCode || null,
    message: l.message || null,
    recorded_at: l.recordedAt,
  };
}

function toAssignmentRow(a: CameraAssignment) {
  return {
    id: a.id,
    institution_id: a.institutionId,
    camera_id: a.cameraId,
    assignment_scope: a.assignmentScope,
    campus_id: a.campusId || null,
    faculty_id: a.facultyId || null,
    department_id: a.departmentId || null,
    course_id: a.courseId || null,
    subject_id: a.subjectId || null,
    timetable_entry_id: a.timetableEntryId || null,
    checkpoint_label: a.checkpointLabel,
    schedule_days: a.scheduleDays || [],
    start_time: a.startTime || null,
    end_time: a.endTime || null,
    is_active: Boolean(a.isActive),
    assigned_by: a.assignedBy || null,
    created_at: a.createdAt,
    updated_at: a.updatedAt || new Date().toISOString(),
  };
}

class CameraRepository {
  private dataDir = path.join(process.cwd(), 'data');
  private storeFile = path.join(this.dataDir, 'cameras_store.json');
  private pgReady = false;
  private attendanceCameraColReady = false;
  private lastProbeAt = 0;

  isPostgresActive(): boolean {
    return this.pgReady;
  }

  hasAttendanceCameraIdColumn(): boolean {
    return this.attendanceCameraColReady;
  }

  private getClient(): SupabaseClient | null {
    return eduosRepository.isSupabaseActive() ? eduosRepository.getSupabaseClient() : null;
  }

  async init(dataDir: string): Promise<void> {
    this.dataDir = dataDir;
    this.storeFile = path.join(dataDir, 'cameras_store.json');

    const ready = await this.probeAndMigrateIfReady(true);
    if (ready) {
      console.log('EduOS Camera Management: Connected to Supabase PostgreSQL.');
    } else if (eduosRepository.isSupabaseActive()) {
      console.warn(
        'EduOS Camera Management: cameras/camera_health_logs/camera_assignments tables not found yet in Supabase; using local JSON fallback until schema SQL is executed.'
      );
    }
  }

  private async probeAndMigrateIfReady(force = false): Promise<boolean> {
    if (this.pgReady) return true;
    const supabase = this.getClient();
    if (!supabase) return false;

    const now = Date.now();
    if (!force && now - this.lastProbeAt < 10_000) {
      return false;
    }
    this.lastProbeAt = now;

    try {
      const [
        { data: camSample, error: camErr },
        { error: logErr },
        { error: assignErr },
        { error: attColErr },
      ] = await Promise.all([
        supabase.from('cameras').select('id').limit(1),
        supabase.from('camera_health_logs').select('id').limit(1),
        supabase.from('camera_assignments').select('id').limit(1),
        supabase.from('attendance_records').select('camera_id').limit(1),
      ]);

      if (!attColErr) {
        this.attendanceCameraColReady = true;
      }

      if (camErr || logErr || assignErr) {
        return false;
      }

      this.pgReady = true;

      if ((!camSample || camSample.length === 0) && fs.existsSync(this.storeFile)) {
        await this.autoMigrateFromLocalJson(supabase);
      }
      return true;
    } catch {
      return false;
    }
  }

  private loadLocalStore(): LocalCameraStore {
    try {
      if (fs.existsSync(this.storeFile)) {
        const parsed = JSON.parse(fs.readFileSync(this.storeFile, 'utf8'));
        return {
          cameras: Array.isArray(parsed.cameras) ? parsed.cameras : [],
          healthLogs: Array.isArray(parsed.healthLogs) ? parsed.healthLogs : [],
          assignments: Array.isArray(parsed.assignments) ? parsed.assignments : [],
        };
      }
    } catch (err) {
      console.error('Failed to read local cameras_store.json:', err);
    }
    return { cameras: [], healthLogs: [], assignments: [] };
  }

  private saveLocalStore(store: LocalCameraStore): void {
    if (!fs.existsSync(this.dataDir)) {
      fs.mkdirSync(this.dataDir, { recursive: true });
    }
    const tmp = `${this.storeFile}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(store, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmp, this.storeFile);
  }

  private async autoMigrateFromLocalJson(supabase: SupabaseClient): Promise<void> {
    const local = this.loadLocalStore();
    if (local.cameras.length === 0 && local.assignments.length === 0 && local.healthLogs.length === 0) {
      return;
    }

    try {
      if (local.cameras.length > 0) {
        const { error: camErr } = await supabase
          .from('cameras')
          .upsert(local.cameras.map(toCameraRow));
        if (camErr) throw camErr;
      }
      if (local.assignments.length > 0) {
        const { error: assignErr } = await supabase
          .from('camera_assignments')
          .upsert(local.assignments.map(toAssignmentRow));
        if (assignErr) throw assignErr;
      }
      if (local.healthLogs.length > 0) {
        const { error: logErr } = await supabase
          .from('camera_health_logs')
          .upsert(local.healthLogs.map(toHealthLogRow));
        if (logErr) throw logErr;
      }

      const backupPath = `${this.storeFile}.migrated.${Date.now()}.bak`;
      fs.renameSync(this.storeFile, backupPath);
      console.log(
        `EduOS Camera Management: Migrated ${local.cameras.length} cameras, ${local.assignments.length} assignments, and ${local.healthLogs.length} health logs to Supabase.`
      );
    } catch (err) {
      console.error('EduOS Camera Management: Auto-migration from local JSON failed:', err);
    }
  }

  // ==================== CAMERAS ====================

  async listCameras(
    institutionId: string,
    filters?: { hubId?: string; cameraType?: CameraType; status?: CameraStatus; building?: string }
  ): Promise<CameraDevice[]> {
    const pg = await this.probeAndMigrateIfReady();
    const supabase = this.getClient();

    if (pg && supabase) {
      let q = supabase
        .from('cameras')
        .select('*')
        .eq('institution_id', institutionId)
        .order('created_at', { ascending: false });

      if (filters?.hubId) q = q.eq('hub_id', filters.hubId);
      if (filters?.cameraType) q = q.eq('camera_type', filters.cameraType);
      if (filters?.status) q = q.eq('status', filters.status);
      if (filters?.building) q = q.eq('building', filters.building);

      const { data, error } = await q;
      if (error) {
        throw new Error(`Failed to list cameras: ${error.message}`);
      }
      return (data || []).map(mapCameraRow);
    }

    const store = this.loadLocalStore();
    return store.cameras.filter((c) => {
      if (c.institutionId !== institutionId) return false;
      if (filters?.hubId && c.hubId !== filters.hubId) return false;
      if (filters?.cameraType && c.cameraType !== filters.cameraType) return false;
      if (filters?.status && c.status !== filters.status) return false;
      if (filters?.building && c.building !== filters.building) return false;
      return true;
    });
  }

  async getCameraById(institutionId: string, cameraId: string): Promise<CameraDevice | null> {
    const pg = await this.probeAndMigrateIfReady();
    const supabase = this.getClient();

    if (pg && supabase) {
      const { data, error } = await supabase
        .from('cameras')
        .select('*')
        .eq('institution_id', institutionId)
        .eq('id', cameraId)
        .maybeSingle();

      if (error) throw new Error(`Failed to fetch camera: ${error.message}`);
      return data ? mapCameraRow(data) : null;
    }

    const store = this.loadLocalStore();
    return store.cameras.find((c) => c.institutionId === institutionId && c.id === cameraId) || null;
  }

  async findCameraInHub(
    institutionId: string,
    hubId: string,
    criteria: { cameraId?: string; cameraIp?: string; cameraName?: string }
  ): Promise<CameraDevice | null> {
    const list = await this.listCameras(institutionId, { hubId });
    return (
      list.find(
        (c) =>
          (criteria.cameraId && c.id === criteria.cameraId) ||
          (criteria.cameraIp && c.cameraIp.toLowerCase() === criteria.cameraIp.toLowerCase()) ||
          (criteria.cameraName && c.cameraName.toLowerCase() === criteria.cameraName.toLowerCase())
      ) || null
    );
  }

  async upsertCamera(camera: CameraDevice): Promise<CameraDevice> {
    const pg = await this.probeAndMigrateIfReady();
    const supabase = this.getClient();
    const nowIso = new Date().toISOString();
    const nextCamera: CameraDevice = {
      ...camera,
      createdAt: camera.createdAt || nowIso,
      updatedAt: nowIso,
    };

    if (pg && supabase) {
      const { data, error } = await supabase
        .from('cameras')
        .upsert(toCameraRow(nextCamera), { onConflict: 'id' })
        .select('*')
        .single();

      if (error) {
        throw new Error(`Failed to save camera: ${error.message}`);
      }
      return mapCameraRow(data);
    }

    const store = this.loadLocalStore();
    const idx = store.cameras.findIndex(
      (c) =>
        c.id === nextCamera.id ||
        (c.institutionId === nextCamera.institutionId &&
          c.hubId === nextCamera.hubId &&
          c.cameraName.toLowerCase() === nextCamera.cameraName.toLowerCase())
    );
    if (idx !== -1) {
      const preservedCreatedAt = store.cameras[idx].createdAt || nextCamera.createdAt;
      store.cameras[idx] = { ...nextCamera, id: store.cameras[idx].id, createdAt: preservedCreatedAt };
      this.saveLocalStore(store);
      return store.cameras[idx];
    }
    store.cameras = [nextCamera, ...store.cameras];
    this.saveLocalStore(store);
    return nextCamera;
  }

  async touchCameraHeartbeat(params: {
    institutionId: string;
    cameraId: string;
    status: CameraStatus;
    lastSeenAt: string;
  }): Promise<CameraDevice | null> {
    const existing = await this.getCameraById(params.institutionId, params.cameraId);
    if (!existing) return null;

    // Preserve administrative 'disabled' or 'maintenance' lock unless explicitly cleared by admin
    const nextStatus: CameraStatus =
      existing.status === 'disabled' || existing.status === 'maintenance'
        ? existing.status
        : params.status;

    const updated: CameraDevice = {
      ...existing,
      status: nextStatus,
      lastSeenAt: params.lastSeenAt,
      updatedAt: params.lastSeenAt,
    };
    return this.upsertCamera(updated);
  }

  async deleteCamera(institutionId: string, cameraId: string): Promise<boolean> {
    const pg = await this.probeAndMigrateIfReady();
    const supabase = this.getClient();

    if (pg && supabase) {
      const { data, error } = await supabase
        .from('cameras')
        .delete()
        .eq('institution_id', institutionId)
        .eq('id', cameraId)
        .select('id');

      if (error) {
        throw new Error(`Failed to delete camera: ${error.message}`);
      }
      return Array.isArray(data) && data.length > 0;
    }

    const store = this.loadLocalStore();
    const prevLen = store.cameras.length;
    store.cameras = store.cameras.filter(
      (c) => !(c.institutionId === institutionId && c.id === cameraId)
    );
    if (store.cameras.length === prevLen) return false;

    store.healthLogs = store.healthLogs.filter(
      (l) => !(l.institutionId === institutionId && l.cameraId === cameraId)
    );
    store.assignments = store.assignments.filter(
      (a) => !(a.institutionId === institutionId && a.cameraId === cameraId)
    );
    this.saveLocalStore(store);
    return true;
  }

  // ==================== CAMERA HEALTH LOGS ====================

  async appendHealthLog(log: CameraHealthLog): Promise<CameraHealthLog> {
    const pg = await this.probeAndMigrateIfReady();
    const supabase = this.getClient();

    if (pg && supabase) {
      const { data, error } = await supabase
        .from('camera_health_logs')
        .insert(toHealthLogRow(log))
        .select('*')
        .single();

      if (error) {
        throw new Error(`Failed to insert camera health log: ${error.message}`);
      }
      return mapHealthLogRow(data);
    }

    const store = this.loadLocalStore();
    store.healthLogs = [log, ...store.healthLogs].slice(0, 2000);
    this.saveLocalStore(store);
    return log;
  }

  async listHealthLogs(
    institutionId: string,
    cameraId?: string,
    limit = 50,
    filters?: { source?: CameraHealthSource; status?: CameraStatus | 'error' }
  ): Promise<CameraHealthLog[]> {
    const safeLimit = Math.min(Math.max(limit, 1), 250);
    const pg = await this.probeAndMigrateIfReady();
    const supabase = this.getClient();

    if (pg && supabase) {
      let q = supabase
        .from('camera_health_logs')
        .select('*')
        .eq('institution_id', institutionId)
        .order('recorded_at', { ascending: false })
        .limit(safeLimit);

      if (cameraId) q = q.eq('camera_id', cameraId);
      if (filters?.source) q = q.eq('source', filters.source);
      if (filters?.status) q = q.eq('status', filters.status);

      const { data, error } = await q;

      if (error) {
        throw new Error(`Failed to fetch camera health logs: ${error.message}`);
      }
      return (data || []).map(mapHealthLogRow);
    }

    const store = this.loadLocalStore();
    return store.healthLogs
      .filter(
        (l) =>
          l.institutionId === institutionId &&
          (!cameraId || l.cameraId === cameraId) &&
          (!filters?.source || l.source === filters.source) &&
          (!filters?.status || l.status === filters.status)
      )
      .sort((a, b) => Date.parse(b.recordedAt) - Date.parse(a.recordedAt))
      .slice(0, safeLimit);
  }

  async seedDemoCamerasIfEmpty(
    institutionId: string,
    payload: {
      cameras: CameraDevice[];
      assignments: CameraAssignment[];
      healthLogs: CameraHealthLog[];
    }
  ): Promise<{ seededCameras: number }> {
    const existing = await this.listCameras(institutionId);
    if (existing.length > 0 || payload.cameras.length === 0) {
      return { seededCameras: 0 };
    }

    for (const cam of payload.cameras) {
      await this.upsertCamera({ ...cam, institutionId });
    }
    for (const assign of payload.assignments) {
      await this.upsertAssignment({ ...assign, institutionId });
    }
    for (const log of payload.healthLogs) {
      await this.appendHealthLog({ ...log, institutionId });
    }
    return { seededCameras: payload.cameras.length };
  }

  // ==================== CAMERA ASSIGNMENTS ====================

  async listAssignments(
    institutionId: string,
    filters?: { cameraId?: string; isActive?: boolean; courseId?: string; facultyId?: string }
  ): Promise<CameraAssignment[]> {
    const pg = await this.probeAndMigrateIfReady();
    const supabase = this.getClient();

    if (pg && supabase) {
      let q = supabase
        .from('camera_assignments')
        .select('*')
        .eq('institution_id', institutionId)
        .order('created_at', { ascending: false });

      if (filters?.cameraId) q = q.eq('camera_id', filters.cameraId);
      if (typeof filters?.isActive === 'boolean') q = q.eq('is_active', filters.isActive);
      if (filters?.courseId) q = q.eq('course_id', filters.courseId);
      if (filters?.facultyId) q = q.eq('faculty_id', filters.facultyId);

      const { data, error } = await q;
      if (error) {
        throw new Error(`Failed to list camera assignments: ${error.message}`);
      }
      return (data || []).map(mapAssignmentRow);
    }

    const store = this.loadLocalStore();
    return store.assignments.filter((a) => {
      if (a.institutionId !== institutionId) return false;
      if (filters?.cameraId && a.cameraId !== filters.cameraId) return false;
      if (typeof filters?.isActive === 'boolean' && a.isActive !== filters.isActive) return false;
      if (filters?.courseId && a.courseId !== filters.courseId) return false;
      if (filters?.facultyId && a.facultyId !== filters.facultyId) return false;
      return true;
    });
  }

  async getAssignmentById(institutionId: string, assignmentId: string): Promise<CameraAssignment | null> {
    const pg = await this.probeAndMigrateIfReady();
    const supabase = this.getClient();

    if (pg && supabase) {
      const { data, error } = await supabase
        .from('camera_assignments')
        .select('*')
        .eq('institution_id', institutionId)
        .eq('id', assignmentId)
        .maybeSingle();

      if (error) throw new Error(`Failed to fetch camera assignment: ${error.message}`);
      return data ? mapAssignmentRow(data) : null;
    }

    const store = this.loadLocalStore();
    return (
      store.assignments.find((a) => a.institutionId === institutionId && a.id === assignmentId) ||
      null
    );
  }

  async upsertAssignment(assignment: CameraAssignment): Promise<CameraAssignment> {
    const pg = await this.probeAndMigrateIfReady();
    const supabase = this.getClient();
    const nowIso = new Date().toISOString();
    const next: CameraAssignment = {
      ...assignment,
      createdAt: assignment.createdAt || nowIso,
      updatedAt: nowIso,
    };

    if (pg && supabase) {
      const { data, error } = await supabase
        .from('camera_assignments')
        .upsert(toAssignmentRow(next), { onConflict: 'id' })
        .select('*')
        .single();

      if (error) {
        throw new Error(`Failed to save camera assignment: ${error.message}`);
      }
      return mapAssignmentRow(data);
    }

    const store = this.loadLocalStore();
    const idx = store.assignments.findIndex(
      (a) => a.institutionId === next.institutionId && a.id === next.id
    );
    if (idx !== -1) {
      store.assignments[idx] = { ...next, createdAt: store.assignments[idx].createdAt || next.createdAt };
    } else {
      store.assignments = [next, ...store.assignments];
    }
    this.saveLocalStore(store);
    return next;
  }

  async deleteAssignment(institutionId: string, assignmentId: string): Promise<boolean> {
    const pg = await this.probeAndMigrateIfReady();
    const supabase = this.getClient();

    if (pg && supabase) {
      const { data, error } = await supabase
        .from('camera_assignments')
        .delete()
        .eq('institution_id', institutionId)
        .eq('id', assignmentId)
        .select('id');

      if (error) {
        throw new Error(`Failed to delete camera assignment: ${error.message}`);
      }
      return Array.isArray(data) && data.length > 0;
    }

    const store = this.loadLocalStore();
    const prevLen = store.assignments.length;
    store.assignments = store.assignments.filter(
      (a) => !(a.institutionId === institutionId && a.id === assignmentId)
    );
    if (store.assignments.length === prevLen) return false;
    this.saveLocalStore(store);
    return true;
  }

  async resolveActiveAssignmentForCamera(
    institutionId: string,
    cameraId: string,
    isoTimestamp?: string
  ): Promise<CameraAssignment | null> {
    const active = await this.listAssignments(institutionId, { cameraId, isActive: true });
    if (active.length === 0) return null;

    const when = isoTimestamp ? new Date(isoTimestamp) : new Date();
    const validWhen = Number.isNaN(when.getTime()) ? new Date() : when;
    const dayName = validWhen.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
    const hhmm = `${String(validWhen.getHours()).padStart(2, '0')}:${String(
      validWhen.getMinutes()
    ).padStart(2, '0')}`;

    const exactSlot = active.find((a) => {
      const daysMatch =
        !a.scheduleDays ||
        a.scheduleDays.length === 0 ||
        a.scheduleDays.some((d) => d.toLowerCase() === dayName);
      if (!daysMatch) return false;
      if (a.startTime && a.endTime) {
        return hhmm >= a.startTime && hhmm <= a.endTime;
      }
      return true;
    });

    return exactSlot || active[0];
  }

  // ==================== PLATFORM FLEET SUMMARY ====================

  async getPlatformFleetSummary(): Promise<{
    totalCameras: number;
    online: number;
    offline: number;
    degraded: number;
    maintenance: number;
    disabled: number;
    byType: Record<CameraType, number>;
    byInstitution: Array<{
      institutionId: string;
      total: number;
      online: number;
      offline: number;
      degraded: number;
      maintenance: number;
      disabled: number;
    }>;
  }> {
    const pg = await this.probeAndMigrateIfReady();
    const supabase = this.getClient();

    let allCameras: CameraDevice[] = [];
    if (pg && supabase) {
      const { data, error } = await supabase.from('cameras').select('*');
      if (error) throw new Error(`Failed to load camera summary: ${error.message}`);
      allCameras = (data || []).map(mapCameraRow);
    } else {
      allCameras = this.loadLocalStore().cameras;
    }

    const byType: Record<CameraType, number> = {
      main_gate: 0,
      exit_gate: 0,
      classroom: 0,
      faculty: 0,
    };
    const instMap = new Map<
      string,
      {
        institutionId: string;
        total: number;
        online: number;
        offline: number;
        degraded: number;
        maintenance: number;
        disabled: number;
      }
    >();

    let online = 0;
    let offline = 0;
    let degraded = 0;
    let maintenance = 0;
    let disabled = 0;

    for (const cam of allCameras) {
      if (cam.cameraType in byType) {
        byType[cam.cameraType] += 1;
      }
      const { effectiveStatus } = computeEffectiveCameraStatus(cam);
      if (effectiveStatus === 'online') online++;
      else if (effectiveStatus === 'offline') offline++;
      else if (effectiveStatus === 'degraded') degraded++;
      else if (effectiveStatus === 'maintenance') maintenance++;
      else if (effectiveStatus === 'disabled') disabled++;

      const bucket = instMap.get(cam.institutionId) || {
        institutionId: cam.institutionId,
        total: 0,
        online: 0,
        offline: 0,
        degraded: 0,
        maintenance: 0,
        disabled: 0,
      };
      bucket.total++;
      bucket[effectiveStatus]++;
      instMap.set(cam.institutionId, bucket);
    }

    return {
      totalCameras: allCameras.length,
      online,
      offline,
      degraded,
      maintenance,
      disabled,
      byType,
      byInstitution: Array.from(instMap.values()),
    };
  }

  newId(prefix: string): string {
    return `${prefix}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  }
}

export const cameraRepository = new CameraRepository();
