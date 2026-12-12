import React, { useState, useRef, useEffect } from 'react';
import { Campus, Course, Role, User } from '../types';

interface RegistrationFormProps {
  role: Role;
  onSubmit: (data: any) => void;
  onCancel: () => void;
  initialData?: User;
  courses?: Course[];
  campuses?: Campus[];
  students?: User[];
  includeCredentials?: boolean;
}

export const RegistrationForm: React.FC<RegistrationFormProps> = ({
  role,
  onSubmit,
  onCancel,
  initialData,
  courses,
  campuses,
  students = [],
  includeCredentials = false,
}) => {
  const defaultCourseId = initialData?.course || courses?.[0]?.id || 'BSCS';
  const defaultCampusId = initialData?.campusId || campuses?.[0]?.id || '';

  const [formData, setFormData] = useState({
    name: initialData?.name || '',
    email: initialData?.email || '',
    password: initialData?.password || '',
    rollNo: initialData?.rollNo || '',
    shift: initialData?.shift || 'Morning',
    course: defaultCourseId,
    campusId: defaultCampusId,
    semester: initialData?.semester || '1st',
    phone: initialData?.phone || '',
    parentPhone: initialData?.parentPhone || '',
    parentEmail: initialData?.parentEmail || '',
    fatherName: initialData?.fatherName || '',
    motherName: initialData?.motherName || '',
    emergencyContact: initialData?.emergencyContact || '',
    parentPassword: initialData?.parentPassword || '',
    courseStartDate: initialData?.courseStartDate || '',
    courseEndDate: initialData?.courseEndDate || '',
    pic: initialData?.pic || '',
    linkedStudentIds: initialData?.linkedStudentIds || ([] as string[]),
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [courseDuration, setCourseDuration] = useState<number>(() => {
    if (initialData?.courseStartDate && initialData?.courseEndDate) {
      const start = new Date(initialData.courseStartDate);
      const end = new Date(initialData.courseEndDate);
      const diff = end.getTime() - start.getTime();
      return Math.round(diff / (1000 * 60 * 60 * 24 * 30.44));
    }
    return 24;
  });
  const [isCapturing, setIsCapturing] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (initialData) {
      setFormData({
        name: initialData.name || '',
        email: initialData.email || '',
        password: initialData.password || '',
        rollNo: initialData.rollNo || '',
        shift: initialData.shift || 'Morning',
        course: initialData.course || courses?.[0]?.id || 'BSCS',
        campusId: initialData.campusId || campuses?.[0]?.id || '',
        semester: initialData.semester || '1st',
        phone: initialData.phone || '',
        parentPhone: initialData.parentPhone || '',
        parentEmail: initialData.parentEmail || '',
        fatherName: initialData.fatherName || '',
        motherName: initialData.motherName || '',
        emergencyContact: initialData.emergencyContact || '',
        parentPassword: initialData.parentPassword || '',
        courseStartDate: initialData.courseStartDate || '',
        courseEndDate: initialData.courseEndDate || '',
        pic: initialData.pic || '',
        linkedStudentIds: initialData.linkedStudentIds || [],
      });
    }
  }, [initialData, courses, campuses]);

  useEffect(() => {
    if (formData.courseStartDate && courseDuration > 0) {
      const start = new Date(formData.courseStartDate);
      const end = new Date(start.setMonth(start.getMonth() + courseDuration));
      setFormData((prev) => ({ ...prev, courseEndDate: end.toISOString().split('T')[0] }));
    }
  }, [formData.courseStartDate, courseDuration]);

  const startCamera = async () => {
    try {
      setIsCapturing(true);
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      if (videoRef.current) videoRef.current.srcObject = stream;
    } catch (err: any) {
      setIsCapturing(false);
      if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
        alert('Camera Error: Device already in use by another app.');
      } else {
        alert('Camera Access Denied: Please allow camera permissions.');
      }
    }
  };

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const context = canvasRef.current.getContext('2d');
      canvasRef.current.width = videoRef.current.videoWidth;
      canvasRef.current.height = videoRef.current.videoHeight;
      context?.drawImage(videoRef.current, 0, 0);
      const dataUrl = canvasRef.current.toDataURL('image/jpeg');
      setFormData({ ...formData, pic: dataUrl });

      const stream = videoRef.current.srcObject as MediaStream;
      if (stream && typeof stream.getTracks === 'function') {
        stream.getTracks().forEach((track) => track.stop());
      }
      setIsCapturing(false);
    }
  };

  const handleSubmit = () => {
    setFormError(null);
    if (!formData.name.trim()) {
      setFormError('Full Name is required.');
      return;
    }
    if (includeCredentials) {
      if (!formData.email.trim()) {
        setFormError('Institutional Email is required.');
        return;
      }
      if (!initialData && !formData.password) {
        setFormError('Initial Password is required so this user can sign in.');
        return;
      }
      if (!formData.rollNo.trim()) {
        setFormError(role === 'parent' ? 'Parent ID is required.' : 'Institutional ID / Roll No is required.');
        return;
      }
    }
    if (role === 'parent') {
      if (!formData.phone.trim()) {
        setFormError('Registered Phone Number is required for Parent Portal sign-in.');
        return;
      }
      if (formData.linkedStudentIds.length === 0) {
        setFormError('Associate at least one enrolled student record to authorize Parent Portal access.');
        return;
      }
    }
    onSubmit(formData);
  };

  const isHigherEd =
    role === 'student' &&
    (formData.course === 'BSCS' ||
      formData.course === 'BBA' ||
      formData.course.includes('BS') ||
      formData.course.includes('SE') ||
      formData.course.includes('AI') ||
      formData.course.includes('CS'));

  const courseOptions =
    courses && courses.length > 0
      ? courses.map((c) => ({ id: c.id, label: `${c.title} (${c.code})` }))
      : [
          { id: 'BSCS', label: 'BSCS' },
          { id: 'BBA', label: 'BBA' },
          { id: 'Graphics Design', label: 'Graphics Design' },
          { id: 'Web Development', label: 'Web Development' },
        ];

  return (
    <div className="max-w-lg w-full bg-white p-8 rounded-2xl border border-slate-200 mx-auto">
      <h2 className="text-2xl font-bold text-slate-900 mb-6 capitalize">
        {initialData ? 'Update' : 'Provision New'} {role} Account
      </h2>

      {formError && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs font-semibold">
          {formError}
        </div>
      )}

      <div className="space-y-4">
        {/* Photo Section */}
        <div className="flex flex-col items-center justify-center bg-slate-50 p-4 rounded-xl border border-dashed border-slate-300">
          {formData.pic ? (
            <img
              src={formData.pic}
              alt="Capture"
              className="w-28 h-28 rounded-full object-cover border-4 border-orange-500"
            />
          ) : (
            <div className="w-28 h-28 rounded-full bg-slate-200 flex items-center justify-center">
              <svg
                className="w-10 h-10 text-slate-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                />
              </svg>
            </div>
          )}

          {isCapturing ? (
            <div className="mt-4 w-full">
              <video ref={videoRef} autoPlay className="w-full rounded-lg shadow-md" />
              <button
                type="button"
                onClick={capturePhoto}
                className="mt-2 w-full py-2 bg-orange-600 text-white rounded-lg text-sm font-semibold"
              >
                Capture
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={startCamera}
              className="mt-3 text-xs font-semibold text-orange-600 hover:underline"
            >
              {formData.pic ? 'Retake Biometric Photo' : 'Capture Biometric Photo'}
            </button>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
          <input
            type="text"
            className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm outline-none focus:border-amber-500"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          />
        </div>

        {includeCredentials && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Institutional Email *
              </label>
              <input
                type="email"
                placeholder="user@institution.edu"
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm outline-none focus:border-amber-500"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {initialData ? 'Portal Password (optional to change)' : 'Initial Portal Password *'}
              </label>
              <input
                type="password"
                placeholder="Issued login password"
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm outline-none focus:border-amber-500"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-4">
          <div className={role === 'parent' ? 'col-span-2' : ''}>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {role === 'student'
                ? 'Student Roll No / Unique ID'
                : role === 'parent'
                ? 'Parent ID *'
                : 'Employee / Staff ID'}
            </label>
            <input
              type="text"
              placeholder={
                role === 'student'
                  ? 'e.g. STU-2026-01'
                  : role === 'parent'
                  ? 'e.g. PAR-ORA-103'
                  : 'e.g. EMP-104'
              }
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm font-mono outline-none focus:border-amber-500"
              value={formData.rollNo}
              onChange={(e) => setFormData({ ...formData, rollNo: e.target.value })}
            />
          </div>
          {role !== 'parent' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Shift</label>
              <select
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm outline-none focus:border-amber-500"
                value={formData.shift}
                onChange={(e) => setFormData({ ...formData, shift: e.target.value })}
              >
                <option>Morning</option>
                <option>Evening</option>
                <option>Weekend</option>
              </select>
            </div>
          )}
        </div>

        {role !== 'parent' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Program / Department
              </label>
              <select
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm outline-none focus:border-amber-500"
                value={formData.course}
                onChange={(e) => setFormData({ ...formData, course: e.target.value })}
              >
                {courseOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            {campuses && campuses.length > 0 && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Assigned Campus
                </label>
                <select
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm outline-none focus:border-amber-500"
                  value={formData.campusId}
                  onChange={(e) => setFormData({ ...formData, campusId: e.target.value })}
                >
                  {campuses.map((camp) => (
                    <option key={camp.id} value={camp.id}>
                      {camp.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}

        {role === 'parent' && (
          <div className="space-y-2 p-4 bg-slate-50 border border-slate-200 rounded-xl">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800">
                Linked Student Record(s) * ({formData.linkedStudentIds.length} selected)
              </label>
              <span className="text-[11px] text-slate-500">Required for Parent Portal access</span>
            </div>
            <div className="max-h-40 overflow-y-auto divide-y divide-slate-200 bg-white border border-slate-200 rounded-lg">
              {students.length === 0 ? (
                <p className="p-3 text-xs text-slate-400">
                  No enrolled students found in this institution yet.
                </p>
              ) : (
                students.map((stu) => {
                  const checked = formData.linkedStudentIds.includes(stu.id);
                  return (
                    <label
                      key={stu.id}
                      className="flex items-center gap-3 px-3 py-2 text-xs cursor-pointer hover:bg-slate-50"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          const next = checked
                            ? formData.linkedStudentIds.filter((id) => id !== stu.id)
                            : [...formData.linkedStudentIds, stu.id];
                          setFormData({ ...formData, linkedStudentIds: next });
                        }}
                      />
                      <span className="font-semibold text-slate-900">{stu.name}</span>
                      <span className="font-mono text-slate-500 ml-auto">
                        {stu.rollNo || stu.id} · {stu.course || 'Program'}
                      </span>
                    </label>
                  );
                })
              )}
            </div>
          </div>
        )}

        {isHigherEd && (
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Semester</label>
            <select
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm outline-none focus:border-amber-500"
              value={formData.semester}
              onChange={(e) => setFormData({ ...formData, semester: e.target.value })}
            >
              {[...Array(8)].map((_, i) => (
                <option key={i + 1}>
                  {i + 1}
                  {i === 0 ? 'st' : i === 1 ? 'nd' : i === 2 ? 'rd' : 'th'} Semester
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
            <input
              type="tel"
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm outline-none focus:border-amber-500"
              placeholder="+92 XXX XXXXXXX"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Guardian / Emergency Phone
            </label>
            <input
              type="tel"
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm outline-none focus:border-amber-500"
              placeholder="+92 XXX XXXXXXX"
              value={formData.parentPhone}
              onChange={(e) => setFormData({ ...formData, parentPhone: e.target.value })}
            />
          </div>
        </div>

        {role === 'student' && (
          <div className="space-y-4 pt-2 border-t border-slate-200">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Parent Monitoring &amp; Guardian Details
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Father Name</label>
                <input
                  type="text"
                  placeholder="Father full name"
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm outline-none focus:border-amber-500"
                  value={formData.fatherName}
                  onChange={(e) => setFormData({ ...formData, fatherName: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Mother Name</label>
                <input
                  type="text"
                  placeholder="Mother full name"
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm outline-none focus:border-amber-500"
                  value={formData.motherName}
                  onChange={(e) => setFormData({ ...formData, motherName: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Parent Email</label>
                <input
                  type="email"
                  placeholder="parent@example.com"
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm outline-none focus:border-amber-500"
                  value={formData.parentEmail}
                  onChange={(e) => setFormData({ ...formData, parentEmail: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Emergency Contact
                </label>
                <input
                  type="tel"
                  placeholder="+92 XXX XXXXXXX"
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm outline-none focus:border-amber-500"
                  value={formData.emergencyContact}
                  onChange={(e) => setFormData({ ...formData, emergencyContact: e.target.value })}
                />
              </div>
            </div>

            {includeCredentials && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Parent Portal Password (Read-Only Parent Access)
                </label>
                <input
                  type="password"
                  placeholder="Issued password for Parent Portal"
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm outline-none focus:border-amber-500"
                  value={formData.parentPassword}
                  onChange={(e) => setFormData({ ...formData, parentPassword: e.target.value })}
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Program Start Date
                </label>
                <input
                  type="date"
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm outline-none focus:border-amber-500"
                  value={formData.courseStartDate}
                  onChange={(e) => setFormData({ ...formData, courseStartDate: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Duration (Months)
                </label>
                <input
                  type="number"
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm outline-none focus:border-amber-500"
                  placeholder="24"
                  value={courseDuration}
                  onChange={(e) => setCourseDuration(parseInt(e.target.value, 10) || 0)}
                />
                {formData.courseEndDate && (
                  <p className="mt-1 text-xs text-slate-400">
                    Estimated Completion: {formData.courseEndDate}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="flex gap-4 pt-4">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-2.5 border border-slate-300 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className="flex-1 py-2.5 bg-amber-500 text-slate-950 rounded-xl text-sm font-bold hover:bg-amber-400 transition-colors"
          >
            {initialData ? 'Save Changes' : 'Create Account'}
          </button>
        </div>
      </div>
      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
};