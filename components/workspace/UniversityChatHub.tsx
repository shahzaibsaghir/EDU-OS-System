import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Download,
  ExternalLink,
  FileText,
  Hash,
  Image as ImageIcon,
  Megaphone,
  MessageSquare,
  Paperclip,
  Plus,
  RefreshCw,
  Send,
  Users,
  X,
} from 'lucide-react';
import {
  Course,
  Department,
  Faculty,
  GoogleWorkspaceTenantConfig,
  UniversityChatAttachment,
  UniversityChatChannel,
  UniversityChatChannelType,
  UniversityChatMessage,
  User,
  WorkspaceSyncLog,
} from '../../types';
import {
  createGoogleChatSpace,
  GoogleChatMessage,
  GoogleChatSpace,
  listGoogleChatMessages,
  listGoogleChatSpaces,
  sendGoogleChatMessage,
} from '../../services/googleWorkspaceApis';
import { getWorkspaceAccessToken } from '../../services/googleWorkspaceAuth';
import { ConfirmMutationModal, ConfirmMutationRequest } from './ConfirmMutationModal';
import { WorkspaceConnectBanner } from './WorkspaceConnectBanner';

interface UniversityChatHubProps {
  institutionId: string;
  institutionName: string;
  currentUser: User;
  users: User[];
  courses: Course[];
  faculties: Faculty[];
  departments: Department[];
  channels: UniversityChatChannel[];
  messages: UniversityChatMessage[];
  workspaceConfig: GoogleWorkspaceTenantConfig;
  onCreateChannel: (channel: UniversityChatChannel) => void;
  onSendMessage: (msg: UniversityChatMessage) => void;
  onLinkChannelGoogleSpace: (channelId: string, spaceName: string) => void;
  onAppendSyncLog: (log: Omit<WorkspaceSyncLog, 'id' | 'timestamp'>) => void;
  onWorkspaceConnected: (email: string) => void;
  onWorkspaceDisconnected: () => void;
}

const GROUP_LABELS: { type: UniversityChatChannelType; label: string }[] = [
  { type: 'announcement', label: 'Administrative Announcements' },
  { type: 'department', label: 'Department Channels' },
  { type: 'faculty', label: 'Faculty Channels' },
  { type: 'class_group', label: 'Class Group Chats' },
  { type: 'academic_group', label: 'Academic Discussion Groups' },
  { type: 'direct', label: 'Student ↔ Teacher DMs' },
];

export const UniversityChatHub: React.FC<UniversityChatHubProps> = ({
  institutionId,
  institutionName,
  currentUser,
  users,
  courses,
  faculties,
  departments,
  channels,
  messages,
  workspaceConfig,
  onCreateChannel,
  onSendMessage,
  onLinkChannelGoogleSpace,
  onAppendSyncLog,
  onWorkspaceConnected,
  onWorkspaceDisconnected,
}) => {
  const [selectedChannelId, setSelectedChannelId] = useState<string>(
    channels[0]?.id || ''
  );
  const [draftText, setDraftText] = useState('');
  const [pendingAttachments, setPendingAttachments] = useState<UniversityChatAttachment[]>([]);
  const [showNewChannel, setShowNewChannel] = useState(false);

  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<UniversityChatChannelType>('class_group');
  const [newCourseId, setNewCourseId] = useState('');
  const [newDeptId, setNewDeptId] = useState('');
  const [newFacultyId, setNewFacultyId] = useState('');
  const [newDesc, setNewDesc] = useState('');

  // Google Chat bridge state
  const [googleSpaces, setGoogleSpaces] = useState<GoogleChatSpace[]>([]);
  const [activeGoogleSpace, setActiveGoogleSpace] = useState<GoogleChatSpace | null>(null);
  const [googleMessages, setGoogleMessages] = useState<GoogleChatMessage[]>([]);
  const [googleSpaceDraft, setGoogleSpaceDraft] = useState('');
  const [chatAppSetupUrl, setChatAppSetupUrl] = useState<string | null>(null);
  const [googleChatError, setGoogleChatError] = useState<string | null>(null);
  const [alsoMirrorToGoogleSpace, setAlsoMirrorToGoogleSpace] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmReq, setConfirmReq] = useState<ConfirmMutationRequest | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeChannel = useMemo(
    () => channels.find((c) => c.id === selectedChannelId) || channels[0] || null,
    [channels, selectedChannelId]
  );

  const channelMessages = useMemo(() => {
    if (!activeChannel) return [];
    return messages
      .filter((m) => m.channelId === activeChannel.id)
      .sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  }, [activeChannel, messages]);

  const canCreateChannels =
    currentUser.role === 'admin' ||
    currentUser.role === 'teacher' ||
    currentUser.role === 'staff';

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    (Array.from(files) as File[]).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        if (!result) return;
        const isImg = file.type.startsWith('image/');
        const isDoc =
          file.type.includes('pdf') ||
          file.type.includes('word') ||
          file.type.includes('text') ||
          /\.(pdf|doc|docx|txt|csv|xlsx)$/i.test(file.name);
        const kb = Math.max(1, Math.round(file.size / 1024));
        setPendingAttachments((prev) => [
          ...prev,
          {
            id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: file.name,
            fileType: isImg ? 'image' : isDoc ? 'document' : 'file',
            dataUrlOrLink: result,
            sizeLabel: kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`,
          },
        ]);
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const handleSendLocalMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChannel) return;
    if (!draftText.trim() && pendingAttachments.length === 0) return;

    const cleanText = draftText.trim();
    const token = getWorkspaceAccessToken(institutionId);

    if (alsoMirrorToGoogleSpace && activeChannel.googleChatSpaceName && token && cleanText) {
      setConfirmReq({
        title: 'Send Message & Mirror to Google Chat',
        description: `Send this message to "${activeChannel.name}" and post it to Google Chat space "${activeChannel.googleChatSpaceName}"?`,
        affectedSummary: `Message: ${cleanText.slice(0, 120)}`,
        confirmLabel: 'Send to Both',
        onConfirm: async () => {
          setBusy(true);
          const res = await sendGoogleChatMessage(
            token,
            activeChannel.googleChatSpaceName!,
            `[${currentUser.name} · ${currentUser.role.toUpperCase()}] ${cleanText}`
          );
          setBusy(false);
          setConfirmReq(null);
          if (!res.ok) {
            setGoogleChatError(res.error);
            if (res.needsChatAppConfig && res.consoleSetupUrl) {
              setChatAppSetupUrl(res.consoleSetupUrl);
            }
          } else {
            onAppendSyncLog({
              service: 'chat',
              summary: `Posted to ${activeChannel.name}`,
              status: 'synced',
            });
          }
          onSendMessage({
            id: `msg-${Date.now()}`,
            institutionId,
            channelId: activeChannel.id,
            senderId: currentUser.id,
            senderName: currentUser.name,
            senderRole: currentUser.role,
            text: cleanText,
            attachments: pendingAttachments.length > 0 ? pendingAttachments : undefined,
            timestamp: new Date().toISOString(),
            syncedToGoogleChat: res.ok,
          });
          setDraftText('');
          setPendingAttachments([]);
        },
      });
      return;
    }

    onSendMessage({
      id: `msg-${Date.now()}`,
      institutionId,
      channelId: activeChannel.id,
      senderId: currentUser.id,
      senderName: currentUser.name,
      senderRole: currentUser.role,
      text: cleanText,
      attachments: pendingAttachments.length > 0 ? pendingAttachments : undefined,
      timestamp: new Date().toISOString(),
    });
    setDraftText('');
    setPendingAttachments([]);
  };

  const handleCreateChannelSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const created: UniversityChatChannel = {
      id: `ch-${Date.now()}`,
      institutionId,
      name: newName.trim(),
      type: newType,
      courseId: newCourseId || undefined,
      departmentId: newDeptId || undefined,
      facultyId: newFacultyId || undefined,
      description: newDesc.trim() || undefined,
    };
    onCreateChannel(created);
    setSelectedChannelId(created.id);
    setNewName('');
    setNewDesc('');
    setShowNewChannel(false);
  };

  const handleLoadGoogleSpaces = async () => {
    setGoogleChatError(null);
    setChatAppSetupUrl(null);
    const token = getWorkspaceAccessToken(institutionId);
    if (!token) {
      setGoogleChatError('Connect a Google Workspace institutional account above first.');
      return;
    }
    setBusy(true);
    const res = await listGoogleChatSpaces(token);
    setBusy(false);
    if (!res.ok) {
      setGoogleChatError(res.error);
      if (res.needsChatAppConfig && res.consoleSetupUrl) {
        setChatAppSetupUrl(res.consoleSetupUrl);
      }
      return;
    }
    setGoogleSpaces(res.data);
    if (res.data.length > 0 && !activeGoogleSpace) {
      setActiveGoogleSpace(res.data[0]);
      const msgs = await listGoogleChatMessages(token, res.data[0].name);
      if (msgs.ok) setGoogleMessages(msgs.data);
    }
  };

  const handleSelectGoogleSpace = async (space: GoogleChatSpace) => {
    setActiveGoogleSpace(space);
    const token = getWorkspaceAccessToken(institutionId);
    if (!token) return;
    setBusy(true);
    const msgs = await listGoogleChatMessages(token, space.name);
    setBusy(false);
    if (msgs.ok) {
      setGoogleMessages(msgs.data);
    } else {
      setGoogleChatError(msgs.error);
      if (msgs.needsChatAppConfig && msgs.consoleSetupUrl) {
        setChatAppSetupUrl(msgs.consoleSetupUrl);
      }
    }
  };

  const requestCreateGoogleSpace = () => {
    const token = getWorkspaceAccessToken(institutionId);
    if (!token) {
      setGoogleChatError('Connect Google Workspace first to create a Google Chat Space.');
      return;
    }
    const label = activeChannel ? activeChannel.name : `${institutionName} Academic Space`;
    setConfirmReq({
      title: 'Create Google Chat Space',
      description: `Create a live Google Chat Space named "${label}" and link it to this EduOS channel?`,
      affectedSummary: `Space Display Name: ${label}`,
      confirmLabel: 'Create Google Space',
      onConfirm: async () => {
        setBusy(true);
        const res = await createGoogleChatSpace(token, label);
        setBusy(false);
        setConfirmReq(null);
        if (!res.ok) {
          setGoogleChatError(res.error);
          if (res.needsChatAppConfig && res.consoleSetupUrl) {
            setChatAppSetupUrl(res.consoleSetupUrl);
          }
          return;
        }
        setGoogleSpaces((prev) => [res.data, ...prev]);
        setActiveGoogleSpace(res.data);
        if (activeChannel) {
          onLinkChannelGoogleSpace(activeChannel.id, res.data.name);
        }
        onAppendSyncLog({
          service: 'chat',
          summary: `Created Google Chat space "${label}"`,
          status: 'synced',
        });
      },
    });
  };

  const requestSendGoogleSpaceMessage = () => {
    if (!activeGoogleSpace || !googleSpaceDraft.trim()) return;
    const token = getWorkspaceAccessToken(institutionId);
    if (!token) return;
    const text = googleSpaceDraft.trim();
    setConfirmReq({
      title: 'Post Message to Google Chat Space',
      description: `Send message to Google Chat Space "${activeGoogleSpace.displayName || activeGoogleSpace.name}"?`,
      affectedSummary: text,
      confirmLabel: 'Send Message',
      onConfirm: async () => {
        setBusy(true);
        const res = await sendGoogleChatMessage(token, activeGoogleSpace.name, text);
        setBusy(false);
        setConfirmReq(null);
        if (!res.ok) {
          setGoogleChatError(res.error);
          return;
        }
        setGoogleMessages((prev) => [...prev, res.data]);
        setGoogleSpaceDraft('');
        onAppendSyncLog({
          service: 'chat',
          summary: `Sent message to ${activeGoogleSpace.displayName || 'Google Space'}`,
          status: 'synced',
        });
      },
    });
  };

  const staffAndStudentsCount = users.filter(
    (u) => u.role === 'student' || u.role === 'teacher' || u.role === 'admin'
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            University Chat &amp; Google Chat Spaces
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Institutional channels for departments, faculties, class cohorts, announcements,
            direct teacher-student help, and document/image sharing.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleLoadGoogleSpaces}
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
            Load Google Spaces
          </button>
          {canCreateChannels && (
            <button
              type="button"
              onClick={() => setShowNewChannel((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              New Channel
            </button>
          )}
        </div>
      </div>

      <WorkspaceConnectBanner
        institutionId={institutionId}
        institutionName={institutionName}
        config={workspaceConfig}
        canManageConnection={currentUser.role === 'admin' || currentUser.role === 'teacher'}
        compact
        onConnected={onWorkspaceConnected}
        onDisconnected={onWorkspaceDisconnected}
      />

      {googleChatError && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl space-y-2">
          <div className="flex items-start gap-2.5 text-xs text-amber-900">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold">Google Chat API Notice</p>
              <p>{googleChatError}</p>
              <p className="text-amber-800">
                Note: Google Chat API requires a Google Workspace domain account (not consumer
                @gmail.com) and an initialized Chat App configuration in Google Cloud Console.
                EduOS internal University Chat remains 100% active below.
              </p>
              {chatAppSetupUrl && (
                <a
                  href={chatAppSetupUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold text-slate-900 underline pt-1"
                >
                  Open Google Chat API Configuration in Cloud Console
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {showNewChannel && canCreateChannels && (
        <form
          onSubmit={handleCreateChannelSubmit}
          className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 md:grid-cols-5 gap-3 items-end"
        >
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Channel Name
            </label>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. CS-204 Algorithms Cohort"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Type</label>
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value as UniversityChatChannelType)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white"
            >
              {GROUP_LABELS.map((g) => (
                <option key={g.type} value={g.type}>
                  {g.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Department / Course
            </label>
            <select
              value={newDeptId || newCourseId}
              onChange={(e) => {
                const val = e.target.value;
                if (departments.some((d) => d.id === val)) {
                  setNewDeptId(val);
                  setNewCourseId('');
                } else {
                  setNewCourseId(val);
                  setNewDeptId('');
                }
              }}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white"
            >
              <option value="">Campus-wide</option>
              {faculties.map((f) => (
                <option key={f.id} value={f.id} onClick={() => setNewFacultyId(f.id)}>
                  Faculty: {f.name}
                </option>
              ))}
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  Dept: {d.name}
                </option>
              ))}
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  Course: {c.code}
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold whitespace-nowrap"
            >
              Create
            </button>
            <button
              type="button"
              onClick={() => setShowNewChannel(false)}
              className="px-3 py-2 border border-slate-200 rounded-lg text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Sidebar: Categorized Channels */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-4 space-y-4 max-h-[600px] overflow-y-auto">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Institutional Channels
            </span>
            <span className="text-[11px] font-mono text-slate-500">
              {staffAndStudentsCount} members
            </span>
          </div>

          {GROUP_LABELS.map((group) => {
            const list = channels.filter((c) => c.type === group.type);
            if (list.length === 0) return null;
            return (
              <div key={group.type} className="space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-2">
                  {group.label}
                </p>
                {list.map((ch) => {
                  const isActive = activeChannel?.id === ch.id;
                  const count = messages.filter((m) => m.channelId === ch.id).length;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => setSelectedChannelId(ch.id)}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left text-xs transition-colors ${
                        isActive
                          ? 'bg-slate-900 text-white font-semibold'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        {ch.type === 'announcement' ? (
                          <Megaphone className="w-3.5 h-3.5 shrink-0" />
                        ) : ch.type === 'direct' ? (
                          <Users className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <Hash className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span className="truncate">{ch.name}</span>
                      </span>
                      <span
                        className={`text-[10px] font-mono tabular-nums shrink-0 ${
                          isActive ? 'text-slate-300' : 'text-slate-400'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            );
          })}

          {googleSpaces.length > 0 && (
            <div className="pt-3 border-t border-slate-200 space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 px-2">
                Live Google Chat Spaces
              </p>
              {googleSpaces.map((sp) => (
                <button
                  key={sp.name}
                  type="button"
                  onClick={() => handleSelectGoogleSpace(sp)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs text-left ${
                    activeGoogleSpace?.name === sp.name
                      ? 'bg-emerald-50 border border-emerald-200 text-emerald-900 font-semibold'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="truncate">{sp.displayName || sp.name}</span>
                  <span className="text-[10px] font-mono text-emerald-700">Google</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Message Thread */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl flex flex-col h-[600px] overflow-hidden">
          {activeChannel ? (
            <>
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900 truncate">
                      {activeChannel.name}
                    </h3>
                    {activeChannel.googleChatSpaceName && (
                      <span className="px-2 py-0.5 bg-emerald-50 border border-emerald-200 rounded text-[10px] font-mono text-emerald-700">
                        Google Space Linked
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 truncate">
                    {activeChannel.description || 'Institutional discussion thread'}
                  </p>
                </div>

                {!activeChannel.googleChatSpaceName && canCreateChannels && (
                  <button
                    type="button"
                    onClick={requestCreateGoogleSpace}
                    className="px-3 py-1.5 border border-slate-200 hover:bg-slate-50 rounded-lg text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0"
                  >
                    Provision Google Space
                  </button>
                )}
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-slate-50/40">
                {channelMessages.map((m) => {
                  const isSelf = m.senderId === currentUser.id;
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${isSelf ? 'items-end' : 'items-start'}`}
                    >
                      <div className="flex items-center gap-2 mb-1 text-[11px] text-slate-500">
                        <span className="font-semibold text-slate-800">{m.senderName}</span>
                        <span className="uppercase font-mono text-[10px] text-slate-400">
                          {m.senderRole}
                        </span>
                        <span className="font-mono">
                          {new Date(m.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <div
                        className={`max-w-[82%] rounded-xl px-4 py-2.5 text-xs leading-relaxed border ${
                          isSelf
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-800 border-slate-200'
                        }`}
                      >
                        {m.text && <p className="whitespace-pre-wrap">{m.text}</p>}

                        {m.attachments && m.attachments.length > 0 && (
                          <div className="mt-2 space-y-2">
                            {m.attachments.map((att) =>
                              att.fileType === 'image' ? (
                                <div key={att.id} className="space-y-1">
                                  <img
                                    src={att.dataUrlOrLink}
                                    alt={att.name}
                                    className="max-h-48 rounded-lg border border-slate-200 object-cover"
                                  />
                                  <p className="text-[10px] opacity-80 font-mono">{att.name}</p>
                                </div>
                              ) : (
                                <a
                                  key={att.id}
                                  href={att.dataUrlOrLink}
                                  download={att.name}
                                  className={`flex items-center justify-between gap-3 px-3 py-2 rounded-lg border text-xs ${
                                    isSelf
                                      ? 'bg-slate-800 border-slate-700 text-white'
                                      : 'bg-slate-50 border-slate-200 text-slate-800'
                                  }`}
                                >
                                  <span className="flex items-center gap-2 min-w-0">
                                    <FileText className="w-3.5 h-3.5 shrink-0" />
                                    <span className="truncate font-medium">{att.name}</span>
                                    {att.sizeLabel && (
                                      <span className="text-[10px] font-mono opacity-75">
                                        {att.sizeLabel}
                                      </span>
                                    )}
                                  </span>
                                  <Download className="w-3.5 h-3.5 shrink-0" />
                                </a>
                              )
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
                {channelMessages.length === 0 && (
                  <div className="h-full flex flex-col items-center justify-center text-slate-400 text-xs">
                    <MessageSquare className="w-7 h-7 mb-2 text-slate-300" />
                    No messages yet in {activeChannel.name}. Start the discussion below.
                  </div>
                )}
              </div>

              {/* Composer */}
              <form
                onSubmit={handleSendLocalMessage}
                className="p-3.5 border-t border-slate-200 bg-white space-y-2.5"
              >
                {pendingAttachments.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {pendingAttachments.map((att) => (
                      <div
                        key={att.id}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-100 border border-slate-200 rounded-md text-xs text-slate-700"
                      >
                        {att.fileType === 'image' ? (
                          <ImageIcon className="w-3.5 h-3.5" />
                        ) : (
                          <FileText className="w-3.5 h-3.5" />
                        )}
                        <span className="max-w-[150px] truncate">{att.name}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingAttachments((p) => p.filter((x) => x.id !== att.id))
                          }
                          className="text-slate-500 hover:text-slate-900"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept="image/*,.pdf,.doc,.docx,.txt,.csv,.xlsx"
                    onChange={handleFilePick}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    title="Attach image or document"
                    className="p-2.5 border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50 shrink-0"
                  >
                    <Paperclip className="w-4 h-4" />
                  </button>
                  <input
                    type="text"
                    value={draftText}
                    onChange={(e) => setDraftText(e.target.value)}
                    placeholder={`Message #${activeChannel.name}...`}
                    className="flex-1 min-w-0 px-3.5 py-2 border border-slate-200 rounded-lg text-xs"
                  />
                  {activeChannel.googleChatSpaceName && (
                    <label className="hidden sm:flex items-center gap-1.5 text-[11px] font-medium text-slate-600 cursor-pointer whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={alsoMirrorToGoogleSpace}
                        onChange={(e) => setAlsoMirrorToGoogleSpace(e.target.checked)}
                      />
                      Mirror Google Chat
                    </label>
                  )}
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Send
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-xs text-slate-500">
              Select or create a channel to start communicating.
            </div>
          )}
        </div>
      </div>

      {/* Live Google Chat Space Direct Thread (when workspace spaces loaded) */}
      {activeGoogleSpace && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              Google Chat Space: {activeGoogleSpace.displayName || activeGoogleSpace.name}
            </h3>
            <span className="text-xs font-mono text-slate-500">
              {googleMessages.length} messages
            </span>
          </div>
          <div className="max-h-48 overflow-y-auto space-y-2 border border-slate-100 rounded-lg p-3 bg-slate-50">
            {googleMessages.map((gm) => (
              <div key={gm.name} className="text-xs text-slate-800">
                <span className="font-semibold text-slate-900 mr-2">
                  {gm.sender?.displayName || 'Workspace Member'}:
                </span>
                <span>{gm.text}</span>
              </div>
            ))}
            {googleMessages.length === 0 && (
              <p className="text-xs text-slate-500">No messages in this Google Chat space.</p>
            )}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={googleSpaceDraft}
              onChange={(e) => setGoogleSpaceDraft(e.target.value)}
              placeholder="Write directly to Google Chat Space..."
              className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-xs"
            />
            <button
              type="button"
              onClick={requestSendGoogleSpaceMessage}
              disabled={busy}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold whitespace-nowrap shrink-0"
            >
              Send to Google Space
            </button>
          </div>
        </div>
      )}

      <ConfirmMutationModal
        request={confirmReq}
        busy={busy}
        onClose={() => setConfirmReq(null)}
      />
    </div>
  );
};
