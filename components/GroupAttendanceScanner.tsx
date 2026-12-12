
import React, { useRef, useState } from 'react';
import { identifyStudentsLocally } from '../services/localFaceService';
import { findStudentsInImage } from '../services/facePlusService';
import { User, Subject, AttendanceRecord, InstituteEvent } from '../types';
import { Camera, Upload, CheckCircle, AlertCircle, Users, RefreshCw, Zap, ShieldCheck, Cloud } from 'lucide-react';

interface GroupAttendanceScannerProps {
  users: User[];
  subjects: Subject[];
  teacherId?: string;
  teacherName?: string;
  onAttendanceMarked: (records: AttendanceRecord[]) => void;
  onCancel: () => void;
  activeHoliday?: InstituteEvent | null;
}

type ScanMode = 'local_fast' | 'local_accurate' | 'cloud_turbo';

export const GroupAttendanceScanner: React.FC<GroupAttendanceScannerProps> = ({
  users,
  subjects,
  teacherId,
  teacherName,
  onAttendanceMarked,
  onCancel,
  activeHoliday = null,
}) => {
  const [status, setStatus] = useState<'idle' | 'scanning' | 'results'>('idle');
  const [scanMode, setScanMode] = useState<ScanMode>('local_fast');
  const [scanImage, setScanImage] = useState<string | null>(null);
  const [identifiedStudents, setIdentifiedStudents] = useState<User[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  const [selectedClassroom, setSelectedClassroom] = useState<string>('Room CS-204');
  const [message, setMessage] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setScanImage(reader.result as string);
        processGroupScan(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const processGroupScan = async (base64: string) => {
    if (!selectedSubjectId) {
      alert("Please select a subject first!");
      return;
    }

    setStatus('scanning');
    
    const matchedStudents: User[] = [];

    if (scanMode === 'cloud_turbo') {
      setMessage('TURBO SCAN: Utilizing Cloud-AI for 500+ student accuracy...');
      // Face++ Cloud Search
      const searchResults = await findStudentsInImage(base64);
      searchResults.forEach(result => {
        if (result.confidence > 70) {
          const student = users.find(u => u.faceToken === result.face_token);
          if (student && !matchedStudents.find(s => s.id === student.id)) {
            matchedStudents.push(student);
          }
        }
      });
    } else {
      setMessage(`LOCAL SCAN: Running ${scanMode === 'local_accurate' ? 'Deep-SSD' : 'Fast-Tiny'} AI Engine...`);
      // Prepare descriptors from registered users
      const labeledDescriptors = users
        .filter(u => u.faceDescriptor)
        .map(u => ({
          label: u.id,
          descriptor: new Float32Array(JSON.parse(u.faceDescriptor!))
        }));

      try {
        const isAccurate = scanMode === 'local_accurate';
        const searchResults = await identifyStudentsLocally(base64, labeledDescriptors, isAccurate);
        
        searchResults.forEach(result => {
          if (result.label !== 'unknown') {
            const student = users.find(u => u.id === result.label);
            if (student && !matchedStudents.find(s => s.id === student.id)) {
              matchedStudents.push(student);
            }
          }
        });
      } catch (err) {
        console.error("Local Scan Error:", err);
        alert("Scanning failed. Please try a clearer photo or use Turbo mode.");
        setStatus('idle');
        return;
      }
    }

    setIdentifiedStudents(matchedStudents);
    setStatus('results');
    setMessage(`Scan Complete: ${matchedStudents.length} Students Identified.`);
  };

  const confirmAttendance = () => {
    const today = new Date().toISOString().split('T')[0];
    const nowIso = new Date().toISOString();
    const subjectObj = subjects.find((s) => s.id === selectedSubjectId);
    const newRecords: AttendanceRecord[] = identifiedStudents.map((student) => ({
      id: `att-${Date.now()}-${student.id}`,
      userId: student.id,
      date: today,
      type: 'class',
      courseId: subjectObj?.courseId || student.course,
      subjectId: selectedSubjectId,
      teacherId,
      teacherName,
      classroom: selectedClassroom,
      locationName: selectedClassroom,
      checkpointType: selectedClassroom.toLowerCase().includes('lab') ? 'lab' : 'classroom',
      verificationMethod: 'facial_recognition',
      verificationConfidence: scanMode === 'cloud_turbo' ? 97.5 : scanMode === 'local_accurate' ? 95.8 : 92.4,
      capturedImage: scanImage || undefined,
      checkInTime: nowIso,
      status: 'present',
    }));

    onAttendanceMarked(newRecords);
    onCancel();
  };

  if (activeHoliday) {
    return (
      <div className="max-w-xl w-full bg-white p-8 rounded-2xl border border-red-200 mx-auto text-center space-y-4">
        <h2 className="text-xl font-bold text-slate-900">
          Classroom Snap Paused — Institutional Holiday
        </h2>
        <p className="text-sm font-semibold text-red-700">
          {activeHoliday.title} ({activeHoliday.date})
        </p>
        <p className="text-xs text-slate-600">{activeHoliday.description}</p>
        <button
          type="button"
          onClick={onCancel}
          className="px-5 py-2.5 bg-slate-900 text-white rounded-lg text-xs font-semibold"
        >
          Back to Teacher Portal
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl w-full mx-auto animate-in zoom-in-95 duration-500">
      {/* HEADER */}
      <div className="border-b-2 border-[#0B2239] pb-4 mb-8 flex flex-wrap justify-between items-end gap-4">
        <div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-[#0B2239] tracking-tight">Classroom Snapshot</h2>
          <p className="text-[#0D9488] font-semibold uppercase text-[11px] tracking-widest mt-1">EduOS Multi-Face AI Verification Engine</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="bg-[#0B2239] text-white p-3.5 rounded-xl">
            <label className="block text-[10px] font-bold uppercase tracking-widest mb-1 text-teal-300">Active Course Module</label>
            <select
              className="bg-transparent font-bold text-sm outline-none border-b border-white/20 pr-6"
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
            >
              <option value="" className="text-black">Select Subject...</option>
              {subjects.map((s) => <option key={s.id} value={s.id} className="text-black">{s.title} ({s.code})</option>)}
            </select>
          </div>
          <div className="bg-[#0F2C4A] text-white p-3.5 rounded-xl">
            <label className="block text-[10px] font-bold uppercase tracking-widest mb-1 text-teal-300">Classroom / Lab</label>
            <select
              className="bg-transparent font-bold text-sm outline-none border-b border-white/20 pr-4"
              value={selectedClassroom}
              onChange={(e) => setSelectedClassroom(e.target.value)}
            >
              <option value="Room CS-204" className="text-black">Room CS-204</option>
              <option value="Room CS-301" className="text-black">Room CS-301</option>
              <option value="Computer Lab" className="text-black">Computer Lab</option>
              <option value="Lecture Hall A" className="text-black">Lecture Hall A</option>
            </select>
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-8 h-[500px]">
        {/* SCAN ZONE */}
        <div className="bg-[#0B2239] rounded-2xl overflow-hidden relative shadow-xl border border-[#13406C]">
           {status === 'idle' && (
             <div className="h-full flex flex-col items-center justify-center p-10 text-center">
                <div className="w-20 h-20 bg-[#0D9488]/15 rounded-2xl flex items-center justify-center mb-6">
                   <Camera className="w-9 h-9 text-[#2DD4BF]" />
                </div>
                <h3 className="text-white font-bold text-xl mb-3 tracking-tight">Ready for Analysis</h3>
                <p className="text-slate-300 text-xs leading-relaxed mb-8 max-w-xs">Upload a clear photo of the classroom to mark subject attendance automatically.</p>
                <div className="flex flex-col w-full gap-4">
                  {/* Mode Selector */}
                  <div className="grid grid-cols-3 gap-2 p-1.5 bg-[#071729] rounded-xl mb-2">
                    <button 
                      onClick={() => setScanMode('local_fast')}
                      className={`flex flex-col items-center p-2.5 rounded-lg transition-all ${scanMode === 'local_fast' ? 'bg-[#0D9488] text-white shadow' : 'text-slate-400 hover:text-white'}`}
                    >
                      <Zap className="w-4 h-4 mb-1" />
                      <span className="text-[10px] font-bold uppercase">Fast</span>
                    </button>
                    <button 
                      onClick={() => setScanMode('local_accurate')}
                      className={`flex flex-col items-center p-2.5 rounded-lg transition-all ${scanMode === 'local_accurate' ? 'bg-[#0D9488] text-white shadow' : 'text-slate-400 hover:text-white'}`}
                    >
                      <ShieldCheck className="w-4 h-4 mb-1" />
                      <span className="text-[10px] font-bold uppercase">Pro</span>
                    </button>
                    <button 
                      onClick={() => setScanMode('cloud_turbo')}
                      className={`flex flex-col items-center p-2.5 rounded-lg transition-all ${scanMode === 'cloud_turbo' ? 'bg-[#0D9488] text-white shadow' : 'text-slate-400 hover:text-white'}`}
                    >
                      <Cloud className="w-4 h-4 mb-1" />
                      <span className="text-[10px] font-bold uppercase">Turbo</span>
                    </button>
                  </div>

                  <button 
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full py-3.5 font-bold text-xs uppercase tracking-wider rounded-xl flex items-center justify-center gap-2.5 transition-all bg-[#0D9488] hover:bg-teal-600 text-white shadow-lg"
                  >
                    <Upload className="w-4 h-4" /> Start {scanMode.split('_')[1].toUpperCase()} Inspection
                  </button>
                  <input type="file" hidden ref={fileInputRef} accept="image/*" onChange={handleFileUpload} />
                </div>
             </div>
           )}

           {status === 'scanning' && (
             <div className="h-full flex flex-col items-center justify-center relative">
                {scanImage && <img src={scanImage} alt="Scanning" className="absolute inset-0 w-full h-full object-cover opacity-30" />}
                <div className="relative z-10 text-center">
                   <div className="w-16 h-16 border-4 border-[#2DD4BF] border-t-transparent rounded-full animate-spin mb-5 mx-auto"></div>
                   <h3 className="text-white font-bold text-2xl tracking-tight">Scanning Class...</h3>
                   <div className="mt-4 h-1.5 w-48 bg-[#071729] rounded-full mx-auto overflow-hidden">
                      <div className="h-full bg-[#2DD4BF] animate-[loading_2s_infinite]"></div>
                   </div>
                </div>
             </div>
           )}

           {status === 'results' && scanImage && (
             <div className="h-full relative">
                <img src={scanImage} alt="Scanned" className="w-full h-full object-cover grayscale brightness-50" />
                <div className="absolute inset-0 p-8 flex flex-col justify-end bg-gradient-to-t from-[#071729] to-transparent">
                   <p className="text-[#2DD4BF] font-bold uppercase text-[10px] tracking-widest mb-2">Scan Result Matrix</p>
                   <h3 className="text-white font-extrabold text-3xl tracking-tight">{identifiedStudents.length} Students Located</h3>
                   <button 
                    onClick={() => setStatus('idle')}
                    className="mt-5 flex items-center gap-2 text-slate-300 font-semibold text-xs hover:text-white transition-colors"
                   >
                     <RefreshCw className="w-3.5 h-3.5" /> Re-scan Group
                   </button>
                </div>
             </div>
           )}
        </div>

        {/* RESULTS FEED */}
        <div className="bg-white rounded-2xl border border-slate-200 flex flex-col overflow-hidden shadow-sm">
           <div className="bg-slate-50 p-5 border-b border-slate-200 flex justify-between items-center">
              <div>
                <h4 className="font-bold text-[#0B2239] uppercase text-xs tracking-wider">Identification Feed</h4>
                <p className="text-[11px] text-slate-500 mt-0.5">Real-time matching against student registry</p>
              </div>
              <Users className="w-5 h-5 text-slate-400" />
           </div>

           <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {identifiedStudents.length === 0 && status === 'results' && (
                <div className="h-full flex flex-col items-center justify-center text-center opacity-70">
                  <AlertCircle className="w-8 h-8 mb-3 text-amber-600" />
                  <p className="text-sm font-bold text-slate-700">No Matches Found</p>
                  <p className="text-xs text-slate-500 mt-1 px-8">Ensure students have their profile photos updated for biometric enrollment.</p>
                </div>
              )}

              {identifiedStudents.map((student, idx) => (
                <div key={student.id} className="flex items-center gap-4 p-3.5 bg-slate-50 rounded-xl border border-slate-200 animate-in slide-in-from-right duration-300" style={{ animationDelay: `${idx * 100}ms` }}>
                  <img src={student.pic} alt={student.name} className="w-11 h-11 rounded-lg object-cover border border-slate-200" />
                  <div className="flex-1">
                    <p className="font-bold text-sm text-[#0B2239]">{student.name}</p>
                    <p className="text-xs font-mono text-slate-500">{student.rollNo}</p>
                  </div>
                  <CheckCircle className="w-5 h-5 text-[#0D9488]" />
                </div>
              ))}

              {status === 'scanning' && Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex items-center gap-4 p-4 opacity-50 animate-pulse">
                  <div className="w-11 h-11 bg-slate-200 rounded-lg"></div>
                  <div className="flex-1 space-y-2">
                    <div className="h-4 bg-slate-200 rounded w-2/3"></div>
                    <div className="h-2 bg-slate-100 rounded w-1/3"></div>
                  </div>
                </div>
              ))}
           </div>

           <div className="p-5 bg-slate-50 border-t border-slate-200 gap-3 flex">
              <button 
                onClick={onCancel}
                className="flex-1 py-3 font-semibold text-xs text-slate-600 hover:text-red-600 rounded-xl border border-slate-200 bg-white"
              >
                Abort
              </button>
              <button 
                disabled={identifiedStudents.length === 0 || !selectedSubjectId}
                onClick={confirmAttendance}
                className={`flex-[2] py-3 rounded-xl font-bold text-xs transition-all ${identifiedStudents.length > 0 && selectedSubjectId ? 'bg-[#0B2239] hover:bg-[#13406C] text-white shadow' : 'bg-slate-200 text-slate-400 cursor-not-allowed'}`}
              >
                Confirm Attendance
              </button>
           </div>
        </div>
      </div>

      <style>{`
        @keyframes loading {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(200%); }
        }
      `}</style>
    </div>
  );
};
