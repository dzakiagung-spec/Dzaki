import React, { useEffect, useMemo, useState } from 'react';
import {
  CounselingCase,
  CounselingChannel,
  CounselingMessage,
  StaffContact,
  Student,
  UserProfile,
  UserRole,
} from '../types/sipena';
import {
  createConsultationNotification,
  saveCounselingCase,
  sendCounselingMessage,
  subscribeCaseMessages,
  updateOwnProfileContact,
} from '../services/firestoreService';
import { buildWhatsAppUrl, formatWhatsappDisplay } from '../utils/whatsapp';
import {
  BellRing,
  Lock,
  MessageCircle,
  PhoneCall,
  Plus,
  Save,
  Send,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';

interface CounselingPageProps {
  cases: CounselingCase[];
  student: Student | null;
  staffContacts: StaffContact[];
  currentUser: UserProfile;
  activeRole: UserRole;
  currentUid: string;
  currentName: string;
  isBootstrappedSuperAdmin: boolean;
  onUnlockRingtone?: () => void;
}

const CHANNEL_META: Record<
  CounselingChannel,
  {
    title: string;
    shortLabel: string;
    desc: string;
    privacyNote: string;
  }
> = {
  GURU_BK: {
    title: 'Konsultasi Privat Guru BK',
    shortLabel: 'Guru BK (Privat)',
    desc: 'Saluran rahasia Siswa & Guru BK. Saat siswa mengirim konsultasi, gawai Guru BK berdering & Wali Kelas / Guru Wali mendapat pemberitahuan pengajuan (isi pesan tetap rahasia).',
    privacyNote:
      'Terisolasi ketat: isi topik dan percakapan BK hanya dapat dibuka Siswa bersangkutan, Guru BK, dan Super Admin (tidak pernah terlihat oleh Wali Kelas / Guru Wali).',
  },
  WALI_KELAS: {
    title: 'Konsultasi Wali Kelas',
    shortLabel: 'Wali Kelas',
    desc: 'Konsultasi pendampingan kelas, kehadiran, administrasi rapor, dan koordinasi perkembangan bersama Wali Kelas rombel.',
    privacyNote:
      'Hanya dapat dilihat oleh Siswa bersangkutan, Wali Kelas rombel terkait, dan Super Admin (atau Orang Tua jika diizinkan).',
  },
  GURU_WALI: {
    title: 'Konsultasi Guru Wali',
    shortLabel: 'Guru Wali',
    desc: 'Konsultasi pembinaan akademik, karakter, dan arahan belajar bersama Guru Wali pendamping siswa.',
    privacyNote:
      'Hanya dapat dilihat oleh Siswa bersangkutan, Guru Wali pendamping, dan Super Admin (atau Orang Tua jika diizinkan).',
  },
};

export const CounselingPage: React.FC<CounselingPageProps> = ({
  cases,
  student,
  staffContacts,
  currentUser,
  activeRole,
  currentUid,
  currentName,
  isBootstrappedSuperAdmin,
  onUnlockRingtone,
}) => {
  const allowedChannels: CounselingChannel[] = useMemo(() => {
    if (activeRole === 'GURU_BK') return ['GURU_BK'];
    if (activeRole === 'WALI_KELAS') return ['WALI_KELAS'];
    if (activeRole === 'GURU_WALI') return ['GURU_WALI'];
    return ['GURU_BK', 'WALI_KELAS', 'GURU_WALI'];
  }, [activeRole]);

  const [selectedChannel, setSelectedChannel] = useState<CounselingChannel>(allowedChannels[0] || 'GURU_BK');
  const [selectedCaseId, setSelectedCaseId] = useState<string>('');
  const [messages, setMessages] = useState<CounselingMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [showNewCase, setShowNewCase] = useState(false);
  const [topic, setTopic] = useState('');
  const [urgency, setUrgency] = useState<'NORMAL' | 'URGENT' | 'DARURAT'>('NORMAL');
  const [parentVisible, setParentVisible] = useState(false);

  const [myWhatsappInput, setMyWhatsappInput] = useState(currentUser.whatsappNumber || '');
  const [contactSavedMsg, setContactSavedMsg] = useState<string | null>(null);
  const [caseStatusMsg, setCaseStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!allowedChannels.includes(selectedChannel)) {
      setSelectedChannel(allowedChannels[0] || 'GURU_BK');
    }
  }, [allowedChannels, selectedChannel]);

  useEffect(() => {
    setMyWhatsappInput(currentUser.whatsappNumber || '');
  }, [currentUser.whatsappNumber]);

  const channelCases = useMemo(() => {
    return cases.filter((c) => {
      const cChannel: CounselingChannel = c.channel || 'GURU_BK';
      if (cChannel !== selectedChannel) return false;
      if ((activeRole === 'WALI_KELAS' || activeRole === 'GURU_WALI') && currentUser.assignedClasses.length > 0) {
        return currentUser.assignedClasses.includes(c.classSection);
      }
      return true;
    });
  }, [cases, selectedChannel, activeRole, currentUser.assignedClasses]);

  const selectedCase = channelCases.find((c) => c.id === selectedCaseId) || channelCases[0] || null;
  const canManageStatus = ['SUPER_ADMIN', 'GURU_BK', 'WALI_KELAS', 'GURU_WALI'].includes(activeRole);

  useEffect(() => {
    if (!selectedCase) {
      setMessages([]);
      return;
    }
    const unsub = subscribeCaseMessages(
      selectedCase.id,
      currentUid,
      isBootstrappedSuperAdmin,
      setMessages
    );
    return () => unsub();
  }, [selectedCase?.id, currentUid, isBootstrappedSuperAdmin]);

  const handleSaveOwnWhatsapp = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateOwnProfileContact(
      currentUid,
      { displayName: currentName, whatsappNumber: myWhatsappInput },
      currentUser
    );
    setContactSavedMsg('Nomor WhatsApp Anda berhasil disimpan & dibagikan ke direktori kontak konsultasi.');
  };

  const handleCreateCase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!student || !topic.trim()) return;
    onUnlockRingtone?.();

    const id = `case_${student.id}_${Date.now()}`;
    const superAdminUids = staffContacts
      .filter((s) => s.role === 'SUPER_ADMIN')
      .map((s) => s.uid);

    let channelStaffUids: string[] = [];
    if (selectedChannel === 'GURU_BK') {
      channelStaffUids = staffContacts
        .filter((s) => s.role === 'GURU_BK')
        .map((s) => s.uid);
    } else if (selectedChannel === 'WALI_KELAS') {
      const matched = staffContacts.filter(
        (s) =>
          s.role === 'WALI_KELAS' &&
          (s.assignedClasses.length === 0 || s.assignedClasses.includes(student.classSection))
      );
      channelStaffUids = matched.map((s) => s.uid);
    } else {
      const matched = staffContacts.filter(
        (s) =>
          s.role === 'GURU_WALI' &&
          (s.assignedClasses.length === 0 || s.assignedClasses.includes(student.classSection))
      );
      channelStaffUids = matched.map((s) => s.uid);
    }

    const authUids = Array.from(
      new Set([currentUid, student.ownerUid, ...channelStaffUids, ...superAdminUids].filter(Boolean))
    ).slice(0, 20);

    await saveCounselingCase({
      id,
      studentId: student.id,
      studentName: student.name,
      classSection: student.classSection,
      channel: selectedChannel,
      topic: topic.trim(),
      urgency,
      status: 'OPEN',
      parentVisible,
      studentUid: student.ownerUid,
      bkUid: activeRole === 'GURU_BK' && selectedChannel === 'GURU_BK' ? currentUid : '',
      authorizedUids: authUids,
    });

    await createConsultationNotification({
      caseId: id,
      channel: selectedChannel,
      studentId: student.id,
      studentName: student.name,
      classSection: student.classSection,
      urgency,
      studentUid: student.ownerUid,
      staffContacts,
    });

    setTopic('');
    setShowNewCase(false);
    setSelectedCaseId(id);
    setCaseStatusMsg(
      selectedChannel === 'GURU_BK'
        ? 'Sesi konsultasi BK privat dibuka. Notifikasi dering telah dikirim ke Guru BK dan pemberitahuan pengajuan dikirim ke Wali Kelas & Guru Wali (isi topik tetap rahasia).'
        : `Sesi ${CHANNEL_META[selectedChannel].title} berhasil dibuka dan notifikasi dikirim.`
    );
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCase || !newMessage.trim()) return;
    await sendCounselingMessage({
      id: `msg_${Date.now()}`,
      caseId: selectedCase.id,
      senderUid: currentUid,
      senderRole: activeRole,
      senderName: currentName,
      body: newMessage.trim(),
      authorizedUids: selectedCase.authorizedUids,
    });
    setNewMessage('');
  };

  const handleUpdateStatus = async (status: CounselingCase['status']) => {
    if (!selectedCase || !canManageStatus) return;
    await saveCounselingCase({
      ...selectedCase,
      channel: selectedCase.channel || selectedChannel,
      status,
      bkUid: selectedCase.bkUid || currentUid,
    });
  };

  const isStudentOrParentView = activeRole === 'SISWA' || activeRole === 'ORANG_TUA';
  const relevantStaffContacts = useMemo(() => {
    const targetCls = student?.classSection || '';
    return staffContacts.filter((s) => {
      if (s.role === 'GURU_BK') return true;
      if (s.role === 'WALI_KELAS' || s.role === 'GURU_WALI') {
        return !targetCls || s.assignedClasses.length === 0 || s.assignedClasses.includes(targetCls);
      }
      return s.role === 'SUPER_ADMIN' && Boolean(s.whatsappNumber);
    });
  }, [staffContacts, student?.classSection]);

  const studentWaUrl = student
    ? buildWhatsAppUrl(
        student.whatsappNumber,
        `Halo ${student.name} (${student.classSection}), saya ${currentName} (${activeRole}) dari SIPENA SMP ingin menindaklanjuti konsultasi dan perencanaan sekolah lanjutan Anda.`
      )
    : null;

  const parentWaUrl = student
    ? buildWhatsAppUrl(
        student.parentWhatsapp,
        `Assalamu'alaikum Bapak/Ibu Orang Tua/Wali dari ${student.name} (${student.classSection}), saya ${currentName} (${activeRole}) dari SIPENA SMP ingin berkomunikasi terkait pendampingan putra/putri Bapak/Ibu.`
      )
    : null;

  const activeMeta = CHANNEL_META[selectedChannel];

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-gradient-to-r from-[#4a0e17] via-[#6b151b] to-[#1e2952] text-amber-50 border-2 border-amber-400/70 p-5 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-amber-50">
            Layanan Konsultasi BK Privat, Wali Kelas, Guru Wali &amp; WhatsApp
          </h1>
          <p className="text-xs sm:text-sm text-amber-100/90 mt-0.5">{activeMeta.desc}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {allowedChannels.length > 1 && (
            <div className="inline-flex items-center gap-1 p-1 bg-black/25 border border-amber-300/40 rounded-lg">
              {allowedChannels.map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setSelectedChannel(ch)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    selectedChannel === ch
                      ? 'bg-amber-300 text-[#4a0e17] shadow-xs'
                      : 'text-amber-100 hover:text-white'
                  }`}
                >
                  {CHANNEL_META[ch].shortLabel}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            disabled={!student}
            onClick={() => {
              onUnlockRingtone?.();
              setShowNewCase(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold text-[#4a0e17] bg-gradient-to-r from-amber-300 to-amber-400 rounded-lg hover:brightness-105 disabled:opacity-50 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Ajukan Konsultasi ({activeMeta.shortLabel})
          </button>
        </div>
      </div>

      {caseStatusMsg && (
        <div className="p-3.5 rounded-xl bg-amber-100 border-2 border-amber-400 text-xs font-semibold text-[#4a0e17] flex items-center gap-2">
          <BellRing className="w-4 h-4 text-[#6b151b] shrink-0" />
          <span>{caseStatusMsg}</span>
        </div>
      )}

      <div className="p-3.5 rounded-xl bg-emerald-50 border-2 border-emerald-300 flex items-center gap-2.5 text-xs text-emerald-950 shadow-xs">
        <Lock className="w-4 h-4 text-[#065f46] shrink-0" />
        <span>{activeMeta.privacyNote}</span>
      </div>

      {/* Direktori & Kontak Cepat WhatsApp Dua Arah (Siswa <-> Guru BK / Wali Kelas / Guru Wali) */}
      <div className="bg-[#FFFDF7]/95 border-2 border-amber-300 rounded-xl p-5 space-y-4 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-amber-200 pb-3">
          <div className="flex items-start gap-2.5">
            <PhoneCall className="w-5 h-5 text-[#047857] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-bold text-[#4a0e17]">
                Kontak Langsung via WhatsApp (Siswa ↔ Guru BK / Wali Kelas / Guru Wali)
              </h2>
              <p className="text-xs text-[#78350f]">
                Klik tombol WhatsApp untuk membuka chat langsung ke gawai Guru BK, Wali Kelas, Guru Wali, Siswa, maupun Orang Tua/Wali.
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveOwnWhatsapp} className="flex items-center gap-2">
            <input
              value={myWhatsappInput}
              onChange={(e) => setMyWhatsappInput(e.target.value)}
              placeholder="No. WA Anda (0812...)"
              className="px-3 py-1.5 text-xs font-mono border border-amber-300 rounded-lg bg-white w-44"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-gradient-to-r from-[#065f46] to-[#047857] rounded-lg hover:brightness-110 whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              Simpan WA Saya
            </button>
          </form>
        </div>

        {contactSavedMsg && (
          <div className="p-2.5 rounded-lg bg-emerald-100 border border-emerald-300 text-xs font-medium text-emerald-950">
            {contactSavedMsg}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {!isStudentOrParentView && student && (
            <>
              <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-300 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-[#065f46] uppercase">Siswa Aktif</div>
                  <div className="text-sm font-bold text-[#2d160c] truncate">{student.name}</div>
                  <div className="text-xs text-stone-600">
                    Kelas {student.classSection} · {formatWhatsappDisplay(student.whatsappNumber) || 'WA belum diisi'}
                  </div>
                </div>
                {studentWaUrl ? (
                  <a
                    href={studentWaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-white bg-[#16a34a] hover:bg-[#15803d] rounded-lg shrink-0"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Chat WA
                  </a>
                ) : (
                  <span className="text-[11px] text-stone-500 shrink-0">Belum ada nomor</span>
                )}
              </div>

              <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-[#1e2952] uppercase">Orang Tua / Wali Siswa</div>
                  <div className="text-sm font-bold text-[#2d160c] truncate">Wali {student.name}</div>
                  <div className="text-xs text-stone-600">
                    {formatWhatsappDisplay(student.parentWhatsapp) || 'WA Ortu belum diisi'}
                  </div>
                </div>
                {parentWaUrl ? (
                  <a
                    href={parentWaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-white bg-[#16a34a] hover:bg-[#15803d] rounded-lg shrink-0"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Chat WA Ortu
                  </a>
                ) : (
                  <span className="text-[11px] text-stone-500 shrink-0">Belum ada nomor</span>
                )}
              </div>
            </>
          )}

          {relevantStaffContacts.map((st) => {
            const roleLabel =
              st.role === 'GURU_BK'
                ? 'Guru BK'
                : st.role === 'WALI_KELAS'
                  ? 'Wali Kelas'
                  : st.role === 'GURU_WALI'
                    ? 'Guru Wali'
                    : 'Super Admin';
            const staffWaUrl = buildWhatsAppUrl(
              st.whatsappNumber,
              `Assalamu'alaikum ${st.displayName} (${roleLabel}), saya ${currentName}${student ? ` (Siswa: ${student.name}, Kelas ${student.classSection})` : ''} ingin berkonsultasi melalui SIPENA SMP.`
            );
            return (
              <div
                key={st.uid}
                className="p-3.5 rounded-xl bg-amber-50/60 border border-amber-300 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-1 text-[11px] font-bold text-[#6b151b] uppercase">
                    <UserCheck className="w-3 h-3" />
                    {roleLabel}
                    {st.assignedClasses.length > 0 ? ` (${st.assignedClasses.join(', ')})` : ''}
                  </div>
                  <div className="text-sm font-bold text-[#2d160c] truncate">{st.displayName}</div>
                  <div className="text-xs text-stone-600 font-mono">
                    {formatWhatsappDisplay(st.whatsappNumber) || 'No. WA belum diisi'}
                  </div>
                </div>
                {staffWaUrl ? (
                  <a
                    href={staffWaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-white bg-[#16a34a] hover:bg-[#15803d] rounded-lg shrink-0"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Chat WA
                  </a>
                ) : (
                  <span className="text-[11px] text-stone-500 shrink-0">WA belum diisi</span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 bg-[#FFFDF7]/95 border-2 border-amber-300 rounded-xl p-4 space-y-3 shadow-xs">
          <h2 className="text-sm font-bold text-[#4a0e17]">
            Sesi {activeMeta.shortLabel} ({channelCases.length})
          </h2>
          <div className="space-y-2 max-h-[480px] overflow-y-auto">
            {channelCases.length === 0 ? (
              <p className="text-xs text-stone-600 py-6 text-center">
                Belum ada sesi konsultasi pada saluran {activeMeta.shortLabel}.
              </p>
            ) : (
              channelCases.map((c) => {
                const isActive = selectedCase?.id === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedCaseId(c.id)}
                    className={`w-full text-left p-3 rounded-lg border transition-colors space-y-1 ${
                      isActive
                        ? 'bg-gradient-to-r from-amber-100 to-orange-50 border-[#7c1d24]'
                        : 'bg-white border-amber-200 hover:bg-amber-50/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#4a0e17]">
                        {c.studentName} ({c.classSection})
                      </span>
                      {c.urgency !== 'NORMAL' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700">
                          <ShieldAlert className="w-3 h-3" />
                          {c.urgency}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-[#2d160c] line-clamp-1">{c.topic}</div>
                    <div className="text-[11px] text-stone-600">Status: {c.status}</div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="lg:col-span-8 bg-[#FFFDF7]/95 border-2 border-amber-300 rounded-xl flex flex-col min-h-[480px] overflow-hidden shadow-xs">
          {!selectedCase ? (
            <div className="flex-1 flex items-center justify-center p-8 text-sm text-stone-600 text-center">
              Pilih sesi konsultasi di samping atau klik <strong>Ajukan Konsultasi</strong> untuk memulai percakapan di saluran {activeMeta.title}.
            </div>
          ) : (
            <>
              <div className="p-4 bg-gradient-to-r from-amber-100 via-orange-50 to-emerald-50 border-b border-amber-300 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[#4a0e17]">{selectedCase.topic}</h3>
                  <div className="text-xs text-stone-700">
                    {selectedCase.studentName} · Kelas {selectedCase.classSection} · Prioritas {selectedCase.urgency}
                  </div>
                </div>
                {canManageStatus && (
                  <select
                    value={selectedCase.status}
                    onChange={(e) => handleUpdateStatus(e.target.value as CounselingCase['status'])}
                    className="px-2.5 py-1.5 text-xs font-semibold border border-amber-300 rounded-lg bg-white text-[#4a0e17]"
                  >
                    <option value="OPEN">OPEN</option>
                    <option value="IN_PROGRESS">IN PROGRESS</option>
                    <option value="RESOLVED">RESOLVED</option>
                  </select>
                )}
              </div>

              <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[360px] sunda-kawung-surface">
                {messages.length === 0 ? (
                  <p className="text-xs text-stone-600 text-center py-8">
                    Belum ada pesan. Tuliskan pertanyaan atau hal yang ingin dikonsultasikan di bawah.
                  </p>
                ) : (
                  messages.map((m) => {
                    const isMine = m.senderUid === currentUid;
                    return (
                      <div key={m.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                        <div
                          className={`max-w-[80%] rounded-xl px-4 py-2.5 text-sm space-y-1 shadow-xs ${
                            isMine
                              ? 'bg-gradient-to-r from-[#6b151b] to-[#9a3412] text-amber-50'
                              : 'bg-white border border-amber-300 text-[#2d160c]'
                          }`}
                        >
                          <div className={`text-[11px] font-semibold ${isMine ? 'text-amber-200' : 'text-[#065f46]'}`}>
                            {m.senderName} ({m.senderRole})
                          </div>
                          <p className="whitespace-pre-wrap">{m.body}</p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <form onSubmit={handleSend} className="p-4 border-t border-amber-300 bg-amber-50/70 flex items-center gap-2">
                <input
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder={`Tulis pesan konsultasi pada saluran ${activeMeta.shortLabel}...`}
                  className="flex-1 px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-amber-50 bg-gradient-to-r from-[#6b151b] to-[#9a3412] rounded-lg hover:brightness-110 whitespace-nowrap shrink-0"
                >
                  <Send className="w-4 h-4" />
                  Kirim
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      {showNewCase && student && (
        <div className="fixed inset-0 z-50 bg-[#2d160c]/60 flex items-center justify-center p-4">
          <form onSubmit={handleCreateCase} className="bg-[#FFFDF7] rounded-xl border-2 border-amber-400 w-full max-w-md overflow-hidden shadow-xl">
            <div className="sunda-ornament-bar" />
            <div className="p-6 space-y-4">
              <h3 className="text-base font-bold text-[#4a0e17]">
                Buka {activeMeta.title} ({student.name})
              </h3>
              <div>
                <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Topik / Hal yang Ingin Dikonsultasikan</label>
                <input
                  required
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="Contoh: Bimbingan pilih sekolah lanjutan / pendampingan belajar"
                  className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Tingkat Urgensi</label>
                <select
                  value={urgency}
                  onChange={(e) => setUrgency(e.target.value as any)}
                  className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white"
                >
                  <option value="NORMAL">Normal (Konsultasi Karier / Akademik)</option>
                  <option value="URGENT">Urgent (Perlu Tindak Lanjut Minggu Ini)</option>
                  <option value="DARURAT">Darurat (Perlindungan / Krisis Siswa)</option>
                </select>
              </div>
              {selectedChannel === 'GURU_BK' && (
                <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-300 text-[11px] text-[#4a0e17]">
                  Saat dikirim, gawai <strong>Guru BK</strong> akan berdering dengan notifikasi mendesak, sementara <strong>Wali Kelas</strong> &amp; <strong>Guru Wali</strong> menerima pemberitahuan bahwa Anda mengajukan konsultasi BK (tanpa melihat isi topik).
                </div>
              )}
              <label className="flex items-center gap-2 text-xs text-stone-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={parentVisible}
                  onChange={(e) => setParentVisible(e.target.checked)}
                />
                Izinkan Orang Tua/Wali melihat topik konsultasi ini
              </label>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewCase(false)}
                  className="px-4 py-2 text-xs font-medium text-[#4a0e17] bg-amber-50 border border-amber-300 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-amber-50 bg-gradient-to-r from-[#6b151b] to-[#9a3412] rounded-lg"
                >
                  Kirim &amp; Mulai Konsultasi
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
