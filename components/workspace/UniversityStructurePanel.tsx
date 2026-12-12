import React, { useState } from 'react';
import {
  BookOpen,
  Building2,
  FolderTree,
  GraduationCap,
  Layers,
  Plus,
} from 'lucide-react';
import {
  Campus,
  Course,
  Department,
  Faculty,
  Institution,
  Subject,
} from '../../types';

interface UniversityStructurePanelProps {
  institution: Institution;
  courses: Course[];
  subjects: Subject[];
  onAddCampus: (campus: Campus) => void;
  onAddFaculty: (faculty: Faculty) => void;
  onAddDepartment: (dept: Department) => void;
  onUpdateCourseHierarchy: (courseId: string, patch: Partial<Course>) => void;
}

export const UniversityStructurePanel: React.FC<UniversityStructurePanelProps> = ({
  institution,
  courses,
  subjects,
  onAddCampus,
  onAddFaculty,
  onAddDepartment,
  onUpdateCourseHierarchy,
}) => {
  const faculties = institution.faculties || [];
  const departments = institution.departments || [];

  const [campusName, setCampusName] = useState('');
  const [campusCity, setCampusCity] = useState(institution.city || '');

  const [facName, setFacName] = useState('');
  const [facCode, setFacCode] = useState('');
  const [facCampusId, setFacCampusId] = useState(institution.campuses[0]?.id || '');

  const [deptName, setDeptName] = useState('');
  const [deptCode, setDeptCode] = useState('');
  const [deptFacultyId, setDeptFacultyId] = useState(faculties[0]?.id || '');

  const [editingCourseId, setEditingCourseId] = useState<string>('');
  const [outlineDraft, setOutlineDraft] = useState<string>('');

  const handleAddCampus = (e: React.FormEvent) => {
    e.preventDefault();
    if (!campusName.trim()) return;
    onAddCampus({
      id: `campus-${Date.now()}`,
      name: campusName.trim(),
      city: campusCity.trim() || institution.city,
    });
    setCampusName('');
  };

  const handleAddFaculty = (e: React.FormEvent) => {
    e.preventDefault();
    if (!facName.trim()) return;
    onAddFaculty({
      id: `fac-${Date.now()}`,
      name: facName.trim(),
      code: (facCode.trim() || facName.slice(0, 3)).toUpperCase(),
      campusId: facCampusId || undefined,
    });
    setFacName('');
    setFacCode('');
  };

  const handleAddDepartment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!deptName.trim() || !(deptFacultyId || faculties[0]?.id)) return;
    onAddDepartment({
      id: `dept-${Date.now()}`,
      facultyId: deptFacultyId || faculties[0].id,
      name: deptName.trim(),
      code: (deptCode.trim() || deptName.slice(0, 3)).toUpperCase(),
    });
    setDeptName('');
    setDeptCode('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">
          University Hierarchy &amp; Academic Structure
        </h2>
        <p className="text-sm text-slate-600 mt-0.5">
          Organize {institution.name} from Campuses down to Faculties, Departments, Degree
          Programs, Semesters, and Courses.
        </p>
      </div>

      {/* Quick Add Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <form
          onSubmit={handleAddCampus}
          className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5"
        >
          <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
            <Building2 className="w-4 h-4 text-slate-600" />
            Add Campus Wing
          </p>
          <input
            type="text"
            required
            value={campusName}
            onChange={(e) => setCampusName(e.target.value)}
            placeholder="Campus Name (e.g. North Engineering Wing)"
            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
          />
          <div className="flex gap-2">
            <input
              type="text"
              value={campusCity}
              onChange={(e) => setCampusCity(e.target.value)}
              placeholder="City"
              className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-3 py-2 bg-slate-900 text-white rounded-lg text-xs font-semibold shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </div>
        </form>

        <form
          onSubmit={handleAddFaculty}
          className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5"
        >
          <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-slate-600" />
            Add Faculty / School
          </p>
          <input
            type="text"
            required
            value={facName}
            onChange={(e) => setFacName(e.target.value)}
            placeholder="e.g. Faculty of Natural Sciences"
            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
          />
          <div className="flex gap-2">
            <input
              type="text"
              value={facCode}
              onChange={(e) => setFacCode(e.target.value)}
              placeholder="Code (FNS)"
              className="w-24 px-3 py-2 border border-slate-200 rounded-lg text-xs font-mono"
            />
            <select
              value={facCampusId}
              onChange={(e) => setFacCampusId(e.target.value)}
              className="flex-1 min-w-0 px-2.5 py-2 border border-slate-200 rounded-lg text-xs bg-white"
            >
              {institution.campuses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-3 py-2 bg-slate-900 text-white rounded-lg text-xs font-semibold shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </div>
        </form>

        <form
          onSubmit={handleAddDepartment}
          className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5"
        >
          <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
            <FolderTree className="w-4 h-4 text-slate-600" />
            Add Department
          </p>
          <input
            type="text"
            required
            value={deptName}
            onChange={(e) => setDeptName(e.target.value)}
            placeholder="e.g. Department of Cyber Security"
            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
          />
          <div className="flex gap-2">
            <input
              type="text"
              value={deptCode}
              onChange={(e) => setDeptCode(e.target.value)}
              placeholder="Code (CYS)"
              className="w-24 px-3 py-2 border border-slate-200 rounded-lg text-xs font-mono"
            />
            <select
              value={deptFacultyId || faculties[0]?.id || ''}
              onChange={(e) => setDeptFacultyId(e.target.value)}
              className="flex-1 min-w-0 px-2.5 py-2 border border-slate-200 rounded-lg text-xs bg-white"
            >
              {faculties.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.code} — {f.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-3 py-2 bg-slate-900 text-white rounded-lg text-xs font-semibold shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </div>
        </form>
      </div>

      {/* Hierarchy Tree */}
      <div className="space-y-4">
        {institution.campuses.map((campus) => {
          const campusFaculties = faculties.filter(
            (f) => !f.campusId || f.campusId === campus.id
          );
          return (
            <div
              key={campus.id}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <Building2 className="w-5 h-5 text-slate-700" />
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{campus.name}</h3>
                    <p className="text-xs text-slate-500">{campus.city}</p>
                  </div>
                </div>
                <span className="text-xs font-mono text-slate-500">
                  {campusFaculties.length} faculties
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {campusFaculties.map((fac) => {
                  const facDepts = departments.filter((d) => d.facultyId === fac.id);
                  return (
                    <div
                      key={fac.id}
                      className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="text-[11px] font-mono font-bold text-slate-500">
                            {fac.code}
                          </span>
                          <h4 className="text-sm font-bold text-slate-900">{fac.name}</h4>
                        </div>
                        {fac.deanName && (
                          <span className="text-[11px] text-slate-600">{fac.deanName}</span>
                        )}
                      </div>

                      <div className="space-y-2.5">
                        {facDepts.map((dept) => {
                          const deptCourses = courses.filter(
                            (c) => c.departmentId === dept.id
                          );
                          return (
                            <div
                              key={dept.id}
                              className="p-3 bg-white border border-slate-200 rounded-lg space-y-2"
                            >
                              <div className="flex items-center justify-between">
                                <p className="text-xs font-bold text-slate-800">
                                  {dept.code} · {dept.name}
                                </p>
                                <span className="text-[11px] font-mono text-slate-500">
                                  {deptCourses.length} programs
                                </span>
                              </div>

                              {deptCourses.map((course) => {
                                const cSubjects = subjects.filter(
                                  (s) => s.courseId === course.id
                                );
                                const isEditing = editingCourseId === course.id;
                                return (
                                  <div
                                    key={course.id}
                                    className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <p className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                                        <GraduationCap className="w-3.5 h-3.5 text-slate-600" />
                                        {course.code} — {course.title}
                                      </p>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          if (isEditing) {
                                            onUpdateCourseHierarchy(course.id, {
                                              syllabusOutline: outlineDraft,
                                            });
                                            setEditingCourseId('');
                                          } else {
                                            setEditingCourseId(course.id);
                                            setOutlineDraft(course.syllabusOutline || '');
                                          }
                                        }}
                                        className="text-[11px] font-semibold text-slate-700 hover:underline shrink-0"
                                      >
                                        {isEditing ? 'Save Outline' : 'Edit Outline'}
                                      </button>
                                    </div>
                                    <p className="text-[11px] text-slate-500 font-mono">
                                      Semesters:{' '}
                                      {(course.semesters || ['1st', '2nd']).join(', ')} ·{' '}
                                      {cSubjects.length} subjects
                                    </p>
                                    {isEditing ? (
                                      <textarea
                                        rows={2}
                                        value={outlineDraft}
                                        onChange={(e) => setOutlineDraft(e.target.value)}
                                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs"
                                      />
                                    ) : (
                                      course.syllabusOutline && (
                                        <p className="text-[11px] text-slate-600">
                                          {course.syllabusOutline}
                                        </p>
                                      )
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          );
                        })}
                        {facDepts.length === 0 && (
                          <p className="text-xs text-slate-500">
                            No departments assigned to this faculty yet.
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Unassigned Courses Assignment Helper */}
      {courses.some((c) => !c.departmentId) && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-slate-600" />
            Assign Courses to Departments
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {courses
              .filter((c) => !c.departmentId)
              .map((c) => (
                <div
                  key={c.id}
                  className="p-3 border border-slate-200 rounded-lg flex items-center justify-between gap-2"
                >
                  <span className="text-xs font-bold text-slate-900">
                    {c.code} — {c.title}
                  </span>
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      const dept = departments.find((d) => d.id === e.target.value);
                      if (dept) {
                        onUpdateCourseHierarchy(c.id, {
                          departmentId: dept.id,
                          facultyId: dept.facultyId,
                        });
                      }
                    }}
                    className="px-2.5 py-1.5 border border-slate-200 rounded text-xs bg-white"
                  >
                    <option value="">Select Department...</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
};
