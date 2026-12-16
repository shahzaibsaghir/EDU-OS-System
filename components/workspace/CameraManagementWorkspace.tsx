import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Cpu,
  Edit3,
  Link2,
  Plus,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import {
  AttendanceHubDevice,
  AttendanceHubTokenScope,
  CameraAssignment,
  CameraDevice,
  CameraHealthLog,
  CameraHealthSource,
  CameraStatus,
  CameraType,
  Course,
  Institution,
  Subject,
  TimetableEntry,
} from '../../types';
import { apiFetch } from '../../services/apiClient';

interface EnrichedCamera extends CameraDevice {
  effectiveStatus: CameraStatus;
  isStale: boolean;
  hubName?: string;
  hubCheckpointType?: AttendanceHubTokenScope;
  assignments: CameraAssignment[];
}

interface EnrichedAttendanceHub extends AttendanceHubDevice {
  connectedCameraCount: number;
  onlineCameraCount: number;
  cameras: Array<CameraDevice & { effectiveStatus: CameraStatus; isStale: boolean }>;
}

interface CameraManagementWorkspaceProps {
  institution?: Institution;
  selectedCampusId: string;
  courses: Course[];
  subjects: Subject[];
  timetable: TimetableEntry[];
  onNotify: (msg: string) => void;
}

type WorkspaceSubTab = 'fleet' | 'health' | 'hubs';

const CAMERA_TYPE_LABELS: Record<CameraType, string> = {
  main_gate: 'Main Gate',
  exit_gate: 'Exit Gate',
  classroom: 'Classroom',
  faculty: 'Faculty',
};

const HUB_SCOPE_LABELS: Record<AttendanceHubTokenScope, string> = {
  all_checkpoints: 'All Checkpoints',
  gate_entry: 'Gate Entry Only',
  gate_exit: 'Gate Exit Only',
  classroom_kiosk: 'Classroom & Faculty',
};

const CAMERA_STATUS_LABELS: Record<CameraStatus | 'error', string> = {
  online: 'Online',
  offline: 'Offline',
  degraded: 'Degraded',
  maintenance: 'Maintenance',
  disabled: 'Disabled',
  error: 'Error',
};

const HEALTH_SOURCE_LABELS: Record<CameraHealthSource, string> = {
  hub_heartbeat: 'Hub Heartbeat',
  admin_action: 'Admin Action',
  watchdog_timeout: 'Watchdog Timeout',
  scan_activity: 'Scan Activity',
};

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const IPV4_REGEX =
  /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
const IPV6_REGEX = /^[0-9a-fA-F:]{2,45}$/;
const LAN_HOST_REGEX =
  /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

function isValidIpOrHostClient(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 255) return false;
  if (trimmed.includes('://') || trimmed.includes('/') || trimmed.includes('?') || trimmed.includes('@')) {
    return false;
  }
  return IPV4_REGEX.test(trimmed) || (trimmed.includes(':') && IPV6_REGEX.test(trimmed)) || LAN_HOST_REGEX.test(trimmed);
}

function getAllowedCameraTypesForHubScope(scope?: AttendanceHubTokenScope): CameraType[] {
  if (!scope || scope === 'all_checkpoints') {
    return ['main_gate', 'exit_gate', 'classroom', 'faculty'];
  }
  if (scope === 'gate_entry') return ['main_gate'];
  if (scope === 'gate_exit') return ['exit_gate'];
  if (scope === 'classroom_kiosk') return ['classroom', 'faculty'];
  return ['main_gate', 'exit_gate', 'classroom', 'faculty'];
}

function formatRelativeTime(iso?: string): string {
  if (!iso) return 'Never';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return 'Unknown';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(ms).toLocaleDateString();
}

function formatExactTimestamp(iso?: string): string {
  if (!iso) return '—';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '—';
  return new Date(ms).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function StatusIndicator({
  status,
  isStale = false,
}: {
  status: CameraStatus | 'error';
  isStale?: boolean;
}) {
  const label = isStale ? 'Offline (Stale)' : CAMERA_STATUS_LABELS[status] || status;
  const colorClass =
    status === 'online' && !isStale
      ? 'text-emerald-700'
      : status === 'degraded' || status === 'maintenance'
      ? 'text-amber-700'
      : status === 'disabled'
      ? 'text-slate-500'
      : 'text-red-700';
  const dotClass =
    status === 'online' && !isStale
      ? 'bg-emerald-600'
      : status === 'degraded' || status === 'maintenance'
      ? 'bg-amber-500'
      : status === 'disabled'
      ? 'bg-slate-400'
      : 'bg-red-600';

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${colorClass}`}>
      <span className={`w-2 h-2 rounded-full shrink-0 ${dotClass}`} aria-hidden="true" />
      {label}
    </span>
  );
}

export const CameraManagementWorkspace: React.FC<CameraManagementWorkspaceProps> = ({
  institution,
  selectedCampusId,
  courses,
  subjects,
  timetable,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<WorkspaceSubTab>('fleet');
  const [cameras, setCameras] = useState<EnrichedCamera[]>([]);
  const [hubs, setHubs] = useState<EnrichedAttendanceHub[]>([]);
  const [healthLogs, setHealthLogs] = useState<CameraHealthLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Dashboard Filters
  const [typeFilter, setTypeFilter] = useState<'all' | CameraType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | CameraStatus>('all');
  const [hubFilter, setHubFilter] = useState<string>('all');
  const [buildingFilter, setBuildingFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Add / Edit Camera Modal State
  const [cameraModalOpen, setCameraModalOpen] = useState(false);
  const [editingCamera, setEditingCamera] = useState<EnrichedCamera | null>(null);
  const [formHubId, setFormHubId] = useState('');
  const [formCameraName, setFormCameraName] = useState('');
  const [formCameraType, setFormCameraType] = useState<CameraType>('main_gate');
  const [formCameraIp, setFormCameraIp] = useState('');
  const [formCameraLocation, setFormCameraLocation] = useState('');
  const [formBuilding, setFormBuilding] = useState('');
  const [formFloor, setFormFloor] = useState('');
  const [formRoom, setFormRoom] = useState('');
  const [formStatus, setFormStatus] = useState<CameraStatus>('online');
  const [formError, setFormError] = useState<string | null>(null);
  const [savingCamera, setSavingCamera] = useState(false);

  // Delete Camera Confirmation State
  const [confirmDeleteCamera, setConfirmDeleteCamera] = useState<EnrichedCamera | null>(null);
  const [deletingCameraId, setDeletingCameraId] = useState<string | null>(null);

  // Camera Assignment Modal State
  const [assigningCamera, setAssigningCamera] = useState<EnrichedCamera | null>(null);
  const [editingAssignment, setEditingAssignment] = useState<CameraAssignment | null>(null);
  const [assignCampusId, setAssignCampusId] = useState('');
  const [assignFacultyId, setAssignFacultyId] = useState('');
  const [assignDepartmentId, setAssignDepartmentId] = useState('');
  const [assignCourseId, setAssignCourseId] = useState('');
  const [assignSubjectId, setAssignSubjectId] = useState('');
  const [assignTimetableId, setAssignTimetableId] = useState('');
  const [assignLabel, setAssignLabel] = useState('');
  const [assignDays, setAssignDays] = useState<string[]>([
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
  ]);
  const [assignStartTime, setAssignStartTime] = useState('08:30');
  const [assignEndTime, setAssignEndTime] = useState('16:30');
  const [assignActive, setAssignActive] = useState(true);
  const [assignError, setAssignError] = useState<string | null>(null);
  const [savingAssignment, setSavingAssignment] = useState(false);

  // Health Monitor Filters
  const [healthCameraFilter, setHealthCameraFilter] = useState<string>('all');
  const [healthSourceFilter, setHealthSourceFilter] = useState<'all' | CameraHealthSource>('all');
  const [healthStatusFilter, setHealthStatusFilter] = useState<'all' | CameraStatus | 'error'>('all');
  const [updatingStatusCameraId, setUpdatingStatusCameraId] = useState<string | null>(null);

  // Attendance Hubs Integration State
  const [expandedHubIds, setExpandedHubIds] = useState<Record<string, boolean>>({});
  const [selectedHubForDocs, setSelectedHubForDocs] = useState<string>('');
  const [activePayloadTab, setActivePayloadTab] = useState<'register' | 'sync' | 'heartbeat' | 'scan'>(
    'heartbeat'
  );
  const [copiedPayload, setCopiedPayload] = useState(false);
  const [showHubForm, setShowHubForm] = useState(false);
  const [newHubName, setNewHubName] = useState('');
  const [newHubSerial, setNewHubSerial] = useState('');
  const [newHubCampusId, setNewHubCampusId] = useState('');
  const [newHubLocation, setNewHubLocation] = useState('');
  const [newHubScope, setNewHubScope] = useState<AttendanceHubTokenScope>('all_checkpoints');
  const [newHubFirmware, setNewHubFirmware] = useState('2.4.1');
  const [hubFormError, setHubFormError] = useState<string | null>(null);
  const [savingHub, setSavingHub] = useState(false);

  const campuses = institution?.campuses || [];
  const faculties = institution?.faculties || [];
  const departments = institution?.departments || [];

  const loadFleetAndHubs = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [camRes, hubRes] = await Promise.all([
        apiFetch('/api/tenant/cameras'),
        apiFetch('/api/tenant/attendance-hubs'),
      ]);
      const [camData, hubData] = await Promise.all([camRes.json(), hubRes.json()]);
      if (!camRes.ok) {
        throw new Error(camData.error || 'Failed to load camera inventory.');
      }
      if (!hubRes.ok) {
        throw new Error(hubData.error || 'Failed to load Attendance Hubs.');
      }
      const camList: EnrichedCamera[] = Array.isArray(camData.cameras) ? camData.cameras : [];
      const hubList: EnrichedAttendanceHub[] = Array.isArray(hubData.hubs) ? hubData.hubs : [];
      setCameras(camList);
      setHubs(hubList);
      if (hubList.length > 0) {
        setSelectedHubForDocs((prev) => (prev && hubList.some((h) => h.id === prev) ? prev : hubList[0].id));
      }
      setAssigningCamera((prev) =>
        prev ? camList.find((c) => c.id === prev.id) || null : null
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to load camera network state.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadHealthLogs = useCallback(async () => {
    setLoadingLogs(true);
    try {
      const params = new URLSearchParams({ limit: '150' });
      if (healthCameraFilter !== 'all') params.set('cameraId', healthCameraFilter);
      if (healthSourceFilter !== 'all') params.set('source', healthSourceFilter);
      if (healthStatusFilter !== 'all') params.set('status', healthStatusFilter);
      const res = await apiFetch(`/api/tenant/camera-health-logs?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setHealthLogs(Array.isArray(data.logs) ? data.logs : []);
      }
    } catch {
      // Non-fatal telemetry log fetch failure
    } finally {
      setLoadingLogs(false);
    }
  }, [healthCameraFilter, healthSourceFilter, healthStatusFilter]);

  useEffect(() => {
    void loadFleetAndHubs();
  }, [loadFleetAndHubs]);

  useEffect(() => {
    if (subTab === 'health') {
      void loadHealthLogs();
    }
  }, [subTab, loadHealthLogs]);

  // Campus-scoped hubs & cameras (honors AdminLayout's top-bar campus filter when active)
  const campusScopedHubs = useMemo(() => {
    if (selectedCampusId === 'ALL') return hubs;
    return hubs.filter((h) => h.campusId === selectedCampusId);
  }, [hubs, selectedCampusId]);

  const campusScopedCameras = useMemo(() => {
    if (selectedCampusId === 'ALL') return cameras;
    const hubIds = new Set(campusScopedHubs.map((h) => h.id));
    return cameras.filter((c) => hubIds.has(c.hubId));
  }, [cameras, campusScopedHubs, selectedCampusId]);

  const uniqueBuildings = useMemo(() => {
    const set = new Set<string>();
    campusScopedCameras.forEach((c) => {
      if (c.building?.trim()) set.add(c.building.trim());
    });
    return Array.from(set).sort();
  }, [campusScopedCameras]);

  const filteredCameras = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return campusScopedCameras.filter((cam) => {
      if (typeFilter !== 'all' && cam.cameraType !== typeFilter) return false;
      if (statusFilter !== 'all' && cam.effectiveStatus !== statusFilter && cam.status !== statusFilter) {
        return false;
      }
      if (hubFilter !== 'all' && cam.hubId !== hubFilter) return false;
      if (buildingFilter !== 'all' && cam.building !== buildingFilter) return false;
      if (q) {
        const hay = `${cam.cameraName} ${cam.cameraIp} ${cam.cameraLocation} ${cam.building} ${cam.room} ${cam.hubName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [campusScopedCameras, typeFilter, statusFilter, hubFilter, buildingFilter, searchTerm]);

  const kpiMetrics = useMemo(() => {
    const total = campusScopedCameras.length;
    const online = campusScopedCameras.filter((c) => c.effectiveStatus === 'online' && !c.isStale).length;
    const attention = campusScopedCameras.filter(
      (c) => c.isStale || c.effectiveStatus === 'degraded' || c.effectiveStatus === 'offline'
    ).length;
    const paused = campusScopedCameras.filter(
      (c) => c.status === 'maintenance' || c.status === 'disabled'
    ).length;
    return { total, online, attention, paused };
  }, [campusScopedCameras]);

  const attentionCameras = useMemo(
    () =>
      campusScopedCameras.filter(
        (c) =>
          c.isStale ||
          c.effectiveStatus === 'degraded' ||
          c.effectiveStatus === 'offline' ||
          c.status === 'maintenance'
      ),
    [campusScopedCameras]
  );

  // ==================== ADD / EDIT CAMERA HANDLERS ====================

  const selectedFormHub = useMemo(
    () => hubs.find((h) => h.id === formHubId) || null,
    [hubs, formHubId]
  );

  const allowedTypesForSelectedHub = useMemo(
    () => getAllowedCameraTypesForHubScope(selectedFormHub?.checkpointType),
    [selectedFormHub]
  );

  const openAddCameraModal = (preselectedHubId?: string) => {
    const defaultHub =
      (preselectedHubId && hubs.find((h) => h.id === preselectedHubId)) ||
      campusScopedHubs[0] ||
      hubs[0] ||
      null;
    const allowed = getAllowedCameraTypesForHubScope(defaultHub?.checkpointType);
    setEditingCamera(null);
    setFormHubId(defaultHub?.id || '');
    setFormCameraName('');
    setFormCameraType(allowed[0] || 'main_gate');
    setFormCameraIp('');
    setFormCameraLocation(defaultHub?.locationName || '');
    setFormBuilding('');
    setFormFloor('');
    setFormRoom('');
    setFormStatus('online');
    setFormError(null);
    setCameraModalOpen(true);
  };

  const openEditCameraModal = (cam: EnrichedCamera) => {
    setEditingCamera(cam);
    setFormHubId(cam.hubId);
    setFormCameraName(cam.cameraName);
    setFormCameraType(cam.cameraType);
    setFormCameraIp(cam.cameraIp);
    setFormCameraLocation(cam.cameraLocation);
    setFormBuilding(cam.building || '');
    setFormFloor(cam.floor || '');
    setFormRoom(cam.room || '');
    setFormStatus(cam.status);
    setFormError(null);
    setCameraModalOpen(true);
  };

  const handleHubChangeInForm = (nextHubId: string) => {
    setFormHubId(nextHubId);
    const nextHub = hubs.find((h) => h.id === nextHubId);
    const allowed = getAllowedCameraTypesForHubScope(nextHub?.checkpointType);
    if (!allowed.includes(formCameraType)) {
      setFormCameraType(allowed[0] || 'main_gate');
    }
  };

  const handleSaveCamera = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formHubId) {
      setFormError('Select an Attendance Hub to bind this camera.');
      return;
    }
    if (!formCameraName.trim()) {
      setFormError('Camera name is required.');
      return;
    }
    if (!allowedTypesForSelectedHub.includes(formCameraType)) {
      setFormError(
        `Camera type "${CAMERA_TYPE_LABELS[formCameraType]}" is incompatible with hub scope "${selectedFormHub?.checkpointType}".`
      );
      return;
    }
    if (!isValidIpOrHostClient(formCameraIp)) {
      setFormError('Enter a valid IPv4, IPv6, or LAN hostname (without http:// or path segments).');
      return;
    }
    if (!formCameraLocation.trim()) {
      setFormError('Camera physical location description is required.');
      return;
    }

    setSavingCamera(true);
    try {
      const payload = {
        hubId: formHubId,
        cameraName: formCameraName.trim(),
        cameraType: formCameraType,
        cameraIp: formCameraIp.trim(),
        cameraLocation: formCameraLocation.trim(),
        building: formBuilding.trim(),
        floor: formFloor.trim(),
        room: formRoom.trim(),
        status: formStatus,
      };
      const res = await apiFetch(
        editingCamera ? `/api/tenant/cameras/${editingCamera.id}` : '/api/tenant/cameras',
        {
          method: editingCamera ? 'PATCH' : 'POST',
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || 'Failed to save camera.');
        return;
      }
      setCameraModalOpen(false);
      onNotify(
        editingCamera
          ? `Updated camera "${payload.cameraName}".`
          : `Registered camera "${payload.cameraName}" on ${selectedFormHub?.hubName || 'hub'}.`
      );
      await loadFleetAndHubs();
      if (subTab === 'health') await loadHealthLogs();
    } catch (err: any) {
      setFormError(err?.message || 'Network error while saving camera.');
    } finally {
      setSavingCamera(false);
    }
  };

  const handleDeleteCamera = async (cam: EnrichedCamera) => {
    setDeletingCameraId(cam.id);
    try {
      const res = await apiFetch(`/api/tenant/cameras/${cam.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Failed to delete camera.');
        return;
      }
      setConfirmDeleteCamera(null);
      onNotify(`Removed camera "${cam.cameraName}".`);
      await loadFleetAndHubs();
    } finally {
      setDeletingCameraId(null);
    }
  };

  // ==================== CAMERA ASSIGNMENT HANDLERS ====================

  const resetAssignmentBuilder = (cam: EnrichedCamera, existing?: CameraAssignment) => {
    const camHub = hubs.find((h) => h.id === cam.hubId);
    const defaultCampusId =
      existing?.campusId || camHub?.campusId || campuses[0]?.id || '';
    const defaultFacultyId = existing?.facultyId || faculties[0]?.id || '';
    const matchingDept =
      departments.find((d) => !defaultFacultyId || d.facultyId === defaultFacultyId)?.id || '';
    const defaultDeptId = existing?.departmentId || matchingDept;
    const matchingCourse =
      courses.find((c) => !defaultDeptId || c.departmentId === defaultDeptId)?.id ||
      courses[0]?.id ||
      '';
    const defaultCourseId = existing?.courseId || matchingCourse;
    const matchingSubject =
      subjects.find((s) => !defaultCourseId || s.courseId === defaultCourseId)?.id || '';

    setEditingAssignment(existing || null);
    setAssignCampusId(defaultCampusId);
    setAssignFacultyId(defaultFacultyId);
    setAssignDepartmentId(defaultDeptId);
    setAssignCourseId(cam.cameraType === 'classroom' ? defaultCourseId : existing?.courseId || '');
    setAssignSubjectId(existing?.subjectId || (cam.cameraType === 'classroom' ? matchingSubject : ''));
    setAssignTimetableId(existing?.timetableEntryId || '');
    setAssignLabel(existing?.checkpointLabel || cam.cameraLocation);
    setAssignDays(
      existing?.scheduleDays && existing.scheduleDays.length > 0
        ? existing.scheduleDays
        : ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']
    );
    setAssignStartTime(existing?.startTime || '08:30');
    setAssignEndTime(existing?.endTime || '16:30');
    setAssignActive(existing ? existing.isActive : true);
    setAssignError(null);
  };

  const openAssignmentModal = (cam: EnrichedCamera) => {
    setAssigningCamera(cam);
    resetAssignmentBuilder(cam);
  };

  const handleToggleDay = (day: string) => {
    setAssignDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const handleTimetableSelection = (entryId: string) => {
    setAssignTimetableId(entryId);
    const entry = timetable.find((t) => t.id === entryId);
    if (entry) {
      setAssignCourseId(entry.courseId);
      setAssignSubjectId(entry.subjectId);
      if (entry.day && !assignDays.includes(entry.day)) {
        setAssignDays([entry.day]);
      }
      if (entry.startTime) setAssignStartTime(entry.startTime);
      if (entry.endTime) setAssignEndTime(entry.endTime);
    }
  };

  const filteredAssignDepartments = useMemo(() => {
    if (!assignFacultyId) return departments;
    return departments.filter((d) => d.facultyId === assignFacultyId);
  }, [departments, assignFacultyId]);

  const filteredAssignCourses = useMemo(() => {
    if (assignDepartmentId) {
      const matches = courses.filter((c) => c.departmentId === assignDepartmentId);
      if (matches.length > 0) return matches;
    }
    if (assignFacultyId) {
      const matches = courses.filter((c) => c.facultyId === assignFacultyId);
      if (matches.length > 0) return matches;
    }
    return courses;
  }, [courses, assignDepartmentId, assignFacultyId]);

  const filteredAssignSubjects = useMemo(() => {
    if (!assignCourseId) return subjects;
    return subjects.filter((s) => s.courseId === assignCourseId);
  }, [subjects, assignCourseId]);

  const filteredAssignTimetable = useMemo(() => {
    return timetable.filter(
      (t) =>
        (!assignCourseId || t.courseId === assignCourseId) &&
        (!assignSubjectId || t.subjectId === assignSubjectId)
    );
  }, [timetable, assignCourseId, assignSubjectId]);

  const handleSaveAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assigningCamera) return;
    setAssignError(null);

    if (
      assigningCamera.cameraType === 'classroom' &&
      !assignCourseId &&
      !assignSubjectId &&
      !assignTimetableId
    ) {
      setAssignError('Classroom camera rules require a Course, Subject, or Timetable Slot.');
      return;
    }
    if (assigningCamera.cameraType === 'faculty' && !assignFacultyId && !assignDepartmentId) {
      setAssignError('Faculty camera rules require a Faculty or Department.');
      return;
    }
    if (!assignLabel.trim()) {
      setAssignError('Checkpoint label is required.');
      return;
    }

    setSavingAssignment(true);
    try {
      const payload = {
        cameraId: assigningCamera.id,
        campusId: assignCampusId || undefined,
        facultyId:
          assigningCamera.cameraType === 'classroom' || assigningCamera.cameraType === 'faculty'
            ? assignFacultyId || undefined
            : undefined,
        departmentId:
          assigningCamera.cameraType === 'classroom' || assigningCamera.cameraType === 'faculty'
            ? assignDepartmentId || undefined
            : undefined,
        courseId: assigningCamera.cameraType === 'classroom' ? assignCourseId || undefined : undefined,
        subjectId: assigningCamera.cameraType === 'classroom' ? assignSubjectId || undefined : undefined,
        timetableEntryId:
          assigningCamera.cameraType === 'classroom' ? assignTimetableId || undefined : undefined,
        checkpointLabel: assignLabel.trim(),
        scheduleDays: assignDays,
        startTime: assignStartTime || undefined,
        endTime: assignEndTime || undefined,
        isActive: assignActive,
      };

      const res = await apiFetch(
        editingAssignment
          ? `/api/tenant/camera-assignments/${editingAssignment.id}`
          : '/api/tenant/camera-assignments',
        {
          method: editingAssignment ? 'PATCH' : 'POST',
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setAssignError(data.error || 'Failed to save assignment.');
        return;
      }

      onNotify(
        editingAssignment
          ? `Updated assignment "${payload.checkpointLabel}".`
          : `Bound "${assigningCamera.cameraName}" to "${payload.checkpointLabel}".`
      );
      await loadFleetAndHubs();
      resetAssignmentBuilder(assigningCamera);
    } catch (err: any) {
      setAssignError(err?.message || 'Network error saving assignment.');
    } finally {
      setSavingAssignment(false);
    }
  };

  const handleToggleAssignmentActive = async (rule: CameraAssignment) => {
    const res = await apiFetch(`/api/tenant/camera-assignments/${rule.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !rule.isActive }),
    });
    if (res.ok) {
      onNotify(`${rule.isActive ? 'Paused' : 'Activated'} rule "${rule.checkpointLabel}".`);
      await loadFleetAndHubs();
    }
  };

  const handleDeleteAssignment = async (ruleId: string) => {
    const res = await apiFetch(`/api/tenant/camera-assignments/${ruleId}`, { method: 'DELETE' });
    if (res.ok) {
      onNotify('Camera assignment removed.');
      await loadFleetAndHubs();
      if (editingAssignment?.id === ruleId && assigningCamera) {
        resetAssignmentBuilder(assigningCamera);
      }
    }
  };

  // ==================== HEALTH TRIAGE HANDLERS ====================

  const handleQuickStatusChange = async (cam: EnrichedCamera, nextStatus: CameraStatus) => {
    setUpdatingStatusCameraId(cam.id);
    try {
      const res = await apiFetch(`/api/tenant/cameras/${cam.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Failed to update camera status.');
        return;
      }
      onNotify(`Camera "${cam.cameraName}" marked ${CAMERA_STATUS_LABELS[nextStatus]}.`);
      await Promise.all([loadFleetAndHubs(), loadHealthLogs()]);
    } finally {
      setUpdatingStatusCameraId(null);
    }
  };

  const openHealthForCamera = (camId: string) => {
    setHealthCameraFilter(camId);
    setSubTab('health');
  };

  // ==================== ATTENDANCE HUB REGISTRATION ====================

  const handleRegisterHub = async (e: React.FormEvent) => {
    e.preventDefault();
    setHubFormError(null);
    if (!newHubName.trim() || !newHubSerial.trim() || !newHubLocation.trim()) {
      setHubFormError('Hub name, device serial, and location are required.');
      return;
    }

    setSavingHub(true);
    try {
      const res = await apiFetch('/api/tenant/attendance-hubs', {
        method: 'POST',
        body: JSON.stringify({
          campusId: newHubCampusId || campuses[0]?.id || 'main',
          hubName: newHubName.trim(),
          deviceSerial: newHubSerial.trim(),
          locationName: newHubLocation.trim(),
          checkpointType: newHubScope,
          firmwareVersion: newHubFirmware.trim() || '2.4.1',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setHubFormError(data.error || 'Failed to register Attendance Hub.');
        return;
      }
      setShowHubForm(false);
      setNewHubName('');
      setNewHubSerial('');
      setNewHubLocation('');
      onNotify(`Registered Attendance Hub "${data.hub.hubName}".`);
      await loadFleetAndHubs();
      setSelectedHubForDocs(data.hub.id);
    } catch (err: any) {
      setHubFormError(err?.message || 'Failed to register Attendance Hub.');
    } finally {
      setSavingHub(false);
    }
  };

  const activeDocHub = useMemo(
    () => hubs.find((h) => h.id === selectedHubForDocs) || hubs[0] || null,
    [hubs, selectedHubForDocs]
  );

  const integrationPayloadSnippet = useMemo(() => {
    const hub = activeDocHub;
    const sampleCam = hub?.cameras?.[0] || cameras[0];
    if (!hub) {
      return '// Register an Attendance Hub first to preview live terminal payloads.';
    }
    if (activePayloadTab === 'register') {
      return JSON.stringify(
        {
          deviceSerial: hub.deviceSerial,
          hubName: hub.hubName,
          locationName: hub.locationName,
          checkpointType: hub.checkpointType,
          firmwareVersion: hub.firmwareVersion || '2.4.1',
          cameras: [
            {
              cameraName: sampleCam?.cameraName || 'Main Gate Entry Cam 01',
              cameraType: sampleCam?.cameraType || 'main_gate',
              cameraIp: sampleCam?.cameraIp || '10.20.1.11',
              cameraLocation: sampleCam?.cameraLocation || hub.locationName,
              building: sampleCam?.building || 'Gatehouse',
              floor: sampleCam?.floor || 'Ground',
              room: sampleCam?.room || 'Lane A',
            },
          ],
        },
        null,
        2
      );
    }
    if (activePayloadTab === 'sync') {
      return JSON.stringify(
        {
          deviceSerial: hub.deviceSerial,
        },
        null,
        2
      );
    }
    if (activePayloadTab === 'heartbeat') {
      return JSON.stringify(
        {
          hubId: hub.id,
          deviceSerial: hub.deviceSerial,
          cameras: (hub.cameras.length > 0 ? hub.cameras.slice(0, 2) : [sampleCam]).map((c) => ({
            cameraId: c?.id || 'cam-id',
            cameraIp: c?.cameraIp || '10.20.1.11',
            status: 'online',
            latencyMs: 19,
            fps: 30,
            packetLossPct: 0.0,
            streamResolution: '1920x1080',
          })),
        },
        null,
        2
      );
    }
    return JSON.stringify(
      {
        hubId: hub.id,
        deviceSerial: hub.deviceSerial,
        scans: [
          {
            type:
              sampleCam?.cameraType === 'exit_gate'
                ? 'gate_exit'
                : sampleCam?.cameraType === 'classroom'
                ? 'class'
                : sampleCam?.cameraType === 'faculty'
                ? 'checkpoint'
                : 'gate',
            cameraId: sampleCam?.id || 'cam-id',
            rollNo: 'VER-2026-001',
            verificationConfidence: 97.2,
            verificationMethod: 'facial_recognition',
            timestamp: new Date().toISOString(),
          },
        ],
      },
      null,
      2
    );
  }, [activeDocHub, activePayloadTab, cameras]);

  const handleCopyPayload = () => {
    void navigator.clipboard.writeText(integrationPayloadSnippet);
    setCopiedPayload(true);
    setTimeout(() => setCopiedPayload(false), 1800);
  };

  const camerasById = useMemo(() => {
    const map = new Map<string, EnrichedCamera>();
    cameras.forEach((c) => map.set(c.id, c));
    return map;
  }, [cameras]);

  const campusNameFor = (campusId?: string) =>
    campuses.find((c) => c.id === campusId)?.name || campusId || 'Main Campus';

  const describeAssignment = (a: CameraAssignment): string => {
    if (a.assignmentScope === 'classroom') {
      const course = courses.find((c) => c.id === a.courseId);
      const subj = subjects.find((s) => s.id === a.subjectId);
      return [course?.code || a.courseId, subj?.title, a.checkpointLabel].filter(Boolean).join(' · ');
    }
    if (a.assignmentScope === 'faculty') {
      const fac = faculties.find((f) => f.id === a.facultyId);
      const dept = departments.find((d) => d.id === a.departmentId);
      return [fac?.code, dept?.code, a.checkpointLabel].filter(Boolean).join(' · ');
    }
    return [campusNameFor(a.campusId), a.checkpointLabel].filter(Boolean).join(' · ');
  };

  return (
    <div className="space-y-6">
      {/* Workspace Header Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0B2239] tracking-tight">
            Camera Network &amp; Attendance Hubs
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {institution?.name || 'Institution'} · {hubs.length} Attendance Hub(s) · {cameras.length}{' '}
            registered cameras
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Segmented View Switcher */}
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => setSubTab('fleet')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                subTab === 'fleet'
                  ? 'bg-white text-[#0B2239] shadow-sm'
                  : 'text-slate-600 hover:text-[#0B2239]'
              }`}
            >
              Camera Fleet
            </button>
            <button
              type="button"
              onClick={() => setSubTab('health')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                subTab === 'health'
                  ? 'bg-white text-[#0B2239] shadow-sm'
                  : 'text-slate-600 hover:text-[#0B2239]'
              }`}
            >
              Health Monitor
            </button>
            <button
              type="button"
              onClick={() => setSubTab('hubs')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                subTab === 'hubs'
                  ? 'bg-white text-[#0B2239] shadow-sm'
                  : 'text-slate-600 hover:text-[#0B2239]'
              }`}
            >
              Attendance Hubs
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              void loadFleetAndHubs();
              if (subTab === 'health') void loadHealthLogs();
            }}
            className="px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading || loadingLogs ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          <button
            type="button"
            onClick={() => openAddCameraModal()}
            className="px-4 py-2 bg-[#0D9488] hover:bg-teal-700 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" /> Register Camera
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between gap-3 text-xs text-red-700">
          <div className="flex items-center gap-2 font-medium">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadFleetAndHubs()}
            className="px-3 py-1.5 bg-white border border-red-200 rounded-lg font-semibold hover:bg-red-100 whitespace-nowrap"
          >
            Retry
          </button>
        </div>
      )}

      {/* ==================== SCREEN 1: CAMERA FLEET DASHBOARD ==================== */}
      {subTab === 'fleet' && (
        <div className="space-y-5">
          {/* 4-Column KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Registered Cameras</p>
              <p className="font-mono text-2xl font-bold text-[#0B2239] mt-1.5 tabular-nums">
                {kpiMetrics.total}
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Across {campusScopedHubs.length} Attendance Hub(s)
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Active Online Streams</p>
              <p className="font-mono text-2xl font-bold text-emerald-700 mt-1.5 tabular-nums">
                {kpiMetrics.online}
              </p>
              <p className="text-xs text-slate-400 mt-1">Heartbeat verified (&lt; 3m)</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Degraded / Stale</p>
              <p className="font-mono text-2xl font-bold text-amber-700 mt-1.5 tabular-nums">
                {kpiMetrics.attention}
              </p>
              <p className="text-xs text-slate-400 mt-1">Requires latency or link check</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Maintenance / Disabled</p>
              <p className="font-mono text-2xl font-bold text-slate-700 mt-1.5 tabular-nums">
                {kpiMetrics.paused}
              </p>
              <p className="text-xs text-slate-400 mt-1">Scan ingestion paused by admin</p>
            </div>
          </div>

          {/* Filter Toolbar + Inventory Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
              {/* Segmented Type Filter */}
              <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
                {(
                  [
                    ['all', 'All Types'],
                    ['main_gate', 'Main Gate'],
                    ['exit_gate', 'Exit Gate'],
                    ['classroom', 'Classroom'],
                    ['faculty', 'Faculty'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setTypeFilter(val)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      typeFilter === val
                        ? 'bg-white text-[#0B2239] shadow-sm'
                        : 'text-slate-600 hover:text-[#0B2239]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Search & Secondary Filters */}
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 min-w-[190px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search camera, IP, room..."
                    className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-[#0D9488]"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as any)}
                  aria-label="Filter by status"
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700"
                >
                  <option value="all">All Statuses</option>
                  <option value="online">Online</option>
                  <option value="degraded">Degraded</option>
                  <option value="offline">Offline</option>
                  <option value="maintenance">Maintenance</option>
                  <option value="disabled">Disabled</option>
                </select>
                <select
                  value={hubFilter}
                  onChange={(e) => setHubFilter(e.target.value)}
                  aria-label="Filter by hub"
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 max-w-[200px]"
                >
                  <option value="all">All Attendance Hubs</option>
                  {campusScopedHubs.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.hubName}
                    </option>
                  ))}
                </select>
                {uniqueBuildings.length > 0 && (
                  <select
                    value={buildingFilter}
                    onChange={(e) => setBuildingFilter(e.target.value)}
                    aria-label="Filter by building"
                    className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700"
                  >
                    <option value="all">All Buildings</option>
                    {uniqueBuildings.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            {loading ? (
              <div className="p-6 space-y-3">
                {[1, 2, 3, 4].map((row) => (
                  <div
                    key={row}
                    className="h-11 bg-slate-100 rounded-lg animate-pulse"
                  />
                ))}
              </div>
            ) : filteredCameras.length === 0 ? (
              <div className="p-12 text-center">
                <Camera className="w-8 h-8 text-slate-300 mx-auto mb-3" />
                <p className="text-sm font-semibold text-slate-700">
                  {campusScopedCameras.length === 0
                    ? 'No cameras registered for this campus yet'
                    : 'No cameras match the active filters'}
                </p>
                <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                  {campusScopedCameras.length === 0
                    ? 'Bind Main Gate, Exit Gate, Classroom, or Faculty cameras to an Attendance Hub to enable automated biometric routing.'
                    : 'Adjust your type, hub, building, or status filters to inspect other camera nodes.'}
                </p>
                {campusScopedCameras.length === 0 && (
                  <button
                    type="button"
                    onClick={() => openAddCameraModal()}
                    className="mt-4 px-4 py-2 bg-[#0B2239] hover:bg-[#13406C] text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" /> Register First Camera
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                      <th className="py-3 px-4">Camera</th>
                      <th className="py-3 px-4">Type</th>
                      <th className="py-3 px-4">Attendance Hub</th>
                      <th className="py-3 px-4">IP / Host</th>
                      <th className="py-3 px-4">Placement</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Last Seen</th>
                      <th className="py-3 px-4">Assignments</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredCameras.map((cam) => {
                      const activeCount = cam.assignments.filter((a) => a.isActive).length;
                      const firstRule = cam.assignments[0];
                      return (
                        <tr key={cam.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-4">
                            <p className="font-semibold text-[#0B2239]">{cam.cameraName}</p>
                            <p className="text-slate-500 truncate max-w-[230px]">
                              {cam.cameraLocation}
                            </p>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap font-medium text-slate-700">
                            {CAMERA_TYPE_LABELS[cam.cameraType]}
                          </td>
                          <td className="py-3 px-4">
                            <span className="text-slate-700 font-medium">{cam.hubName}</span>
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-700 tabular-nums whitespace-nowrap">
                            {cam.cameraIp}
                          </td>
                          <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                            {[cam.building, cam.floor, cam.room].filter(Boolean).join(' · ') || '—'}
                          </td>
                          <td className="py-3 px-4">
                            <StatusIndicator status={cam.effectiveStatus} isStale={cam.isStale} />
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                            {formatRelativeTime(cam.lastSeenAt)}
                          </td>
                          <td className="py-3 px-4">
                            {cam.assignments.length === 0 ? (
                              <span className="text-slate-400">Unassigned</span>
                            ) : (
                              <div>
                                <p className="font-medium text-slate-700">
                                  {activeCount} active rule{activeCount === 1 ? '' : 's'}
                                </p>
                                {firstRule && (
                                  <p className="text-slate-400 truncate max-w-[180px]">
                                    {describeAssignment(firstRule)}
                                  </p>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openAssignmentModal(cam)}
                                className="px-2.5 py-1.5 border border-slate-200 hover:border-[#0D9488] hover:text-[#0D9488] rounded-md text-xs font-semibold text-slate-700"
                              >
                                Assign
                              </button>
                              <button
                                type="button"
                                onClick={() => openHealthForCamera(cam.id)}
                                className="px-2.5 py-1.5 border border-slate-200 hover:bg-slate-100 rounded-md text-xs font-semibold text-slate-700"
                              >
                                Health
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditCameraModal(cam)}
                                aria-label={`Edit ${cam.cameraName}`}
                                className="p-1.5 border border-slate-200 hover:bg-slate-100 rounded-md text-slate-600"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteCamera(cam)}
                                aria-label={`Delete ${cam.cameraName}`}
                                className="p-1.5 border border-slate-200 hover:border-red-300 hover:text-red-600 rounded-md text-slate-500"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== SCREEN 4: CAMERA HEALTH MONITORING ==================== */}
      {subTab === 'health' && (
        <div className="space-y-5">
          {/* Attention Queue Strip */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
              <div>
                <h3 className="font-display text-base font-bold text-[#0B2239]">
                  Stream Diagnostics &amp; Maintenance Triage
                </h3>
                <p className="text-xs text-slate-500">
                  Cameras reporting packet loss, stale heartbeats (&gt; 3m), or active maintenance windows
                </p>
              </div>
              <span className="font-mono text-xs font-semibold text-slate-600 tabular-nums">
                {attentionCameras.length} flagged node(s)
              </span>
            </div>

            {attentionCameras.length === 0 ? (
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-medium text-emerald-800 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                All registered cameras are reporting nominal RTSP streams with zero stale alerts.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {attentionCameras.map((cam) => (
                  <div
                    key={cam.id}
                    className="p-3.5 flex flex-col md:flex-row md:items-center md:justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-[#0B2239]">{cam.cameraName}</span>
                        <span className="text-slate-300">·</span>
                        <span className="font-mono text-xs text-slate-600">{cam.cameraIp}</span>
                        <span className="text-slate-300">·</span>
                        <StatusIndicator status={cam.effectiveStatus} isStale={cam.isStale} />
                      </div>
                      <p className="text-xs text-slate-500">
                        {cam.hubName} · {cam.cameraLocation} · Last ping{' '}
                        <span className="font-mono tabular-nums">{formatRelativeTime(cam.lastSeenAt)}</span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {cam.status !== 'online' && (
                        <button
                          type="button"
                          disabled={updatingStatusCameraId === cam.id}
                          onClick={() => void handleQuickStatusChange(cam, 'online')}
                          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-xs font-semibold disabled:opacity-50"
                        >
                          Restore Online
                        </button>
                      )}
                      {cam.status !== 'maintenance' && (
                        <button
                          type="button"
                          disabled={updatingStatusCameraId === cam.id}
                          onClick={() => void handleQuickStatusChange(cam, 'maintenance')}
                          className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 rounded-md text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                        >
                          <Wrench className="w-3 h-3" /> Set Maintenance
                        </button>
                      )}
                      {cam.status !== 'disabled' && (
                        <button
                          type="button"
                          disabled={updatingStatusCameraId === cam.id}
                          onClick={() => void handleQuickStatusChange(cam, 'disabled')}
                          className="px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-md text-xs font-semibold disabled:opacity-50"
                        >
                          Disable
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Health Telemetry Log Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-[#0B2239]">
                  Telemetry &amp; Audit Event Log
                </h3>
                <p className="text-xs text-slate-500">
                  Live stream metrics from edge Attendance Hubs and University Admin overrides
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  value={healthCameraFilter}
                  onChange={(e) => setHealthCameraFilter(e.target.value)}
                  aria-label="Filter telemetry by camera"
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700"
                >
                  <option value="all">All Cameras</option>
                  {cameras.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.cameraName}
                    </option>
                  ))}
                </select>
                <select
                  value={healthSourceFilter}
                  onChange={(e) => setHealthSourceFilter(e.target.value as any)}
                  aria-label="Filter telemetry by source"
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700"
                >
                  <option value="all">All Event Sources</option>
                  <option value="hub_heartbeat">Hub Heartbeat</option>
                  <option value="scan_activity">Scan Activity</option>
                  <option value="admin_action">Admin Action</option>
                  <option value="watchdog_timeout">Watchdog Timeout</option>
                </select>
                <select
                  value={healthStatusFilter}
                  onChange={(e) => setHealthStatusFilter(e.target.value as any)}
                  aria-label="Filter telemetry by status"
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700"
                >
                  <option value="all">All Statuses</option>
                  <option value="online">Online</option>
                  <option value="degraded">Degraded</option>
                  <option value="offline">Offline</option>
                  <option value="maintenance">Maintenance</option>
                  <option value="disabled">Disabled</option>
                  <option value="error">Error</option>
                </select>
              </div>
            </div>

            {loadingLogs ? (
              <div className="p-6 space-y-3">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-10 bg-slate-100 rounded-lg animate-pulse" />
                ))}
              </div>
            ) : healthLogs.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                <Activity className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                No telemetry records match the selected camera or event filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                      <th className="py-3 px-4">Recorded At</th>
                      <th className="py-3 px-4">Camera</th>
                      <th className="py-3 px-4">Source</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Latency</th>
                      <th className="py-3 px-4 text-right">FPS</th>
                      <th className="py-3 px-4 text-right">Loss</th>
                      <th className="py-3 px-4">Stream / Code</th>
                      <th className="py-3 px-4">Diagnostic Message</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {healthLogs.map((log) => {
                      const cam = camerasById.get(log.cameraId);
                      return (
                        <tr key={log.id} className="hover:bg-slate-50/80">
                          <td className="py-2.5 px-4 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                            {formatExactTimestamp(log.recordedAt)}
                          </td>
                          <td className="py-2.5 px-4">
                            <span className="font-semibold text-[#0B2239]">
                              {cam?.cameraName || log.cameraId}
                            </span>
                            {cam?.cameraIp && (
                              <span className="text-slate-400 font-mono ml-1.5">{cam.cameraIp}</span>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-slate-600 whitespace-nowrap">
                            {HEALTH_SOURCE_LABELS[log.source] || log.source}
                          </td>
                          <td className="py-2.5 px-4">
                            <StatusIndicator status={log.status} />
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                            {log.latencyMs != null ? `${log.latencyMs} ms` : '—'}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                            {log.fps != null ? log.fps.toFixed(1) : '—'}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                            {log.packetLossPct != null ? `${log.packetLossPct.toFixed(1)}%` : '—'}
                          </td>
                          <td className="py-2.5 px-4 font-mono text-slate-600 whitespace-nowrap">
                            {log.errorCode ? (
                              <span className="text-red-700 font-semibold">{log.errorCode}</span>
                            ) : (
                              log.streamResolution || '—'
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-slate-600 max-w-[300px] truncate">
                            {log.message || '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== SCREEN 5: ATTENDANCE HUB INTEGRATION ==================== */}
      {subTab === 'hubs' && (
        <div className="space-y-5">
          {/* Hub Fleet Overview & Quick Registration */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-[#0B2239]">
                  Connected Attendance Hub Terminals
                </h3>
                <p className="text-xs text-slate-500">
                  Edge kiosk and gate bridges synchronizing biometric rosters and camera streams for{' '}
                  {institution?.shortCode || 'your campus'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowHubForm((prev) => !prev)}
                className="px-3.5 py-2 bg-[#0B2239] hover:bg-[#13406C] text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap self-start"
              >
                <Plus className="w-3.5 h-3.5" />
                {showHubForm ? 'Close Hub Form' : 'Register Attendance Hub'}
              </button>
            </div>

            {showHubForm && (
              <form
                onSubmit={handleRegisterHub}
                className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3"
              >
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Hub Name
                    </label>
                    <input
                      type="text"
                      value={newHubName}
                      onChange={(e) => setNewHubName(e.target.value)}
                      placeholder="e.g., Main Gate Security Hub"
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Device Serial
                    </label>
                    <input
                      type="text"
                      value={newHubSerial}
                      onChange={(e) => setNewHubSerial(e.target.value)}
                      placeholder="e.g., VER-HUB-D04"
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Campus
                    </label>
                    <select
                      value={newHubCampusId || campuses[0]?.id || ''}
                      onChange={(e) => setNewHubCampusId(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs"
                    >
                      {campuses.length === 0 ? (
                        <option value="main">Main Campus</option>
                      ) : (
                        campuses.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Physical Location
                    </label>
                    <input
                      type="text"
                      value={newHubLocation}
                      onChange={(e) => setNewHubLocation(e.target.value)}
                      placeholder="e.g., Gatehouse North Turnstile"
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Checkpoint Scope
                    </label>
                    <select
                      value={newHubScope}
                      onChange={(e) => setNewHubScope(e.target.value as AttendanceHubTokenScope)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs"
                    >
                      <option value="all_checkpoints">All Checkpoints</option>
                      <option value="gate_entry">Gate Entry Only</option>
                      <option value="gate_exit">Gate Exit Only</option>
                      <option value="classroom_kiosk">Classroom &amp; Faculty</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Firmware Version
                    </label>
                    <input
                      type="text"
                      value={newHubFirmware}
                      onChange={(e) => setNewHubFirmware(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-mono"
                    />
                  </div>
                </div>
                {hubFormError && (
                  <p className="text-xs font-medium text-red-600">{hubFormError}</p>
                )}
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowHubForm(false)}
                    className="px-3 py-1.5 border border-slate-200 bg-white rounded-lg text-xs font-semibold text-slate-600"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingHub}
                    className="px-4 py-1.5 bg-[#0D9488] hover:bg-teal-700 text-white rounded-lg text-xs font-semibold disabled:opacity-50"
                  >
                    {savingHub ? 'Registering...' : 'Save Hub Terminal'}
                  </button>
                </div>
              </form>
            )}

            {campusScopedHubs.length === 0 ? (
              <div className="p-8 text-center border border-dashed border-slate-200 rounded-xl">
                <Server className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-700">No Attendance Hubs Registered</p>
                <p className="text-xs text-slate-500 mt-1">
                  Register a campus hub above or provision an edge terminal via Platform Governance.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl">
                {campusScopedHubs.map((hub) => {
                  const expanded = Boolean(expandedHubIds[hub.id]);
                  return (
                    <div key={hub.id} className="p-4">
                      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedHubIds((prev) => ({ ...prev, [hub.id]: !prev[hub.id] }))
                            }
                            aria-label={`Toggle cameras for ${hub.hubName}`}
                            className="p-1.5 mt-0.5 border border-slate-200 rounded-md hover:bg-slate-50 text-slate-600"
                          >
                            {expanded ? (
                              <ChevronDown className="w-4 h-4" />
                            ) : (
                              <ChevronRight className="w-4 h-4" />
                            )}
                          </button>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold text-[#0B2239]">{hub.hubName}</span>
                              <span className="text-slate-300">·</span>
                              <span className="font-mono text-xs text-slate-600">{hub.deviceSerial}</span>
                              <span className="text-slate-300">·</span>
                              <StatusIndicator
                                status={hub.status === 'revoked' ? 'disabled' : hub.status}
                              />
                            </div>
                            <p className="text-xs text-slate-500 mt-1">
                              {campusNameFor(hub.campusId)} · {hub.locationName} ·{' '}
                              {HUB_SCOPE_LABELS[hub.checkpointType]} · FW{' '}
                              <span className="font-mono">{hub.firmwareVersion || '1.0.0'}</span>
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-4 text-xs">
                          <div className="text-right">
                            <p className="text-slate-400">Cameras</p>
                            <p className="font-mono font-bold text-[#0B2239] tabular-nums">
                              {hub.onlineCameraCount}/{hub.connectedCameraCount} online
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-slate-400">Scans Processed</p>
                            <p className="font-mono font-bold text-[#0B2239] tabular-nums">
                              {hub.totalScansProcessed.toLocaleString()}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-slate-400">Last Sync</p>
                            <p className="font-mono text-slate-600 tabular-nums">
                              {formatRelativeTime(hub.lastSyncAt)}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => openAddCameraModal(hub.id)}
                            className="px-3 py-1.5 border border-slate-200 hover:border-[#0D9488] hover:text-[#0D9488] rounded-md font-semibold text-slate-700 inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            <Plus className="w-3.5 h-3.5" /> Add Camera
                          </button>
                        </div>
                      </div>

                      {expanded && (
                        <div className="mt-4 pl-9">
                          {hub.cameras.length === 0 ? (
                            <p className="text-xs text-slate-400 py-2">
                              No cameras bound to this hub yet.
                            </p>
                          ) : (
                            <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 bg-slate-50/50">
                              {hub.cameras.map((c) => (
                                <div
                                  key={c.id}
                                  className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                                >
                                  <div>
                                    <span className="font-semibold text-[#0B2239]">
                                      {c.cameraName}
                                    </span>
                                    <span className="text-slate-400 mx-1.5">·</span>
                                    <span className="text-slate-600">
                                      {CAMERA_TYPE_LABELS[c.cameraType]}
                                    </span>
                                    <span className="text-slate-400 mx-1.5">·</span>
                                    <span className="font-mono text-slate-600">{c.cameraIp}</span>
                                  </div>
                                  <div className="flex items-center gap-3">
                                    <StatusIndicator status={c.effectiveStatus} isStale={c.isStale} />
                                    <button
                                      type="button"
                                      onClick={() => openHealthForCamera(c.id)}
                                      className="text-xs font-semibold text-[#0D9488] hover:underline"
                                    >
                                      Inspect Logs
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Edge API Integration Inspector */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-[#0B2239] flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-[#0D9488]" /> Edge Terminal Integration Reference
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Configure physical edge hubs with a Platform-issued Bearer token to stream heartbeats and scans into these routes.
                </p>
              </div>
              {hubs.length > 0 && (
                <select
                  value={activeDocHub?.id || ''}
                  onChange={(e) => setSelectedHubForDocs(e.target.value)}
                  aria-label="Select hub for payload preview"
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700"
                >
                  {hubs.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.hubName} ({h.deviceSerial})
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
                {(
                  [
                    ['heartbeat', 'POST /api/attendance-hub/cameras/heartbeat'],
                    ['scan', 'POST /api/attendance-hub/scan'],
                    ['register', 'POST /api/attendance-hub/register'],
                    ['sync', 'POST /api/attendance-hub/sync'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActivePayloadTab(key)}
                    className={`px-3 py-1.5 rounded-md font-mono text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      activePayloadTab === key
                        ? 'bg-white text-[#0B2239] shadow-sm'
                        : 'text-slate-600 hover:text-[#0B2239]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleCopyPayload}
                className="px-3 py-1.5 border border-slate-200 hover:bg-slate-50 rounded-lg text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5"
              >
                {copiedPayload ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" /> Copied JSON
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" /> Copy Payload
                  </>
                )}
              </button>
            </div>

            <pre className="p-4 bg-[#0B2239] text-slate-100 rounded-xl font-mono text-xs overflow-x-auto leading-relaxed">
              {integrationPayloadSnippet}
            </pre>
          </div>
        </div>
      )}

      {/* ==================== SCREEN 2: ADD / EDIT CAMERA MODAL ==================== */}
      {cameraModalOpen && (
        <div className="fixed inset-0 z-[260] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-xl rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-[#0B2239]">
                  {editingCamera ? 'Edit Camera Configuration' : 'Register New Camera'}
                </h3>
                <p className="text-xs text-slate-500">
                  Bind an edge RTSP or biometric camera to a tenant Attendance Hub
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCameraModalOpen(false)}
                aria-label="Close camera modal"
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCamera} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              {hubs.length === 0 ? (
                <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800 space-y-2">
                  <p className="font-semibold">No Attendance Hubs found for this institution.</p>
                  <p>Register an Attendance Hub first so this camera can stream health and scans.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setCameraModalOpen(false);
                      setSubTab('hubs');
                      setShowHubForm(true);
                    }}
                    className="px-3 py-1.5 bg-[#0B2239] text-white rounded-md font-semibold"
                  >
                    Go to Attendance Hubs
                  </button>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="md:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Attendance Hub
                      </label>
                      <select
                        value={formHubId}
                        onChange={(e) => handleHubChangeInForm(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-800"
                      >
                        {hubs.map((h) => (
                          <option key={h.id} value={h.id}>
                            {h.hubName} ({HUB_SCOPE_LABELS[h.checkpointType]})
                          </option>
                        ))}
                      </select>
                      {selectedFormHub && (
                        <p className="text-[11px] text-slate-500 mt-1">
                          Scope: {HUB_SCOPE_LABELS[selectedFormHub.checkpointType]} · Allowed camera
                          types:{' '}
                          {allowedTypesForSelectedHub.map((t) => CAMERA_TYPE_LABELS[t]).join(', ')}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Camera Name
                      </label>
                      <input
                        type="text"
                        value={formCameraName}
                        onChange={(e) => setFormCameraName(e.target.value)}
                        placeholder="e.g., Main Gate Lane 2 Cam"
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Camera Type
                      </label>
                      <select
                        value={formCameraType}
                        onChange={(e) => setFormCameraType(e.target.value as CameraType)}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs"
                      >
                        {(['main_gate', 'exit_gate', 'classroom', 'faculty'] as CameraType[]).map(
                          (type) => (
                            <option
                              key={type}
                              value={type}
                              disabled={!allowedTypesForSelectedHub.includes(type)}
                            >
                              {CAMERA_TYPE_LABELS[type]}
                              {!allowedTypesForSelectedHub.includes(type)
                                ? ' (Blocked by Hub Scope)'
                                : ''}
                            </option>
                          )
                        )}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Camera IP / LAN Hostname
                      </label>
                      <input
                        type="text"
                        value={formCameraIp}
                        onChange={(e) => setFormCameraIp(e.target.value)}
                        placeholder="e.g., 10.20.1.15"
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Operational Status
                      </label>
                      <select
                        value={formStatus}
                        onChange={(e) => setFormStatus(e.target.value as CameraStatus)}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs"
                      >
                        <option value="online">Online</option>
                        <option value="maintenance">Maintenance</option>
                        <option value="disabled">Disabled</option>
                        <option value="degraded">Degraded</option>
                        <option value="offline">Offline</option>
                      </select>
                    </div>

                    <div className="md:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Checkpoint / Location Label
                      </label>
                      <input
                        type="text"
                        value={formCameraLocation}
                        onChange={(e) => setFormCameraLocation(e.target.value)}
                        placeholder="e.g., FCAI Academic Block · Room CS-101"
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Building
                      </label>
                      <input
                        type="text"
                        value={formBuilding}
                        onChange={(e) => setFormBuilding(e.target.value)}
                        placeholder="e.g., Block-CS"
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Floor
                        </label>
                        <input
                          type="text"
                          value={formFloor}
                          onChange={(e) => setFormFloor(e.target.value)}
                          placeholder="e.g., 1st"
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Room / Lane
                        </label>
                        <input
                          type="text"
                          value={formRoom}
                          onChange={(e) => setFormRoom(e.target.value)}
                          placeholder="e.g., 101"
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs"
                        />
                      </div>
                    </div>
                  </div>

                  {formError && (
                    <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs font-medium text-red-700">
                      {formError}
                    </div>
                  )}

                  <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={() => setCameraModalOpen(false)}
                      className="px-4 py-2 border border-slate-200 hover:bg-slate-50 rounded-lg text-xs font-semibold text-slate-700"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingCamera}
                      className="px-5 py-2 bg-[#0D9488] hover:bg-teal-700 text-white rounded-lg text-xs font-semibold disabled:opacity-50"
                    >
                      {savingCamera
                        ? 'Saving...'
                        : editingCamera
                        ? 'Save Changes'
                        : 'Register Camera'}
                    </button>
                  </div>
                </>
              )}
            </form>
          </div>
        </div>
      )}

      {/* ==================== SCREEN 3: CAMERA ASSIGNMENT MODAL ==================== */}
      {assigningCamera && (
        <div className="fixed inset-0 z-[260] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-3xl rounded-xl border border-slate-200 overflow-hidden flex flex-col max-h-[88vh]">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-[#0B2239] flex items-center gap-2">
                  <Link2 className="w-4 h-4 text-[#0D9488]" /> Camera Checkpoint Assignments
                </h3>
                <p className="text-xs text-slate-500">
                  {assigningCamera.cameraName} · {CAMERA_TYPE_LABELS[assigningCamera.cameraType]} ·{' '}
                  <span className="font-mono">{assigningCamera.cameraIp}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssigningCamera(null)}
                aria-label="Close assignment modal"
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto grid grid-cols-1 lg:grid-cols-5 gap-6">
              {/* Existing Assignments List */}
              <div className="lg:col-span-2 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-[#0B2239]">
                    Configured Rules ({assigningCamera.assignments.length})
                  </h4>
                  {editingAssignment && (
                    <button
                      type="button"
                      onClick={() => resetAssignmentBuilder(assigningCamera)}
                      className="text-xs font-semibold text-[#0D9488] hover:underline"
                    >
                      + New Rule
                    </button>
                  )}
                </div>

                {assigningCamera.assignments.length === 0 ? (
                  <div className="p-4 border border-dashed border-slate-200 rounded-lg text-xs text-slate-500">
                    No active routing rules yet. Add a checkpoint or timetable rule on the right.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {assigningCamera.assignments.map((rule) => (
                      <div
                        key={rule.id}
                        className={`p-3 border rounded-lg text-xs space-y-2 ${
                          editingAssignment?.id === rule.id
                            ? 'border-[#0D9488] bg-teal-50/40'
                            : 'border-slate-200 bg-slate-50/60'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-semibold text-[#0B2239]">{rule.checkpointLabel}</p>
                          <button
                            type="button"
                            onClick={() => void handleToggleAssignmentActive(rule)}
                            className={`text-[11px] font-semibold ${
                              rule.isActive ? 'text-emerald-700' : 'text-slate-400'
                            }`}
                          >
                            {rule.isActive ? 'Active' : 'Paused'}
                          </button>
                        </div>
                        <p className="text-slate-600">{describeAssignment(rule)}</p>
                        {(rule.scheduleDays?.length || rule.startTime) && (
                          <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                            {rule.scheduleDays?.map((d) => d.slice(0, 3)).join(', ') || 'Every day'}{' '}
                            {rule.startTime && rule.endTime
                              ? `· ${rule.startTime}–${rule.endTime}`
                              : ''}
                          </p>
                        )}
                        <div className="flex items-center gap-3 pt-1">
                          <button
                            type="button"
                            onClick={() => resetAssignmentBuilder(assigningCamera, rule)}
                            className="text-xs font-semibold text-[#0B2239] hover:underline"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteAssignment(rule.id)}
                            className="text-xs font-semibold text-red-600 hover:underline"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Assignment Rule Form */}
              <form
                onSubmit={handleSaveAssignment}
                className="lg:col-span-3 space-y-4 border-t lg:border-t-0 lg:border-l border-slate-200 pt-4 lg:pt-0 lg:pl-6"
              >
                <h4 className="text-xs font-bold text-[#0B2239]">
                  {editingAssignment ? 'Edit Assignment Rule' : 'Create New Assignment Rule'}
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Campus
                    </label>
                    <select
                      value={assignCampusId}
                      onChange={(e) => setAssignCampusId(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs"
                    >
                      <option value="">All Campuses</option>
                      {campuses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Checkpoint Label
                    </label>
                    <input
                      type="text"
                      value={assignLabel}
                      onChange={(e) => setAssignLabel(e.target.value)}
                      placeholder="e.g., Main Flagship Gate Entry"
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs"
                    />
                  </div>

                  {(assigningCamera.cameraType === 'classroom' ||
                    assigningCamera.cameraType === 'faculty') && (
                    <>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Faculty
                        </label>
                        <select
                          value={assignFacultyId}
                          onChange={(e) => {
                            setAssignFacultyId(e.target.value);
                            setAssignDepartmentId('');
                          }}
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs"
                        >
                          <option value="">Select Faculty</option>
                          {faculties.map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.code} · {f.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Department
                        </label>
                        <select
                          value={assignDepartmentId}
                          onChange={(e) => setAssignDepartmentId(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs"
                        >
                          <option value="">Select Department</option>
                          {filteredAssignDepartments.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.code} · {d.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </>
                  )}

                  {assigningCamera.cameraType === 'classroom' && (
                    <>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Course / Program
                        </label>
                        <select
                          value={assignCourseId}
                          onChange={(e) => {
                            setAssignCourseId(e.target.value);
                            setAssignSubjectId('');
                            setAssignTimetableId('');
                          }}
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs"
                        >
                          <option value="">Select Course</option>
                          {filteredAssignCourses.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.code} · {c.title}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Subject
                        </label>
                        <select
                          value={assignSubjectId}
                          onChange={(e) => {
                            setAssignSubjectId(e.target.value);
                            setAssignTimetableId('');
                          }}
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs"
                        >
                          <option value="">All Course Subjects</option>
                          {filteredAssignSubjects.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.code} · {s.title}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Bind Specific Timetable Slot (Optional)
                        </label>
                        <select
                          value={assignTimetableId}
                          onChange={(e) => handleTimetableSelection(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs"
                        >
                          <option value="">Any active schedule matching window</option>
                          {filteredAssignTimetable.slice(0, 40).map((t) => {
                            const subj = subjects.find((s) => s.id === t.subjectId);
                            return (
                              <option key={t.id} value={t.id}>
                                {t.day} {t.startTime}–{t.endTime} · {subj?.title || t.subjectId} (
                                {t.classroom || 'Room'})
                              </option>
                            );
                          })}
                        </select>
                      </div>
                    </>
                  )}
                </div>

                {/* Weekly Schedule Window */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Active Schedule Days
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {WEEKDAYS.map((day) => {
                      const active = assignDays.includes(day);
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() => handleToggleDay(day)}
                          className={`px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors ${
                            active
                              ? 'bg-[#0B2239] text-white border-[#0B2239]'
                              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {day.slice(0, 3)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Start Time
                    </label>
                    <input
                      type="time"
                      value={assignStartTime}
                      onChange={(e) => setAssignStartTime(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      End Time
                    </label>
                    <input
                      type="time"
                      value={assignEndTime}
                      onChange={(e) => setAssignEndTime(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-mono"
                    />
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={assignActive}
                    onChange={(e) => setAssignActive(e.target.checked)}
                    className="rounded border-slate-300 text-[#0D9488] focus:ring-[#0D9488]"
                  />
                  Rule active for automated scan resolution
                </label>

                {assignError && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs font-medium text-red-700">
                    {assignError}
                  </div>
                )}

                <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setAssigningCamera(null)}
                    className="px-4 py-2 border border-slate-200 hover:bg-slate-50 rounded-lg text-xs font-semibold text-slate-700"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={savingAssignment}
                    className="px-5 py-2 bg-[#0D9488] hover:bg-teal-700 text-white rounded-lg text-xs font-semibold disabled:opacity-50"
                  >
                    {savingAssignment
                      ? 'Saving...'
                      : editingAssignment
                      ? 'Update Rule'
                      : 'Add Assignment Rule'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ==================== DELETE CONFIRMATION MODAL ==================== */}
      {confirmDeleteCamera && (
        <div className="fixed inset-0 z-[270] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-xl border border-slate-200 p-6 space-y-4">
            <h3 className="font-display text-base font-bold text-[#0B2239]">
              Delete Camera Node?
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Removing <span className="font-semibold text-[#0B2239]">{confirmDeleteCamera.cameraName}</span>{' '}
              (<span className="font-mono">{confirmDeleteCamera.cameraIp}</span>) permanently
              deletes its checkpoint assignments and health telemetry logs. Historical attendance
              records remain preserved.
            </p>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteCamera(null)}
                className="px-4 py-2 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingCameraId === confirmDeleteCamera.id}
                onClick={() => void handleDeleteCamera(confirmDeleteCamera)}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold disabled:opacity-50"
              >
                {deletingCameraId === confirmDeleteCamera.id ? 'Removing...' : 'Delete Camera'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
