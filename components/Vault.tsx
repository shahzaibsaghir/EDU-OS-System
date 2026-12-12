
import React, { useState } from 'react';
import { Role, User, Certificate, Payroll, FeeRecord, Assignment, Submission, LiveClass, Lecture, InstituteEvent, SystemMessage, LeaveRequest, TimetableEntry, Subject, AttendanceRecord, InstituteSettings } from '../types';

interface VaultProps {
  users: User[];
  role: Role;
  user: User;
  certificates: Certificate[];
  payrolls: Payroll[];
  fees: FeeRecord[];
  assignments: Assignment[];
  onAddAssignment: (a: Assignment) => void;
  submissions: Submission[];
  onAddSubmission: (s: Submission) => void;
  liveClasses: LiveClass[];
  onAddLiveClass: (lc: LiveClass) => void;
  onUpdateLiveClass: (lc: LiveClass) => void;
  lectures: Lecture[];
  onAddLecture: (l: Lecture) => void;
  events: InstituteEvent[];
  messages: SystemMessage[];
  leaveRequests?: LeaveRequest[];
  onAddLeaveRequest?: (lr: LeaveRequest) => void;
  timetable: TimetableEntry[];
  subjects: Subject[];
  attendance: AttendanceRecord[];
  settings: InstituteSettings;
}

export const Vault: React.FC<VaultProps> = ({ 
  users, role, user, certificates, payrolls, fees, assignments, onAddAssignment, submissions, onAddSubmission,
  liveClasses, onAddLiveClass, onUpdateLiveClass, lectures, onAddLecture, events, messages,
  leaveRequests = [], onAddLeaveRequest, timetable, subjects, attendance, settings
}) => {
  const [activeTab, setActiveTab] = useState<'academic' | 'timetable' | 'finance' | 'calendar' | 'messages' | 'leaves'>('academic');
  const [viewingCert, setViewingCert] = useState<Certificate | null>(null);

  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  const [showLiveRequest, setShowLiveRequest] = useState(false);
  const [liveTitle, setLiveTitle] = useState('');
  const [liveLink, setLiveLink] = useState(''); 

  const todayStr = new Date().toISOString().split('T')[0];

  const handleDownloadPDF = () => {
    window.print();
  };

  const handleRequestLiveClass = () => {
    if (!liveTitle || !liveLink) return;
    onAddLiveClass({
      id: Date.now().toString(),
      teacherId: user.id,
      title: liveTitle,
      course: user.course || 'General',
      status: 'active',
      meetLink: liveLink
    });
    setShowLiveRequest(false);
    setLiveTitle('');
    alert("Live class session synchronized! 🚀");
  };

  const activeSubject = subjects.find(s => s.id === selectedSubjectId);
  const studentsInClassList = users.filter(u => {
    if (u.role !== 'student' || u.status === 'withdrawn') return false;
    if (activeSubject && u.course !== activeSubject.courseId) return false;
    return attendance.some(a => a.userId === u.id && a.type === 'gate' && a.date === todayStr);
  });

  const myTimetable = timetable.filter(t => t.courseId === user.course);
  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const myCertificates = certificates.filter(c => c.studentId === user.id);

  return (
    <div className="max-w-6xl w-full grid grid-cols-1 lg:grid-cols-12 gap-8">
      {/* Sidebar Navigation */}
      <div className="lg:col-span-3 space-y-4 print:hidden">
        <div className="bg-white p-6 rounded-[40px] shadow-sm border border-gray-100 space-y-2">
          {[
            { id: 'academic', label: 'Academic Hub', icon: '📚' },
            { id: 'timetable', label: 'Class Schedule', icon: '🗓️' },
            { id: 'calendar', label: 'Events', icon: '🗓️' },
            { id: 'finance', label: 'Finance', icon: '💰' },
            { id: 'leaves', label: 'Leaves', icon: '🍃' },
            { id: 'messages', label: 'Messages', icon: '📩' }
          ].map(t => (
            <button 
              key={t.id}
              onClick={() => setActiveTab(t.id as any)}
              className={`w-full flex items-center gap-3 px-6 py-4 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${activeTab === t.id ? 'bg-orange-500 text-white shadow-xl shadow-orange-100 -translate-y-1' : 'bg-gray-50 text-gray-500 hover:bg-gray-100'}`}
            >
              <span className="text-xl">{t.icon}</span>
              {t.label}
            </button>
          ))}
        </div>

        {(role === 'teacher' || role === 'staff') && (
           <div className="bg-white p-6 rounded-[40px] shadow-sm border border-orange-100">
             <div className="mb-4">
                <h4 className="text-[10px] font-black uppercase text-orange-500 tracking-widest mb-2 flex items-center gap-2">
                  <span className="w-2 h-2 bg-emerald-500 rounded-full animate-ping" />
                  Live Campus Presence
                </h4>
                <select 
                  className="w-full p-2 border rounded-xl text-[10px] font-black uppercase outline-none bg-gray-50"
                  value={selectedSubjectId}
                  onChange={e => setSelectedSubjectId(e.target.value)}
                >
                  <option value="">ALL STUDENTS ON CAMPUS</option>
                  {subjects.map(s => <option key={s.id} value={s.id}>{s.title} ({s.code})</option>)}
                </select>
             </div>
             <div className="space-y-3 max-h-80 overflow-y-auto no-scrollbar">
               {studentsInClassList.map(s => (
                 <div key={s.id} className="flex items-center gap-3 p-2 hover:bg-orange-50 rounded-xl transition-colors">
                    <img src={s.pic || `https://ui-avatars.com/api/?name=${s.name}`} className="w-8 h-8 rounded-lg object-cover" />
                    <div className="flex-1">
                      <p className="text-[11px] font-black text-gray-800">{s.name}</p>
                      <p className="text-[9px] text-emerald-600 font-bold uppercase tracking-tighter">
                        {s.rollNo} • {s.course}
                      </p>
                    </div>
                 </div>
               ))}
               {studentsInClassList.length === 0 && (
                 <p className="text-[10px] text-gray-400 italic text-center py-4">No students on campus.</p>
               )}
             </div>
           </div>
        )}
      </div>

      {/* Main Display Area */}
      <div className="lg:col-span-9 space-y-6">
        {activeTab === 'academic' && (
          <div className="space-y-6 animate-in slide-in-from-bottom-4">
            
            {/* ENHANCED CERTIFICATE MODAL */}
            {viewingCert && (
              <div className="fixed inset-0 z-[150] bg-black/80 backdrop-blur-xl flex items-center justify-center p-4">
                <div className="bg-white w-full max-w-4xl rounded-[40px] overflow-hidden shadow-2xl animate-in zoom-in-95 border-8 border-orange-50 relative print:border-0 print:shadow-none print:rounded-none">
                  
                  {/* Close/Print Controls (Hidden on Print) */}
                  <div className="absolute top-6 right-6 flex gap-4 print:hidden">
                    <button 
                      onClick={handleDownloadPDF} 
                      className="flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-2xl font-black text-xs uppercase shadow-xl hover:scale-105 transition-all"
                    >
                      📥 Download (PDF)
                    </button>
                    <button onClick={() => setViewingCert(null)} className="text-gray-400 hover:text-red-500 transition-colors p-2 bg-gray-100 rounded-full">
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                  </div>

                  {/* FORMAL CERTIFICATE UI */}
                  <div className="p-12 sm:p-20 text-center relative overflow-hidden bg-[url('https://www.transparenttextures.com/patterns/cream-paper.png')]">
                    {/* Decorative Borders */}
                    <div className="absolute inset-4 border-4 border-double border-orange-200 pointer-events-none" />
                    <div className="absolute inset-8 border border-orange-100 pointer-events-none" />
                    
                    {/* Header */}
                    <div className="relative z-10">
                      <div className="flex justify-center mb-8">
                        <div className="w-24 h-24 bg-orange-500 rounded-full flex items-center justify-center text-white font-black text-4xl shadow-xl">O</div>
                      </div>
                      <h4 className="text-2xl font-serif italic text-orange-600 mb-2">Orasoft Training Institute</h4>
                      <div className="h-px w-32 bg-orange-200 mx-auto mb-10" />
                      
                      <h1 className="text-5xl font-black text-blue-900 mb-8 uppercase tracking-widest">Certificate of Achievement</h1>
                      
                      <p className="text-lg text-gray-500 mb-10 font-serif">This certifies that</p>
                      
                      <h2 className="text-6xl font-black text-orange-500 mb-10 font-serif italic border-b-2 border-orange-100 inline-block px-10 pb-4">{user.name}</h2>
                      
                      <p className="text-xl text-gray-700 max-w-2xl mx-auto leading-relaxed font-serif mb-12">
                        Has successfully completed the prescribed course of study and practical requirements in
                        <br />
                        <span className="text-2xl font-black text-blue-900 block mt-4 uppercase">"{viewingCert.title}"</span>
                      </p>

                      <p className="text-gray-500 text-sm italic mb-16 max-w-xl mx-auto">
                        "{viewingCert.description || 'In recognition of outstanding dedication, academic excellence, and successful mastery of advanced technical modules.'}"
                      </p>
                      
                      {/* Footer / Signatures */}
                      <div className="grid grid-cols-3 items-end gap-8 pt-12">
                        <div className="text-center">
                          <div className="h-px bg-gray-300 w-full mb-2" />
                          <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Date of Issue</p>
                          <p className="font-bold text-gray-900 text-sm">{new Date(viewingCert.issueDate).toLocaleDateString()}</p>
                        </div>
                        <div className="flex justify-center relative">
                          <div className="w-24 h-24 border-4 border-orange-500 rounded-full flex items-center justify-center text-orange-500 font-black text-[10px] uppercase rotate-12 bg-white shadow-lg">
                            Official Seal
                          </div>
                        </div>
                        <div className="text-center">
                          <div className="h-px bg-gray-300 w-full mb-2" />
                          <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Director Signature</p>
                          <p className="font-serif italic text-blue-900 font-bold">Orasoft HQ</p>
                        </div>
                      </div>
                      
                      <p className="text-[8px] text-gray-400 uppercase tracking-widest mt-16">Certificate ID: {viewingCert.id} • Verify at orasoft.edu.pk/verify</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 print:hidden">
              {role === 'student' && (
                <section className="bg-white p-10 rounded-[50px] shadow-sm border col-span-2">
                   <h3 className="text-2xl font-black text-emerald-900 mb-6 flex items-center gap-3">
                     My Official Certifications 🎓
                   </h3>
                   <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {myCertificates.map(c => (
                        <div key={c.id} onClick={() => setViewingCert(c)} className="group cursor-pointer bg-white border border-emerald-100 p-6 rounded-[40px] hover:shadow-xl transition-all hover:-translate-y-1">
                           <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center text-2xl mb-4 group-hover:rotate-12 transition-transform">🎓</div>
                           <p className="font-black text-blue-900 mb-1 group-hover:text-emerald-600 transition-colors line-clamp-1">{c.title}</p>
                           <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{new Date(c.issueDate).toLocaleDateString()}</p>
                        </div>
                      ))}
                      {myCertificates.length === 0 && (
                        <div className="col-span-full py-20 text-center">
                          <p className="text-gray-400 font-bold uppercase tracking-widest text-[10px] italic">No certificates issued yet. Keep up the hard work!</p>
                        </div>
                      )}
                   </div>
                </section>
              )}

              <section className="bg-white p-10 rounded-[50px] shadow-sm border col-span-2">
                <div className="flex justify-between items-center mb-6">
                  <h3 className="text-2xl font-black text-blue-900">Live Campus Sessions 🚀</h3>
                  {role === 'teacher' && <button onClick={() => setShowLiveRequest(!showLiveRequest)} className="bg-blue-600 text-white px-6 py-2 rounded-2xl font-black text-[10px] uppercase shadow-lg">Schedule Session</button>}
                </div>

                {showLiveRequest && (
                  <div className="mb-8 p-8 bg-blue-50 rounded-[40px] border-2 border-dashed border-blue-200 space-y-4">
                    <p className="font-black text-blue-900 text-xs uppercase tracking-widest">Post Google Meet Link</p>
                    <input type="text" placeholder="Session Title" className="w-full p-4 border rounded-2xl" value={liveTitle} onChange={e => setLiveTitle(e.target.value)} />
                    <input type="text" placeholder="https://meet.google.com/..." className="w-full p-4 border rounded-2xl" value={liveLink} onChange={e => setLiveLink(e.target.value)} />
                    <button onClick={handleRequestLiveClass} className="w-full bg-blue-600 text-white py-4 rounded-2xl font-black uppercase text-xs">Synchronize Session</button>
                  </div>
                )}

                <div className="space-y-4">
                  {liveClasses.filter(lc => lc.status === 'active').map(lc => (
                    <div key={lc.id} className="p-8 bg-white border-2 border-blue-500 rounded-[40px] flex justify-between items-center shadow-2xl animate-pulse">
                      <div>
                        <p className="font-black text-blue-900 text-xl">{lc.title}</p>
                        <p className="text-xs text-blue-600 font-bold uppercase tracking-widest mt-1">Live Online via Google Meet</p>
                      </div>
                      <a href={lc.meetLink} target="_blank" className="px-10 py-4 bg-blue-600 text-white rounded-full font-black uppercase text-xs tracking-[0.2em] shadow-xl hover:scale-105 transition-all">JOIN NOW</a>
                    </div>
                  ))}
                  {liveClasses.filter(lc => lc.status === 'active').length === 0 && (
                    <p className="text-center text-gray-400 font-bold uppercase tracking-widest text-[10px]">No active live sessions.</p>
                  )}
                </div>
              </section>
            </div>
          </div>
        )}

        {activeTab === 'timetable' && (
          <div className="bg-white p-12 rounded-[60px] shadow-sm border animate-in slide-in-from-bottom-4">
             <h3 className="text-3xl font-black text-blue-900 mb-10 tracking-tighter">Your Class Schedule 🗓️</h3>
             <div className="space-y-4">
               {days.map(day => {
                 const entries = myTimetable.filter(t => t.day === day);
                 return (entries.length > 0 ? (
                   <div key={day} className="flex gap-6 items-start">
                     <div className="w-32 py-4 bg-gray-100 rounded-3xl text-center font-black text-xs uppercase text-gray-500 tracking-widest">{day}</div>
                     <div className="flex-1 flex flex-wrap gap-4">
                       {entries.map(e => {
                         const sub = subjects.find(s => s.id === e.subjectId);
                         return (
                           <div key={e.id} className="px-8 py-5 bg-blue-50 border-2 border-blue-100 rounded-[32px] shadow-sm hover:scale-105 transition-transform">
                              <p className="font-black text-blue-900">{sub?.title}</p>
                              <p className="text-[10px] font-bold text-blue-500 uppercase">{e.startTime} - {e.endTime}</p>
                           </div>
                         );
                       })}
                     </div>
                   </div>
                 ) : null);
               })}
             </div>
          </div>
        )}

        {activeTab === 'finance' && (
          <div className="bg-white p-12 rounded-[60px] shadow-sm border animate-in slide-in-from-bottom-4">
             <div className="flex justify-between items-center mb-10">
                <h3 className="text-3xl font-black text-emerald-900 tracking-tighter">Personal Ledger 💰</h3>
                {role === 'student' && (
                  <div className="bg-orange-50 px-6 py-4 rounded-3xl border border-orange-100">
                    <p className="text-[10px] font-black text-orange-500 uppercase tracking-widest mb-1">Online Payment Info</p>
                    <p className="text-sm font-black text-orange-900">EasyPaisa/JazzCash: {settings.paymentNumber}</p>
                  </div>
                )}
             </div>
             <div className="grid gap-4">
               {role === 'student' ? fees.filter(f => f.studentId === user.id).map(f => (
                 <div key={f.id} className="p-8 bg-gray-50 rounded-[40px] flex justify-between items-center shadow-sm">
                   <div><p className="text-2xl font-black text-gray-900">PKR {f.amount.toLocaleString()}</p><p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Course Fee: {f.month}</p></div>
                   <span className={`px-6 py-2 rounded-full font-black text-xs uppercase tracking-widest ${f.status === 'paid' ? 'bg-emerald-500 text-white' : 'bg-orange-100 text-orange-600'}`}>{f.status}</span>
                 </div>
               )) : payrolls.filter(p => p.userId === user.id).map(p => (
                 <div key={p.id} className="p-8 bg-gray-50 rounded-[40px] flex justify-between items-center shadow-sm">
                   <div><p className="text-2xl font-black text-gray-900">PKR {p.amount.toLocaleString()}</p><p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Monthly Salary: {p.month}</p></div>
                   <span className={`px-6 py-2 rounded-full font-black text-xs uppercase tracking-widest bg-emerald-500 text-white`}>{p.status}</span>
                 </div>
               ))}
               {(role === 'student' ? fees.filter(f => f.studentId === user.id) : payrolls.filter(p => p.userId === user.id)).length === 0 && (
                 <p className="text-center text-gray-400 font-bold py-20 uppercase tracking-widest">No financial records found.</p>
               )}
             </div>
          </div>
        )}

        {activeTab === 'messages' && (
           <div className="bg-white p-12 rounded-[60px] shadow-sm border animate-in slide-in-from-bottom-4">
             <h3 className="text-3xl font-black text-blue-900 mb-10 tracking-tighter">Campus Broadcasts 📩</h3>
             <div className="space-y-4">
                {messages.length > 0 ? messages.map(m => (
                  <div key={m.id} className="p-8 bg-blue-50/50 rounded-[40px] border border-blue-100 flex items-start gap-6">
                    <div className="w-12 h-12 bg-blue-500 rounded-2xl flex items-center justify-center text-white text-2xl shadow-lg">📢</div>
                    <div><p className="text-gray-800 font-bold leading-relaxed">{m.content}</p><p className="text-[10px] font-black text-blue-400 uppercase tracking-widest mt-4">{new Date(m.timestamp).toLocaleString()}</p></div>
                  </div>
                )) : (
                  <p className="text-center text-gray-400 font-bold py-20 uppercase tracking-widest">No broadcasts.</p>
                )}
             </div>
           </div>
        )}
      </div>
    </div>
  );
};
