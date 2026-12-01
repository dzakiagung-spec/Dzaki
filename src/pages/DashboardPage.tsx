import React, { useState } from 'react';
import {
  AcademicRapor,
  AcademicTka,
  CounselingCase,
  ParentApproval,
  RiasecAttempt,
  School,
  SocialProfile,
  SpmbScheduleItem,
  SpmbSettings,
  StaffContact,
  Student,
  UserRole,
} from '../types/sipena';
import { computeOverallRaporSummary, evaluateSocialEligibility } from '../utils/calculations';
import { buildWhatsAppUrl } from '../utils/whatsapp';
import {
  deleteSpmbScheduleItem,
  resetSpmbScheduleToDefault,
  sanitizeId,
  saveSpmbScheduleItem,
  saveSpmbSettings,
} from '../services/firestoreService';
import {
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  Edit3,
  HeartHandshake,
  MapPin,
  MessageCircle,
  Plus,
  RotateCcw,
  School as SchoolIcon,
  Trash2,
  Users,
} from 'lucide-react';
import penjagaSunda from '../assets/images/penjaga_sunda_padjajaran_1796043655096.jpg';

interface DashboardPageProps {
  activeRole: UserRole;
  students: Student[];
  selectedStudent: Student | null;
  rapors: AcademicRapor[];
  tkas: AcademicTka[];
  riasecAttempts: RiasecAttempt[];
  socials: SocialProfile[];
  schools: School[];
  counselingCases: CounselingCase[];
  parentApprovals: ParentApproval[];
  staffContacts?: StaffContact[];
  spmbSettings: SpmbSettings;
  spmbSchedules: SpmbScheduleItem[];
  onNavigate: (tab: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  activeRole,
  students,
  selectedStudent,
  rapors,
  tkas,
  riasecAttempts,
  socials,
  schools,
  counselingCases,
  parentApprovals,
  staffContacts = [],
  spmbSettings,
  spmbSchedules,
  onNavigate,
}) => {
  const canEditConfig = activeRole === 'SUPER_ADMIN' || activeRole === 'ADMIN';

  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [settingsDraft, setSettingsDraft] = useState({
    academicYear: spmbSettings.academicYear,
    referenceDocument: spmbSettings.referenceDocument,
    maungReference: spmbSettings.maungReference,
    timelineTitle: spmbSettings.timelineTitle,
    timelineSourceLabel: spmbSettings.timelineSourceLabel,
  });

  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [editingScheduleId, setEditingScheduleId] = useState<string | null>(null);
  const [scheduleDraft, setScheduleDraft] = useState({
    order: 1,
    stage: '',
    dates: '',
    track: 'Semua Jalur',
  });
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const maungSchoolsCount = schools.filter((s) => s.isMaung).length;
  const ketmCount = socials.filter((s) => evaluateSocialEligibility(s).isKetmEligible).length;
  const urgentCases = counselingCases.filter((c) => c.urgency !== 'NORMAL' && c.status !== 'RESOLVED');

  const studentRapors = selectedStudent ? rapors.filter((r) => r.studentId === selectedStudent.id) : [];
  const studentRaporSum = computeOverallRaporSummary(studentRapors);
  const studentTka = selectedStudent ? tkas.find((t) => t.studentId === selectedStudent.id) : undefined;
  const studentRiasec = selectedStudent ? riasecAttempts.find((r) => r.studentId === selectedStudent.id) : undefined;
  const studentApproval = selectedStudent ? parentApprovals.find((p) => p.studentId === selectedStudent.id) : undefined;

  const isStudentOrParent = activeRole === 'SISWA' || activeRole === 'ORANG_TUA';
  const sortedSchedules = [...spmbSchedules].sort((a, b) => a.order - b.order);

  const openEditSettings = () => {
    setSettingsDraft({
      academicYear: spmbSettings.academicYear,
      referenceDocument: spmbSettings.referenceDocument,
      maungReference: spmbSettings.maungReference,
      timelineTitle: spmbSettings.timelineTitle,
      timelineSourceLabel: spmbSettings.timelineSourceLabel,
    });
    setShowSettingsModal(true);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditConfig) return;
    setSaving(true);
    try {
      await saveSpmbSettings({
        id: spmbSettings.id || 'active',
        academicYear: settingsDraft.academicYear,
        referenceDocument: settingsDraft.referenceDocument,
        maungReference: settingsDraft.maungReference,
        timelineTitle: settingsDraft.timelineTitle,
        timelineSourceLabel: settingsDraft.timelineSourceLabel,
        visibility: 'SCHOOL_PUBLIC',
      });
      setShowSettingsModal(false);
      setStatusMsg('Tahun ajaran dan acuan SPMB berhasil diperbarui.');
    } finally {
      setSaving(false);
    }
  };

  const openCreateSchedule = () => {
    const maxOrder = sortedSchedules.reduce((acc, s) => Math.max(acc, s.order), 0);
    setEditingScheduleId(null);
    setScheduleDraft({
      order: maxOrder + 1,
      stage: '',
      dates: '',
      track: 'Semua Jalur',
    });
    setShowScheduleModal(true);
  };

  const openEditSchedule = (item: SpmbScheduleItem) => {
    setEditingScheduleId(item.id);
    setScheduleDraft({
      order: item.order,
      stage: item.stage,
      dates: item.dates,
      track: item.track,
    });
    setShowScheduleModal(true);
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditConfig || !scheduleDraft.stage.trim() || !scheduleDraft.dates.trim()) return;
    setSaving(true);
    try {
      const id = editingScheduleId || sanitizeId(`sched_${Date.now()}_${scheduleDraft.stage.slice(0, 20)}`);
      await saveSpmbScheduleItem({
        id,
        order: Number(scheduleDraft.order) || 1,
        stage: scheduleDraft.stage,
        dates: scheduleDraft.dates,
        track: scheduleDraft.track || 'Umum',
        visibility: 'SCHOOL_PUBLIC',
      });
      setShowScheduleModal(false);
      setStatusMsg(editingScheduleId ? 'Tahapan jadwal diperbarui.' : 'Tahapan jadwal baru ditambahkan.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSchedule = async (id: string) => {
    if (!canEditConfig) return;
    await deleteSpmbScheduleItem(id);
    setStatusMsg('Item jadwal dihapus.');
  };

  const handleResetSchedules = async () => {
    if (!canEditConfig) return;
    setSaving(true);
    try {
      await resetSpmbScheduleToDefault();
      setStatusMsg('Jadwal dikembalikan ke daftar acuan awal.');
    } finally {
      setSaving(false);
    }
  };

  const quickStaffWa = staffContacts.filter(
    (s) => Boolean(s.whatsappNumber) && ['GURU_BK', 'WALI_KELAS', 'GURU_WALI'].includes(s.role)
  );
  const activeStudentWaUrl = selectedStudent
    ? buildWhatsAppUrl(
        selectedStudent.whatsappNumber,
        `Halo ${selectedStudent.name} (${selectedStudent.classSection}), mari koordinasikan rencana pendidikan lanjutan Anda di SIPENA SMP.`
      )
    : null;

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-gradient-to-r from-[#5c111b] via-[#7c1d24] to-[#065f46] text-amber-50 border-2 border-amber-400/70 p-5 sm:p-6 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="hidden sm:block rounded-full p-1 bg-gradient-to-br from-amber-300 to-amber-500 shadow-md shrink-0">
            <img
              src={penjagaSunda}
              alt="Penjaga Ilmu Kerajaan Sunda Padjajaran"
              referrerPolicy="no-referrer"
              className="w-20 h-20 rounded-full object-contain bg-[#FFFDF7] p-1"
            />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold text-amber-50">
              {activeRole === 'SUPER_ADMIN' && 'Dashboard Super Admin SIPENA SMP'}
              {activeRole === 'ADMIN' && 'Dashboard Admin Sekolah & Kurikulum'}
              {activeRole === 'GURU_BK' && 'Dashboard Layanan Bimbingan & Konseling'}
              {activeRole === 'WALI_KELAS' && 'Dashboard Monitoring Wali Kelas'}
              {activeRole === 'GURU_WALI' && 'Dashboard Pendampingan Guru Wali'}
              {activeRole === 'SISWA' && `Portal Perencanaan Siswa${selectedStudent ? ` — ${selectedStudent.name}` : ''}`}
              {activeRole === 'ORANG_TUA' && `Portal Orang Tua / Wali${selectedStudent ? ` — ${selectedStudent.name}` : ''}`}
            </h1>
            <div className="flex flex-wrap items-center gap-2 mt-1 text-xs sm:text-sm text-amber-100/90">
              <span>
                Tahun Ajaran <strong className="text-amber-200">{spmbSettings.academicYear}</strong> · Mengacu {spmbSettings.referenceDocument}
              </span>
              {canEditConfig && (
                <button
                  type="button"
                  onClick={openEditSettings}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300 hover:text-amber-200 underline whitespace-nowrap shrink-0"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Ubah Tahun &amp; Acuan
                </button>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate(isStudentOrParent ? 'recommendations' : 'students')}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold text-[#4a0e17] bg-gradient-to-r from-amber-300 to-amber-400 rounded-lg hover:brightness-105 shadow-sm transition-all whitespace-nowrap shrink-0 self-start md:self-center"
        >
          <span>{isStudentOrParent ? 'Lihat Rekomendasi Sekolah' : 'Kelola Data Siswa'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {canEditConfig && students.length <= 5 && (
        <div className="rounded-xl bg-amber-50/95 border-2 border-amber-400 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-xs">
          <div className="text-xs text-[#4a0e17]">
            <strong className="text-[#7c1d24]">Pindahan dari Akun Lama?</strong> Database ini masih berisi data bawaan awal ({students.length} siswa). Jika Anda memiliki file cadangan <span className="font-mono font-semibold">.json</span> dari akun sebelumnya, klik tombol di samping untuk langsung memulihkannya.
          </div>
          <button
            type="button"
            onClick={() => onNavigate('workspace')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-amber-50 bg-gradient-to-r from-[#065f46] to-[#047857] rounded-lg hover:brightness-110 whitespace-nowrap shrink-0"
          >
            Pulihkan Data (.json)
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {statusMsg && (
        <div className="p-3 rounded-lg bg-emerald-100 border border-emerald-400 text-xs font-medium text-emerald-950">
          {statusMsg}
        </div>
      )}

      {isStudentOrParent ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-gradient-to-br from-[#6b151b] to-[#991b1b] text-amber-50 border border-amber-400/60 rounded-xl p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs text-amber-200">
              <span>Rerata Rapor (10 Mapel)</span>
              <BookOpen className="w-4 h-4 text-amber-300" />
            </div>
            <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-white">
              {studentRaporSum.overallAverage > 0 ? studentRaporSum.overallAverage.toFixed(2) : '-'}
            </div>
            <div className="mt-1 text-xs text-amber-100/90">
              {studentRaporSum.semesterCount} dari 5 semester tercatat
            </div>
          </div>

          <div className="bg-gradient-to-br from-[#065f46] to-[#047857] text-emerald-50 border border-emerald-300/60 rounded-xl p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs text-emerald-100">
              <span>Nilai TKA SMP</span>
              <Award className="w-4 h-4 text-amber-300" />
            </div>
            <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-white">
              {studentTka?.hasTkaScore ? studentTka.averageTka.toFixed(2) : 'Belum Ada'}
            </div>
            <div className="mt-1 text-xs text-emerald-100/90">
              {studentTka?.hasTkaScore ? 'Siap jalur Prestasi Rapor SMA' : 'SMK & Domisili tetap dapat dianalisis'}
            </div>
          </div>

          <div className="bg-gradient-to-br from-[#1e2952] to-[#1d4ed8] text-blue-50 border border-blue-300/60 rounded-xl p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs text-blue-100">
              <span>Kode Holland RIASEC</span>
              <SchoolIcon className="w-4 h-4 text-amber-300" />
            </div>
            <div className="mt-2 text-2xl font-bold font-mono text-white">
              {studentRiasec?.topCode || 'Belum Tes'}
            </div>
            <div className="mt-1 text-xs text-blue-100/90">
              {studentRiasec ? `${studentRiasec.ipaIpsBahasa} · ${studentRiasec.fourClusters[0] || ''}` : 'Kerjakan 42 butir tes minat'}
            </div>
          </div>

          <div className="bg-gradient-to-br from-[#92400e] to-[#b45309] text-amber-50 border border-amber-300/70 rounded-xl p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs text-amber-100">
              <span>Rencana Sekolah &amp; Ortu</span>
              <HeartHandshake className="w-4 h-4 text-amber-200" />
            </div>
            <div className="mt-2 text-lg font-bold text-white">
              {studentApproval?.plannedLevel
                ? `${studentApproval.plannedLevel} (${studentApproval.schoolChoices?.length || studentApproval.selectedSchools.length}/3)`
                : 'Belum Dipilih'}
            </div>
            <div className="mt-1 text-xs text-amber-100/90">
              {studentApproval
                ? `Status Ortu: ${studentApproval.status === 'APPROVED' ? 'Disetujui' : studentApproval.status === 'REVISION_NEEDED' ? 'Perlu Revisi' : 'Menunggu'}`
                : 'Pilih 1 jenjang & maks. 3 sekolah seprovinsi'}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-gradient-to-br from-[#6b151b] to-[#991b1b] text-amber-50 border border-amber-400/60 rounded-xl p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs text-amber-200">
              <span>Total Siswa Terdaftar</span>
              <Users className="w-4 h-4 text-amber-300" />
            </div>
            <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-white">
              {students.length}
            </div>
            <div className="mt-1 text-xs text-amber-100/90">
              Kelas 7A–9K (33 rombel siap kelola)
            </div>
          </div>

          <div className="bg-gradient-to-br from-[#065f46] to-[#047857] text-emerald-50 border border-emerald-300/60 rounded-xl p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs text-emerald-100">
              <span>Tes Minat RIASEC Selesai</span>
              <BookOpen className="w-4 h-4 text-amber-300" />
            </div>
            <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-white">
              {riasecAttempts.length}
            </div>
            <div className="mt-1 text-xs text-emerald-100/90">
              {students.length > 0 ? `${Math.round((riasecAttempts.length / students.length) * 100)}% cakupan siswa` : 'Belum ada data'}
            </div>
          </div>

          <div className="bg-gradient-to-br from-[#1e2952] to-[#1d4ed8] text-blue-50 border border-blue-300/60 rounded-xl p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs text-blue-100">
              <span>Basis Sekolah &amp; MAUNG</span>
              <MapPin className="w-4 h-4 text-amber-300" />
            </div>
            <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-white">
              {schools.length} <span className="text-sm font-normal text-amber-200">({maungSchoolsCount} MAUNG)</span>
            </div>
            <div className="mt-1 text-xs text-blue-100/90">
              Seluruh Jawa Barat (13 Cabdis) &amp; 38 Provinsi Indonesia
            </div>
          </div>

          <div className="bg-gradient-to-br from-[#92400e] to-[#b45309] text-amber-50 border border-amber-300/70 rounded-xl p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs text-amber-100">
              <span>{activeRole === 'GURU_BK' ? 'Kasus Konseling Prioritas' : 'Siswa Afirmasi Desil 1–5'}</span>
              <HeartHandshake className="w-4 h-4 text-amber-200" />
            </div>
            <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-white">
              {activeRole === 'GURU_BK' ? urgentCases.length : ketmCount}
            </div>
            <div className="mt-1 text-xs text-amber-100/90">
              {activeRole === 'GURU_BK'
                ? `${counselingCases.length} total kasus ruang privat BK`
                : 'Terverifikasi DTSEN / KIP / PKH'}
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 sunda-kawung-surface border-2 border-amber-300 rounded-xl p-6 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#7c1d24]" />
                <h2 className="text-base font-bold text-[#4a0e17]">{spmbSettings.timelineTitle}</h2>
              </div>
              <div className="text-xs text-stone-600 mt-0.5">{spmbSettings.timelineSourceLabel}</div>
            </div>

            {canEditConfig && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleResetSchedules}
                  disabled={saving}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#4a0e17] bg-amber-50 border border-amber-300 rounded-lg hover:bg-amber-100 whitespace-nowrap shrink-0"
                  title="Muat ulang jadwal default"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Template
                </button>
                <button
                  type="button"
                  onClick={openCreateSchedule}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-amber-50 bg-gradient-to-r from-[#6b151b] to-[#9a3412] rounded-lg hover:brightness-110 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah Jadwal
                </button>
              </div>
            )}
          </div>

          {sortedSchedules.length === 0 ? (
            <div className="p-6 text-center bg-amber-50/70 border border-amber-300 rounded-lg text-xs text-stone-700">
              Belum ada jadwal tahapan SPMB yang diinput.
              {canEditConfig && ' Klik "Tambah Jadwal" untuk memasukkan jadwal secara manual.'}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-amber-200">
              <table className="w-full text-left border-collapse text-sm bg-white/90">
                <thead>
                  <tr className="bg-gradient-to-r from-amber-100 via-orange-50 to-emerald-50 border-b border-amber-300 text-xs text-[#4a0e17]">
                    <th className="py-2.5 px-3 font-semibold">Tahapan</th>
                    <th className="py-2.5 px-3 font-semibold">Jadwal</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Jalur</th>
                    {canEditConfig && <th className="py-2.5 px-3 font-semibold text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-amber-100">
                  {sortedSchedules.map((item) => (
                    <tr key={item.id} className="hover:bg-amber-50/70">
                      <td className="py-2.5 px-3 text-[#2d160c] font-medium">{item.stage}</td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-xs text-stone-700">{item.dates}</td>
                      <td className="py-2.5 px-3 text-right text-xs font-semibold text-[#065f46]">{item.track}</td>
                      {canEditConfig && (
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openEditSchedule(item)}
                            className="p-1 text-stone-600 hover:text-[#7c1d24] mr-1"
                            aria-label={`Edit ${item.stage}`}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSchedule(item.id)}
                            className="p-1 text-stone-600 hover:text-rose-700"
                            aria-label={`Hapus ${item.stage}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-[#FFFDF7]/95 border-2 border-amber-300 rounded-xl p-6 space-y-4 shadow-xs">
          <h2 className="text-base font-bold text-[#4a0e17]">Perkembangan &amp; Aksi Cepat</h2>
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => onNavigate('school_plan')}
              className="w-full text-left p-3.5 rounded-lg bg-gradient-to-r from-[#5c111b]/10 to-amber-100/80 border-2 border-[#7c1d24]/30 hover:border-[#7c1d24] transition-all flex items-center justify-between"
            >
              <div>
                <div className="text-sm font-bold text-[#4a0e17]">Rencana Pilihan Sekolah Siswa (Maks. 3)</div>
                <div className="text-xs text-stone-700">Pilih jenjang (SMA/SMK/MA/Pesantren) se-provinsi &amp; jurusan SMK</div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#7c1d24]" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('academic')}
              className="w-full text-left p-3.5 rounded-lg bg-gradient-to-r from-amber-50 to-orange-50/70 border border-amber-300 hover:border-[#7c1d24] hover:brightness-98 transition-all flex items-center justify-between"
            >
              <div>
                <div className="text-sm font-bold text-[#4a0e17]">Input Rapor 10 Mapel &amp; Simulasi Semua SMK</div>
                <div className="text-xs text-stone-600">Lengkapi semester 1–5, nilai TKA, dan simulasi 60 jurusan SMK</div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#7c1d24]" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('riasec')}
              className="w-full text-left p-3.5 rounded-lg bg-gradient-to-r from-blue-50 to-indigo-50/70 border border-blue-200 hover:border-indigo-500 transition-all flex items-center justify-between"
            >
              <div>
                <div className="text-sm font-bold text-[#1e2952]">Tes Minat Karier Holland RIASEC</div>
                <div className="text-xs text-stone-600">42 butir pernyataan &amp; 4 kolom rekomendasi sekolah</div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#1e2952]" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('maung')}
              className="w-full text-left p-3.5 rounded-lg bg-gradient-to-r from-emerald-50 to-teal-50/70 border border-emerald-300 hover:border-emerald-600 transition-all flex items-center justify-between"
            >
              <div>
                <div className="text-sm font-bold text-[#065f46]">Simulasi Sekolah MAUNG Cirebon</div>
                <div className="text-xs text-stone-600">SMAN 1 Palimanan · SMAN 2 Cirebon · SMKN 1 Mundu</div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#065f46]" />
            </button>

            {activeRole !== 'ADMIN' && (
              <button
                type="button"
                onClick={() => onNavigate('counseling')}
                className="w-full text-left p-3.5 rounded-lg bg-gradient-to-r from-rose-50 to-amber-50/70 border border-rose-200 hover:border-[#6b151b] transition-all flex items-center justify-between"
              >
                <div>
                  <div className="text-sm font-bold text-[#6b151b]">Ruang Konsultasi BK, Wali Kelas, Guru Wali &amp; WA</div>
                  <div className="text-xs text-stone-600">Konsultasi BK privat berdering + saluran Wali Kelas &amp; Guru Wali</div>
                </div>
                <ArrowRight className="w-4 h-4 text-[#6b151b]" />
              </button>
            )}

            {(activeStudentWaUrl || quickStaffWa.length > 0) && (
              <div className="p-3 rounded-lg bg-emerald-50/70 border border-emerald-300 space-y-2">
                <div className="text-xs font-bold text-[#065f46] flex items-center gap-1.5">
                  <MessageCircle className="w-3.5 h-3.5" />
                  Pintasan WhatsApp Cepat
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {activeStudentWaUrl && selectedStudent && (
                    <a
                      href={activeStudentWaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#16a34a] text-white text-[11px] font-bold hover:bg-[#15803d]"
                    >
                      WA {selectedStudent.name}
                    </a>
                  )}
                  {quickStaffWa.slice(0, 3).map((st) => {
                    const url = buildWhatsAppUrl(
                      st.whatsappNumber,
                      `Halo ${st.displayName}, saya menghubungi dari aplikasi SIPENA SMP.`
                    );
                    if (!url) return null;
                    return (
                      <a
                        key={st.uid}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white border border-emerald-400 text-[#065f46] text-[11px] font-semibold hover:bg-emerald-100"
                      >
                        WA {st.displayName}
                      </a>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {showSettingsModal && (
        <div className="fixed inset-0 z-50 bg-[#2d160c]/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveSettings}
            className="bg-[#FFFDF7] border-2 border-amber-400 rounded-xl w-full max-w-lg overflow-hidden shadow-xl"
          >
            <div className="sunda-ornament-bar" />
            <div className="p-6 space-y-4">
              <h3 className="text-lg font-bold text-[#4a0e17]">Pengaturan Tahun Ajaran &amp; Acuan Manual</h3>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Tahun Ajaran Aktif</label>
                  <input
                    required
                    value={settingsDraft.academicYear}
                    onChange={(e) => setSettingsDraft({ ...settingsDraft, academicYear: e.target.value })}
                    placeholder="Contoh: 2026/2027"
                    className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Acuan Peraturan / Juknis Utama</label>
                  <input
                    required
                    value={settingsDraft.referenceDocument}
                    onChange={(e) => setSettingsDraft({ ...settingsDraft, referenceDocument: e.target.value })}
                    placeholder="Contoh: Kepgub Jabar 420/Kep.207-Disdik/2026 & Sekolah MAUNG"
                    className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Acuan Khusus Sekolah MAUNG</label>
                  <input
                    value={settingsDraft.maungReference}
                    onChange={(e) => setSettingsDraft({ ...settingsDraft, maungReference: e.target.value })}
                    placeholder="Contoh: Kepgub 421/Kep.210-Disdik/2026"
                    className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Judul Panel Jadwal di Dashboard</label>
                  <input
                    required
                    value={settingsDraft.timelineTitle}
                    onChange={(e) => setSettingsDraft({ ...settingsDraft, timelineTitle: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Keterangan Sumber Jadwal</label>
                  <input
                    value={settingsDraft.timelineSourceLabel}
                    onChange={(e) => setSettingsDraft({ ...settingsDraft, timelineSourceLabel: e.target.value })}
                    placeholder="Contoh: Input Manual Admin / Juknis Dinas"
                    className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSettingsModal(false)}
                  className="px-4 py-2 text-xs font-medium text-[#4a0e17] bg-amber-50 border border-amber-300 rounded-lg hover:bg-amber-100"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-semibold text-amber-50 bg-gradient-to-r from-[#6b151b] to-[#9a3412] rounded-lg hover:brightness-110"
                >
                  Simpan Pengaturan
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {showScheduleModal && (
        <div className="fixed inset-0 z-50 bg-[#2d160c]/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveSchedule}
            className="bg-[#FFFDF7] border-2 border-amber-400 rounded-xl w-full max-w-md overflow-hidden shadow-xl"
          >
            <div className="sunda-ornament-bar" />
            <div className="p-6 space-y-4">
              <h3 className="text-lg font-bold text-[#4a0e17]">
                {editingScheduleId ? 'Edit Tahapan Jadwal SPMB' : 'Tambah Tahapan Jadwal Manual'}
              </h3>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Urutan Tampil</label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    required
                    value={scheduleDraft.order}
                    onChange={(e) => setScheduleDraft({ ...scheduleDraft, order: Number(e.target.value) })}
                    className="w-28 px-3 py-2 text-sm font-mono border border-amber-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Nama Tahapan</label>
                  <input
                    required
                    value={scheduleDraft.stage}
                    onChange={(e) => setScheduleDraft({ ...scheduleDraft, stage: e.target.value })}
                    placeholder="Contoh: Pendaftaran Sekolah MAUNG"
                    className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Tanggal / Jadwal</label>
                  <input
                    required
                    value={scheduleDraft.dates}
                    onChange={(e) => setScheduleDraft({ ...scheduleDraft, dates: e.target.value })}
                    placeholder="Contoh: 25 – 29 Mei 2026"
                    className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Jalur</label>
                  <input
                    required
                    value={scheduleDraft.track}
                    onChange={(e) => setScheduleDraft({ ...scheduleDraft, track: e.target.value })}
                    placeholder="Contoh: MAUNG / Tahap 1 / Tahap 2 / Semua Jalur"
                    className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowScheduleModal(false)}
                  className="px-4 py-2 text-xs font-medium text-[#4a0e17] bg-amber-50 border border-amber-300 rounded-lg hover:bg-amber-100"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-semibold text-amber-50 bg-gradient-to-r from-[#6b151b] to-[#9a3412] rounded-lg hover:brightness-110"
                >
                  Simpan Jadwal
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
