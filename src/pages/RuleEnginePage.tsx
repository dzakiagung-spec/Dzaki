import React, { useEffect, useMemo, useState } from 'react';
import {
  AchievementCategory,
  AchievementLevel,
  AdmissionRule,
  PiagamScoringConfig,
  SchoolLevel,
  SmkWeightConfig,
  SpmbScheduleItem,
  SpmbScoreRange,
  SpmbSettings,
  UserRole,
} from '../types/sipena';
import {
  deleteSpmbScheduleItem,
  deleteSpmbScoreRange,
  resetSpmbScheduleToDefault,
  sanitizeId,
  saveAdmissionRule,
  savePiagamScoring,
  saveSmkWeight,
  saveSpmbScheduleItem,
  saveSpmbScoreRange,
  saveSpmbSettings,
  seedDefaultSpmbScoreRanges,
} from '../services/firestoreService';
import { downloadSpmbScoreRangeTemplate, parseExcelFile } from '../services/exportService';
import { SPMB_JABAR_KLASEMEN_URL, SPMB_JABAR_PORTAL_URL } from '../data/officialSeeds';
import { ConfirmModal } from '../components/ConfirmModal';
import {
  Check,
  Download,
  Edit3,
  ExternalLink,
  Plus,
  RotateCcw,
  Save,
  Search,
  SlidersHorizontal,
  Trash2,
  Upload,
} from 'lucide-react';

interface RuleEnginePageProps {
  admissionRules: AdmissionRule[];
  smkWeights: SmkWeightConfig[];
  piagamScoring: PiagamScoringConfig[];
  spmbSettings: SpmbSettings;
  spmbSchedules: SpmbScheduleItem[];
  spmbScoreRanges?: SpmbScoreRange[];
  activeRole: UserRole;
}

export const RuleEnginePage: React.FC<RuleEnginePageProps> = ({
  admissionRules,
  smkWeights,
  piagamScoring,
  spmbSettings,
  spmbSchedules,
  spmbScoreRanges = [],
  activeRole,
}) => {
  const [tab, setTab] = useState<'schedule' | 'spmb2026' | 'rules' | 'smk' | 'piagam'>('schedule');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  const [settingsForm, setSettingsForm] = useState({
    academicYear: spmbSettings.academicYear,
    referenceDocument: spmbSettings.referenceDocument,
    maungReference: spmbSettings.maungReference,
    timelineTitle: spmbSettings.timelineTitle,
    timelineSourceLabel: spmbSettings.timelineSourceLabel,
  });

  useEffect(() => {
    setSettingsForm({
      academicYear: spmbSettings.academicYear,
      referenceDocument: spmbSettings.referenceDocument,
      maungReference: spmbSettings.maungReference,
      timelineTitle: spmbSettings.timelineTitle,
      timelineSourceLabel: spmbSettings.timelineSourceLabel,
    });
  }, [spmbSettings]);

  const [newSchedule, setNewSchedule] = useState({
    order: spmbSchedules.length + 1,
    stage: '',
    dates: '',
    track: 'Semua Jalur',
  });
  const [editingSchedule, setEditingSchedule] = useState<SpmbScheduleItem | null>(null);

  const [editingRule, setEditingRule] = useState<AdmissionRule | null>(null);
  const [editingSmk, setEditingSmk] = useState<SmkWeightConfig | null>(null);
  const [showNewSmk, setShowNewSmk] = useState(false);
  const [newSmk, setNewSmk] = useState<Omit<SmkWeightConfig, 'updatedAt'>>({
    id: '',
    indexNo: smkWeights.length + 1,
    bidangKeahlian: 'Teknologi Informasi',
    programKeahlian: '',
    weights: { bindo: 20, mat: 25, ipa: 20, ips: 10, bing: 25 },
    isRombelCapped: false,
    isOfficialFromDeck: false,
    visibility: 'SCHOOL_PUBLIC',
  });

  const [newPiagam, setNewPiagam] = useState<{
    category: AchievementCategory;
    level: AchievementLevel;
    rank: string;
    points: number;
  }>({
    category: 'AKADEMIK',
    level: 'KAB_KOTA',
    rank: 'Juara 1',
    points: 45,
  });

  const [piagamEdits, setPiagamEdits] = useState<Record<string, number>>({});

  const [spmbSearch, setSpmbSearch] = useState('');
  const [spmbLevelFilter, setSpmbLevelFilter] = useState<'ALL' | SchoolLevel>('ALL');
  const [spmbSourceFilter, setSpmbSourceFilter] = useState<'ALL' | 'VERIFIED' | 'REFERENCE'>('ALL');
  const [editingScoreRange, setEditingScoreRange] = useState<Omit<SpmbScoreRange, 'updatedAt'> | null>(null);
  const [pendingDeleteRange, setPendingDeleteRange] = useState<SpmbScoreRange | null>(null);

  const canEdit = activeRole === 'SUPER_ADMIN' || activeRole === 'ADMIN';
  const canEditSpmb2026 = canEdit;

  const handleSaveGlobalSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    setSavingId('spmb_settings');
    try {
      await saveSpmbSettings({
        id: spmbSettings.id || 'active',
        academicYear: settingsForm.academicYear,
        referenceDocument: settingsForm.referenceDocument,
        maungReference: settingsForm.maungReference,
        timelineTitle: settingsForm.timelineTitle,
        timelineSourceLabel: settingsForm.timelineSourceLabel,
        visibility: 'SCHOOL_PUBLIC',
      });
      setStatusMsg('Tahun ajaran dan acuan SPMB/MAUNG berhasil disimpan.');
    } finally {
      setSavingId(null);
    }
  };

  const handleAddSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || !newSchedule.stage.trim() || !newSchedule.dates.trim()) return;
    const id = sanitizeId(`sched_${Date.now()}_${newSchedule.stage.slice(0, 20)}`);
    setSavingId(id);
    try {
      await saveSpmbScheduleItem({
        id,
        order: Number(newSchedule.order) || spmbSchedules.length + 1,
        stage: newSchedule.stage,
        dates: newSchedule.dates,
        track: newSchedule.track || 'Umum',
        visibility: 'SCHOOL_PUBLIC',
      });
      setStatusMsg(`Tahapan jadwal "${newSchedule.stage}" berhasil ditambahkan.`);
      setNewSchedule({
        order: spmbSchedules.length + 2,
        stage: '',
        dates: '',
        track: 'Semua Jalur',
      });
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveEditingSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || !editingSchedule) return;
    setSavingId(editingSchedule.id);
    try {
      await saveSpmbScheduleItem({
        id: editingSchedule.id,
        order: Number(editingSchedule.order) || 1,
        stage: editingSchedule.stage,
        dates: editingSchedule.dates,
        track: editingSchedule.track,
        visibility: 'SCHOOL_PUBLIC',
      });
      setStatusMsg(`Tahapan "${editingSchedule.stage}" diperbarui.`);
      setEditingSchedule(null);
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRule || !canEdit) return;
    setSavingId(editingRule.id);
    try {
      await saveAdmissionRule({
        id: editingRule.id,
        academicYear: editingRule.academicYear,
        province: editingRule.province,
        trackCode: editingRule.trackCode,
        title: editingRule.title,
        sourceDocument: editingRule.sourceDocument,
        quotas: editingRule.quotas,
        pathwayWeights: editingRule.pathwayWeights,
        minRaporAvg: Number(editingRule.minRaporAvg),
        isActive: editingRule.isActive,
        visibility: 'SCHOOL_PUBLIC',
      });
      setStatusMsg(`Aturan "${editingRule.title}" berhasil diperbarui.`);
      setEditingRule(null);
    } finally {
      setSavingId(null);
    }
  };

  const handleToggleRuleActive = async (rule: AdmissionRule) => {
    if (!canEdit) return;
    setSavingId(rule.id);
    try {
      await saveAdmissionRule({
        id: rule.id,
        academicYear: rule.academicYear,
        province: rule.province,
        trackCode: rule.trackCode,
        title: rule.title,
        sourceDocument: rule.sourceDocument,
        quotas: rule.quotas,
        pathwayWeights: rule.pathwayWeights,
        minRaporAvg: rule.minRaporAvg,
        isActive: !rule.isActive,
        visibility: 'SCHOOL_PUBLIC',
      });
      setStatusMsg(
        `Status aturan "${rule.title}" diubah menjadi ${!rule.isActive ? 'Aktif' : 'Nonaktif'}.`
      );
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveSmk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSmk || !canEdit) return;
    setSavingId(editingSmk.id);
    try {
      await saveSmkWeight({
        id: editingSmk.id,
        indexNo: Number(editingSmk.indexNo),
        bidangKeahlian: editingSmk.bidangKeahlian.trim(),
        programKeahlian: editingSmk.programKeahlian.trim(),
        weights: {
          bindo: Number(editingSmk.weights.bindo),
          mat: Number(editingSmk.weights.mat),
          ipa: Number(editingSmk.weights.ipa),
          ips: Number(editingSmk.weights.ips),
          bing: Number(editingSmk.weights.bing),
        },
        isRombelCapped: editingSmk.isRombelCapped,
        isOfficialFromDeck: editingSmk.isOfficialFromDeck,
        visibility: 'SCHOOL_PUBLIC',
      });
      setStatusMsg(`Bobot Program Keahlian "${editingSmk.programKeahlian}" berhasil disimpan.`);
      setEditingSmk(null);
    } finally {
      setSavingId(null);
    }
  };

  const handleAddSmk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || !newSmk.programKeahlian.trim()) return;
    const id = sanitizeId(`smk_${newSmk.indexNo}_${newSmk.programKeahlian}`);
    setSavingId(id);
    try {
      await saveSmkWeight({
        ...newSmk,
        id,
        indexNo: Number(newSmk.indexNo),
        bidangKeahlian: newSmk.bidangKeahlian.trim(),
        programKeahlian: newSmk.programKeahlian.trim(),
        weights: {
          bindo: Number(newSmk.weights.bindo),
          mat: Number(newSmk.weights.mat),
          ipa: Number(newSmk.weights.ipa),
          ips: Number(newSmk.weights.ips),
          bing: Number(newSmk.weights.bing),
        },
        visibility: 'SCHOOL_PUBLIC',
      });
      setStatusMsg(`Program Keahlian baru "${newSmk.programKeahlian}" berhasil ditambahkan.`);
      setShowNewSmk(false);
      setNewSmk({
        id: '',
        indexNo: smkWeights.length + 2,
        bidangKeahlian: 'Teknologi Informasi',
        programKeahlian: '',
        weights: { bindo: 20, mat: 25, ipa: 20, ips: 10, bing: 25 },
        isRombelCapped: false,
        isOfficialFromDeck: false,
        visibility: 'SCHOOL_PUBLIC',
      });
    } finally {
      setSavingId(null);
    }
  };

  const handleSavePiagamRow = async (item: PiagamScoringConfig) => {
    if (!canEdit) return;
    const updatedPoints = piagamEdits[item.id] ?? item.points;
    setSavingId(item.id);
    try {
      await savePiagamScoring({
        id: item.id,
        category: item.category,
        level: item.level,
        rank: item.rank,
        points: Number(updatedPoints),
        visibility: 'SCHOOL_PUBLIC',
      });
      setStatusMsg(`Skor piagam "${item.category} · ${item.level} · ${item.rank}" diperbarui.`);
    } finally {
      setSavingId(null);
    }
  };

  const handleAddPiagam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || !newPiagam.rank.trim()) return;
    const id = sanitizeId(`piagam_${newPiagam.category}_${newPiagam.level}_${newPiagam.rank}`);
    setSavingId(id);
    try {
      await savePiagamScoring({
        id,
        category: newPiagam.category,
        level: newPiagam.level,
        rank: newPiagam.rank.trim(),
        points: Number(newPiagam.points),
        visibility: 'SCHOOL_PUBLIC',
      });
      setStatusMsg(`Matriks piagam "${newPiagam.rank}" ditambahkan.`);
    } finally {
      setSavingId(null);
    }
  };

  const sortedSchedules = [...spmbSchedules].sort((a, b) => a.order - b.order);
  const sortedRules = [...admissionRules].sort((a, b) => a.id.localeCompare(b.id));
  const sortedSmk = [...smkWeights].sort((a, b) => a.indexNo - b.indexNo);
  const sortedPiagam = [...piagamScoring].sort((a, b) => b.points - a.points);

  const filteredScoreRanges = useMemo(() => {
    const q = spmbSearch.trim().toLowerCase();
    return [...spmbScoreRanges]
      .filter((r) => {
        if (spmbLevelFilter !== 'ALL' && r.level !== spmbLevelFilter) return false;
        if (spmbSourceFilter === 'VERIFIED' && !r.isVerifiedPortal) return false;
        if (spmbSourceFilter === 'REFERENCE' && r.isVerifiedPortal) return false;
        if (!q) return true;
        return (
          r.schoolName.toLowerCase().includes(q) ||
          r.regencyCity.toLowerCase().includes(q) ||
          r.cabangDinas.toLowerCase().includes(q) ||
          r.pathway.toLowerCase().includes(q) ||
          r.majorOrGroup.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.isVerifiedPortal !== b.isVerifiedPortal) return a.isVerifiedPortal ? -1 : 1;
        return a.schoolName.localeCompare(b.schoolName);
      });
  }, [spmbScoreRanges, spmbSearch, spmbLevelFilter, spmbSourceFilter]);

  const openNewScoreRangeModal = () => {
    setErrorMsg(null);
    setEditingScoreRange({
      id: '',
      schoolId: '',
      schoolName: '',
      regencyCity: 'Kabupaten Cirebon',
      cabangDinas: 'Wilayah X',
      level: 'SMA',
      pathway: 'Prestasi Nilai Rapor',
      majorOrGroup: 'Umum / Sains & Sosial',
      academicYear: spmbSettings.academicYear || '2026/2027',
      lowestScore: 80,
      highestScore: 92,
      scoreUnit: 'RERATA_NILAI',
      quota: 108,
      sourceUrl: SPMB_JABAR_PORTAL_URL,
      isVerifiedPortal: true,
      notes: '',
      visibility: 'SCHOOL_PUBLIC',
    });
  };

  const handleSaveScoreRangeModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditSpmb2026 || !editingScoreRange) return;
    setErrorMsg(null);
    const low = Number(editingScoreRange.lowestScore);
    const high = Number(editingScoreRange.highestScore);
    if (!Number.isFinite(low) || !Number.isFinite(high) || low < 0 || high < low) {
      setErrorMsg('Nilai Tertinggi harus lebih besar atau sama dengan Nilai Terendah (>= 0).');
      return;
    }
    const id =
      editingScoreRange.id ||
      sanitizeId(`spmb2026_${editingScoreRange.schoolName}_${editingScoreRange.pathway}`);
    const schoolId = editingScoreRange.schoolId || sanitizeId(editingScoreRange.schoolName);
    setSavingId(id);
    try {
      await saveSpmbScoreRange({
        ...editingScoreRange,
        id,
        schoolId,
        lowestScore: low,
        highestScore: high,
      });
      setStatusMsg(
        `Rentang nilai SPMB 2026 untuk "${editingScoreRange.schoolName}" (${low} – ${high}) berhasil disimpan.`
      );
      setEditingScoreRange(null);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal menyimpan data rentang nilai SPMB 2026.');
    } finally {
      setSavingId(null);
    }
  };

  const handleImportSpmbExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !canEditSpmb2026) return;
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const rows = await parseExcelFile(file);
      let count = 0;
      for (const r of rows) {
        const schoolName = String(r.Nama_Sekolah || r.schoolName || '').trim();
        if (!schoolName) continue;
        const lowRaw = Number(r.Nilai_Terendah ?? r.lowestScore ?? 0);
        const highRaw = Number(r.Nilai_Tertinggi ?? r.highestScore ?? lowRaw);
        const low = Number.isFinite(lowRaw) ? Math.max(0, lowRaw) : 0;
        const high = Number.isFinite(highRaw) ? Math.max(low, highRaw) : low;
        const levelRaw = String(r.Jenjang || r.level || 'SMA').toUpperCase();
        const level = (['SMA', 'SMK', 'MA', 'PESANTREN'].includes(levelRaw) ? levelRaw : 'SMA') as SchoolLevel;
        const unitRaw = String(r.Satuan_Skor || r.scoreUnit || 'RERATA_NILAI').toUpperCase();
        const scoreUnit: SpmbScoreRange['scoreUnit'] =
          unitRaw === 'SKOR_AKHIR' || unitRaw === 'JARAK_METER' ? unitRaw : 'RERATA_NILAI';
        const pathway = String(r.Jalur || r.pathway || 'Prestasi Nilai Rapor').trim();
        const verifiedRaw = String(r.Terverifikasi_Portal || r.isVerifiedPortal || 'YA').toUpperCase();
        const isVerifiedPortal = verifiedRaw === 'YA' || verifiedRaw === 'TRUE' || verifiedRaw === '1';

        await saveSpmbScoreRange({
          id: sanitizeId(`spmb2026_${schoolName}_${pathway}`),
          schoolId: sanitizeId(schoolName),
          schoolName,
          regencyCity: String(r.Kab_Kota || r.regencyCity || 'Kabupaten Cirebon').trim(),
          cabangDinas: String(r.Cabang_Dinas || r.cabangDinas || 'Wilayah X').trim(),
          level,
          pathway,
          majorOrGroup: String(r.Jurusan_Kelompok || r.majorOrGroup || 'Umum').trim(),
          academicYear: String(r.Tahun_Ajaran || r.academicYear || spmbSettings.academicYear || '2026/2027').trim(),
          lowestScore: low,
          highestScore: high,
          scoreUnit,
          quota: Number(r.Kuota ?? r.quota ?? 0) || 0,
          sourceUrl: String(r.Sumber_Resmi || r.sourceUrl || SPMB_JABAR_PORTAL_URL).trim(),
          isVerifiedPortal,
          notes: String(r.Catatan || r.notes || '').trim(),
          visibility: 'SCHOOL_PUBLIC',
        });
        count++;
      }
      setStatusMsg(`Berhasil mengimpor ${count} baris data Nilai Terendah–Tertinggi SPMB Jabar 2026.`);
    } catch (err: any) {
      setErrorMsg(`Gagal mengimpor file SPMB 2026: ${err?.message || 'Format kolom tidak sesuai'}`);
    }
    e.target.value = '';
  };

  if (!canEdit) {
    return (
      <div className="sunda-kawung-surface border-2 border-amber-300 rounded-xl p-8 text-center space-y-2 shadow-xs">
        <h2 className="text-lg font-bold text-[#4a0e17]">Akses Terbatas — Khusus Admin &amp; Super Admin</h2>
        <p className="text-sm text-[#78350f]">
          Fitur Aturan dan Bobot SPMB (Tahun Ajaran, Jadwal, Nilai SPMB, Aturan Jalur, Bobot SMK, dan Matriks Piagam) hanya tersedia untuk Admin Sekolah dan Super Admin.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-gradient-to-r from-[#5c111b] via-[#7c1d24] to-[#065f46] text-amber-50 border-2 border-amber-400/70 p-5 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-amber-50">Tahun Ajaran, Jadwal, Nilai SPMB &amp; Bobot Seleksi</h1>
          <p className="text-sm text-amber-100/90 mt-1">
            Kelola Tahun Ajaran, Acuan Peraturan, Jadwal SPMB &amp; MAUNG, serta data Nilai Terendah–Tertinggi SPMB Jabar 2026.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-amber-950/60 border border-amber-400/50 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setTab('schedule')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              tab === 'schedule' ? 'bg-amber-300 text-[#4a0e17] shadow-xs' : 'text-amber-100 hover:text-white'
            }`}
          >
            Tahun Ajaran &amp; Jadwal
          </button>
          <button
            type="button"
            onClick={() => setTab('spmb2026')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              tab === 'spmb2026' ? 'bg-amber-300 text-[#4a0e17] shadow-xs' : 'text-amber-100 hover:text-white'
            }`}
          >
            Nilai SPMB Jabar 2026 ({spmbScoreRanges.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('rules')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              tab === 'rules' ? 'bg-amber-300 text-[#4a0e17] shadow-xs' : 'text-amber-100 hover:text-white'
            }`}
          >
            Aturan Jalur (SPMB &amp; MAUNG)
          </button>
          <button
            type="button"
            onClick={() => setTab('smk')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              tab === 'smk' ? 'bg-amber-300 text-[#4a0e17] shadow-xs' : 'text-amber-100 hover:text-white'
            }`}
          >
            Bobot SMK ({sortedSmk.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('piagam')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              tab === 'piagam' ? 'bg-amber-300 text-[#4a0e17] shadow-xs' : 'text-amber-100 hover:text-white'
            }`}
          >
            Matriks Piagam ({sortedPiagam.length})
          </button>
        </div>
      </div>

      {!canEdit && tab !== 'spmb2026' && (
        <div className="p-3.5 rounded-lg bg-amber-100/90 border-2 border-amber-300 text-xs font-medium text-[#4a0e17]">
          Mode baca: hanya Admin atau Super Admin yang dapat mengubah tahun ajaran, acuan, jadwal, bobot seleksi, tabel SMK, dan matriks skor piagam.
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-lg bg-rose-50 border-2 border-rose-300 text-xs font-semibold text-rose-900">
          {errorMsg}
        </div>
      )}

      {statusMsg && (
        <div className="p-3 rounded-lg bg-emerald-50 border-2 border-emerald-300 text-xs font-medium text-emerald-900 flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {tab === 'spmb2026' && (
        <div className="space-y-4">
          <div className="sunda-kawung-surface border-2 border-amber-300 rounded-xl p-5 space-y-4 shadow-xs">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-base font-bold text-[#4a0e17]">
                  Sumber Data Nilai Terendah – Tertinggi Hasil SPMB Jawa Barat 2026
                </h2>
                <p className="text-xs text-[#78350f]">
                  Rujukan portal resmi Pemprov Jawa Barat untuk membandingkan skor siswa pada fitur Rekomendasi Sekolah, Rencana Sekolah Siswa, dan Database Sekolah.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <a
                    href={SPMB_JABAR_PORTAL_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#1e2952] underline"
                  >
                    Buka Portal SPMB 2026 (jabarprov.go.id/layanan/spmb2026)
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <a
                    href={SPMB_JABAR_KLASEMEN_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#065f46] underline"
                  >
                    Portal Klasemen Nilai (spmb.jabarprov.go.id)
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>

              {canEditSpmb2026 && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={downloadSpmbScoreRangeTemplate}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#4a0e17] bg-white border border-amber-300 rounded-lg hover:bg-amber-50 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Template Excel
                  </button>
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#065f46] to-[#047857] rounded-lg hover:brightness-110 cursor-pointer whitespace-nowrap">
                    <Upload className="w-3.5 h-3.5" />
                    Impor Excel / CSV
                    <input type="file" accept=".xlsx,.xls,.csv" onChange={handleImportSpmbExcel} className="hidden" />
                  </label>
                  <button
                    type="button"
                    onClick={async () => {
                      const n = await seedDefaultSpmbScoreRanges(false);
                      setStatusMsg(`Data acuan awal SPMB Jabar 2026 (${n} entri) disinkronkan.`);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#4a0e17] bg-amber-100 border border-amber-300 rounded-lg hover:bg-amber-200 whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Muat Acuan Awal
                  </button>
                  <button
                    type="button"
                    onClick={openNewScoreRangeModal}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-amber-50 bg-gradient-to-r from-[#6b151b] to-[#9a3412] rounded-lg hover:brightness-110 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Tambah Data Nilai
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 pt-2 border-t border-amber-200">
              <div className="md:col-span-6 relative">
                <Search className="w-4 h-4 text-amber-700 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={spmbSearch}
                  onChange={(e) => setSpmbSearch(e.target.value)}
                  placeholder="Cari nama sekolah, kab/kota, cabang dinas, atau jalur..."
                  className="w-full pl-9 pr-3 py-2 text-xs border border-amber-300 rounded-lg bg-white text-[#2d160c]"
                />
              </div>
              <div className="md:col-span-3">
                <select
                  value={spmbLevelFilter}
                  onChange={(e) => setSpmbLevelFilter(e.target.value as 'ALL' | SchoolLevel)}
                  className="w-full px-3 py-2 text-xs font-semibold border border-amber-300 rounded-lg bg-white text-[#4a0e17]"
                >
                  <option value="ALL">Semua Jenjang</option>
                  <option value="SMA">SMA</option>
                  <option value="SMK">SMK</option>
                  <option value="MA">MA</option>
                  <option value="PESANTREN">Pesantren</option>
                </select>
              </div>
              <div className="md:col-span-3">
                <select
                  value={spmbSourceFilter}
                  onChange={(e) => setSpmbSourceFilter(e.target.value as 'ALL' | 'VERIFIED' | 'REFERENCE')}
                  className="w-full px-3 py-2 text-xs font-semibold border border-amber-300 rounded-lg bg-white text-[#4a0e17]"
                >
                  <option value="ALL">Semua Status Sumber</option>
                  <option value="VERIFIED">Terverifikasi Portal Jabar</option>
                  <option value="REFERENCE">Acuan Awal (Perlu Update Portal)</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto rounded-lg border border-amber-200 bg-white">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-gradient-to-r from-amber-100 via-orange-50 to-emerald-50 border-b border-amber-300 text-[#4a0e17]">
                    <th className="py-2.5 px-3 font-bold">Sekolah &amp; Wilayah</th>
                    <th className="py-2.5 px-3 font-bold">Jenjang, Jalur &amp; Jurusan</th>
                    <th className="py-2.5 px-3 font-bold text-right">Nilai Terendah</th>
                    <th className="py-2.5 px-3 font-bold text-right">Nilai Tertinggi</th>
                    <th className="py-2.5 px-3 font-bold">Satuan &amp; Status Portal</th>
                    {canEditSpmb2026 && <th className="py-2.5 px-3 font-bold text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-amber-100">
                  {filteredScoreRanges.map((item) => (
                    <tr key={item.id} className="hover:bg-amber-50/70">
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-[#4a0e17]">{item.schoolName}</div>
                        <div className="text-[#78350f]">
                          {item.regencyCity} · {item.cabangDinas}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-[#6b151b]">
                          {item.level} · {item.pathway}
                        </div>
                        <div className="text-[#78350f]">
                          {item.majorOrGroup} · TA {item.academicYear}
                          {item.quota > 0 ? ` · Kuota ${item.quota}` : ''}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-[#9a3412]">
                        {item.lowestScore}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-[#065f46]">
                        {item.highestScore}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-[#4a0e17]">
                          {item.scoreUnit === 'SKOR_AKHIR'
                            ? 'Skor Akhir'
                            : item.scoreUnit === 'JARAK_METER'
                              ? 'Jarak (Meter)'
                              : 'Rerata Nilai'}
                        </div>
                        <div className={item.isVerifiedPortal ? 'text-[#065f46] font-semibold' : 'text-amber-800'}>
                          {item.isVerifiedPortal ? 'Terverifikasi Portal Jabar' : 'Acuan Awal Wilayah'}
                        </div>
                      </td>
                      {canEditSpmb2026 && (
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setEditingScoreRange({ ...item })}
                            className="inline-flex items-center gap-1 text-[#7c1d24] hover:underline font-semibold mr-3"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteRange(item)}
                            className="inline-flex items-center gap-1 text-rose-700 hover:underline font-semibold"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Hapus
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                  {filteredScoreRanges.length === 0 && (
                    <tr>
                      <td colSpan={canEditSpmb2026 ? 6 : 5} className="py-8 text-center text-[#78350f]">
                        Belum ada data rentang nilai yang cocok. Klik <strong>Muat Acuan Awal</strong>, <strong>Impor Excel / CSV</strong>, atau <strong>Tambah Data Nilai</strong>.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'schedule' && (
        <div className="space-y-6">
          <form onSubmit={handleSaveGlobalSettings} className="bg-[#FFFDF7]/95 border-2 border-amber-300 rounded-xl p-6 space-y-4 shadow-xs">
            <div>
              <h2 className="text-base font-bold text-[#4a0e17]">Input Manual Tahun Ajaran &amp; Acuan Peraturan</h2>
              <p className="text-xs text-[#78350f]">
                Pengaturan ini tampil pada Dashboard, modul MAUNG, Desil/Afirmasi, impor siswa baru, serta kop portofolio PDF.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Tahun Ajaran Aktif</label>
                <input
                  required
                  disabled={!canEdit}
                  value={settingsForm.academicYear}
                  onChange={(e) => setSettingsForm({ ...settingsForm, academicYear: e.target.value })}
                  placeholder="Contoh: 2026/2027"
                  className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white disabled:bg-amber-50/70"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Acuan Peraturan / Juknis Utama</label>
                <input
                  required
                  disabled={!canEdit}
                  value={settingsForm.referenceDocument}
                  onChange={(e) => setSettingsForm({ ...settingsForm, referenceDocument: e.target.value })}
                  placeholder="Contoh: Kepgub Jabar 420/Kep.207-Disdik/2026 & Sekolah MAUNG"
                  className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white disabled:bg-amber-50/70"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Acuan Khusus Sekolah MAUNG</label>
                <input
                  disabled={!canEdit}
                  value={settingsForm.maungReference}
                  onChange={(e) => setSettingsForm({ ...settingsForm, maungReference: e.target.value })}
                  placeholder="Contoh: Kepgub 421/Kep.210-Disdik/2026"
                  className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white disabled:bg-amber-50/70"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Judul Panel Jadwal di Dashboard</label>
                <input
                  required
                  disabled={!canEdit}
                  value={settingsForm.timelineTitle}
                  onChange={(e) => setSettingsForm({ ...settingsForm, timelineTitle: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white disabled:bg-amber-50/70"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Label Sumber Jadwal</label>
                <input
                  disabled={!canEdit}
                  value={settingsForm.timelineSourceLabel}
                  onChange={(e) => setSettingsForm({ ...settingsForm, timelineSourceLabel: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white disabled:bg-amber-50/70"
                />
              </div>
            </div>

            {canEdit && (
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingId === 'spmb_settings'}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-amber-50 bg-gradient-to-r from-[#6b151b] to-[#9a3412] rounded-lg hover:brightness-110 shadow-xs"
                >
                  <Save className="w-3.5 h-3.5" />
                  Simpan Tahun Ajaran &amp; Acuan
                </button>
              </div>
            )}
          </form>

          <div className="bg-[#FFFDF7]/95 border-2 border-amber-300 rounded-xl p-6 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#4a0e17]">Input Manual Jadwal Resmi SPMB &amp; Sekolah MAUNG</h2>
                <p className="text-xs text-[#78350f]">
                  Tambah, edit, atau hapus tahapan jadwal kapan saja sesuai edaran Dinas Pendidikan terbaru.
                </p>
              </div>
              {canEdit && (
                <button
                  type="button"
                  onClick={async () => {
                    await resetSpmbScheduleToDefault();
                    setStatusMsg('Jadwal dikembalikan ke template awal 2026.');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#4a0e17] bg-amber-50 border border-amber-300 rounded-lg hover:bg-amber-100"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Muat Template Awal
                </button>
              )}
            </div>

            <div className="overflow-x-auto rounded-lg border border-amber-200">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-gradient-to-r from-amber-100 via-orange-50 to-emerald-50 border-b border-amber-300 text-[#4a0e17]">
                    <th className="py-2.5 px-3 font-bold">Urutan</th>
                    <th className="py-2.5 px-3 font-bold">Tahapan</th>
                    <th className="py-2.5 px-3 font-bold">Tanggal / Jadwal</th>
                    <th className="py-2.5 px-3 font-bold">Jalur</th>
                    {canEdit && <th className="py-2.5 px-3 font-bold text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-amber-100 bg-white/90">
                  {sortedSchedules.map((item) => (
                    <tr key={item.id} className="hover:bg-amber-50/70">
                      <td className="py-2.5 px-3 font-mono tabular-nums text-[#78350f]">{item.order}</td>
                      <td className="py-2.5 px-3 font-semibold text-[#4a0e17]">{item.stage}</td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-[#4a0e17]">{item.dates}</td>
                      <td className="py-2.5 px-3 font-semibold text-[#065f46]">{item.track}</td>
                      {canEdit && (
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setEditingSchedule({ ...item })}
                            className="inline-flex items-center gap-1 text-[#7c1d24] hover:underline font-semibold mr-3"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteSpmbScheduleItem(item.id);
                              setStatusMsg(`Tahapan "${item.stage}" dihapus.`);
                            }}
                            className="inline-flex items-center gap-1 text-rose-700 hover:underline font-semibold"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Hapus
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                  {sortedSchedules.length === 0 && (
                    <tr>
                      <td colSpan={canEdit ? 5 : 4} className="py-6 text-center text-[#78350f]">
                        Belum ada tahapan jadwal tersimpan. Gunakan formulir di bawah untuk menambahkan jadwal secara manual.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {canEdit && (
              <form onSubmit={handleAddSchedule} className="pt-3 border-t border-amber-200 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-[#4a0e17] mb-1">Urutan</label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    required
                    value={newSchedule.order}
                    onChange={(e) => setNewSchedule({ ...newSchedule, order: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-amber-300 rounded-lg bg-white"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="block text-[11px] font-semibold text-[#4a0e17] mb-1">Nama Tahapan</label>
                  <input
                    required
                    value={newSchedule.stage}
                    onChange={(e) => setNewSchedule({ ...newSchedule, stage: e.target.value })}
                    placeholder="Contoh: Daftar Ulang Tahap 1"
                    className="w-full px-3 py-2 text-xs border border-amber-300 rounded-lg bg-white"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-semibold text-[#4a0e17] mb-1">Tanggal / Jadwal</label>
                  <input
                    required
                    value={newSchedule.dates}
                    onChange={(e) => setNewSchedule({ ...newSchedule, dates: e.target.value })}
                    placeholder="Contoh: 25 – 29 Mei 2026"
                    className="w-full px-3 py-2 text-xs border border-amber-300 rounded-lg bg-white"
                  />
                </div>
                <div className="sm:col-span-3 flex gap-2">
                  <div className="flex-1">
                    <label className="block text-[11px] font-semibold text-[#4a0e17] mb-1">Jalur</label>
                    <input
                      required
                      value={newSchedule.track}
                      onChange={(e) => setNewSchedule({ ...newSchedule, track: e.target.value })}
                      placeholder="MAUNG / Tahap 1"
                      className="w-full px-3 py-2 text-xs border border-amber-300 rounded-lg bg-white"
                    />
                  </div>
                  <button
                    type="submit"
                    className="self-end px-3 py-2 text-xs font-semibold text-amber-50 bg-gradient-to-r from-[#6b151b] to-[#9a3412] rounded-lg hover:brightness-110 whitespace-nowrap shrink-0"
                  >
                    + Tambah
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {tab === 'rules' && (
        <div className="space-y-4">
          {sortedRules.map((rule) => (
            <div key={rule.id} className="bg-[#FFFDF7]/95 border-2 border-amber-300 rounded-xl p-5 space-y-4 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-bold text-[#4a0e17]">{rule.title}</h2>
                    <span className={`text-xs font-bold ${rule.isActive ? 'text-[#065f46]' : 'text-amber-800'}`}>
                      · {rule.isActive ? 'Aktif Digunakan' : 'Nonaktif / Arsip Historis'}
                    </span>
                  </div>
                  <p className="text-xs text-[#78350f] mt-1">
                    {rule.academicYear} · {rule.province} · Sumber: {rule.sourceDocument}
                  </p>
                </div>

                {canEdit && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={savingId === rule.id}
                      onClick={() => handleToggleRuleActive(rule)}
                      className="px-3 py-1.5 text-xs font-semibold text-[#4a0e17] bg-amber-50 border border-amber-300 rounded-lg hover:bg-amber-100"
                    >
                      {rule.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingRule(JSON.parse(JSON.stringify(rule)))}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-50 bg-gradient-to-r from-[#6b151b] to-[#9a3412] rounded-lg hover:brightness-110"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      Edit Aturan &amp; Bobot
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-4 bg-amber-50/80 border border-amber-300 rounded-lg p-3.5 space-y-2">
                  <div className="text-xs font-bold text-[#4a0e17]">Kuota Jalur (%) &amp; Ambang Rapor</div>
                  <div className="text-xs text-[#78350f]">
                    Minimal Rerata Rapor: <span className="font-mono tabular-nums font-bold text-[#7c1d24]">{rule.minRaporAvg}</span>
                  </div>
                  <div className="divide-y divide-amber-200">
                    {Object.entries(rule.quotas).map(([k, v]) => (
                      <div key={k} className="py-1.5 flex justify-between text-xs">
                        <span className="text-[#4a0e17]">{k}</span>
                        <span className="font-mono tabular-nums font-bold text-[#4a0e17]">{v}%</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="md:col-span-8 overflow-x-auto rounded-lg border border-amber-200">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-gradient-to-r from-amber-100 via-orange-50 to-emerald-50 border-b border-amber-300 text-[#4a0e17]">
                        <th className="py-2 px-3 font-bold">Jalur Seleksi</th>
                        <th className="py-2 px-2 font-bold text-right">Rapor</th>
                        <th className="py-2 px-2 font-bold text-right">TKA</th>
                        <th className="py-2 px-2 font-bold text-right">Piagam</th>
                        <th className="py-2 px-3 font-bold">Keterangan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-amber-100 bg-white/90">
                      {Object.entries(rule.pathwayWeights).map(([pathName, pw]) => (
                        <tr key={pathName} className="hover:bg-amber-50/60">
                          <td className="py-2 px-3 font-semibold text-[#4a0e17]">{pathName}</td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums text-[#4a0e17]">{pw.raporPct}%</td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums text-[#4a0e17]">{pw.tkaPct}%</td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums text-[#4a0e17]">{pw.piagamPct}%</td>
                          <td className="py-2 px-3 text-[#78350f]">
                            {pw.note}
                            {pw.requiresTka && <span className="text-[#7c1d24] font-semibold"> · Wajib TKA</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'smk' && (
        <div className="bg-[#FFFDF7]/95 border-2 border-amber-300 rounded-xl p-5 space-y-4 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#4a0e17]">Tabel Master Bobot 5 Mapel Program Keahlian SMK</h2>
              <p className="text-xs text-[#78350f]">
                Baris #1–10 sesuai Materi Sosialisasi Juklak SPMB 2026 hal. 26–28; baris #11+ merupakan template dapat diedit Admin.
              </p>
            </div>
            {canEdit && (
              <button
                type="button"
                onClick={() => setShowNewSmk(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-amber-50 bg-gradient-to-r from-[#6b151b] to-[#9a3412] rounded-lg hover:brightness-110 whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                Tambah Program SMK
              </button>
            )}
          </div>

          <div className="overflow-x-auto rounded-lg border border-amber-200">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-gradient-to-r from-amber-100 via-orange-50 to-emerald-50 border-b border-amber-300 text-[#4a0e17]">
                  <th className="py-2.5 px-3 font-bold">#</th>
                  <th className="py-2.5 px-3 font-bold">Bidang &amp; Program Keahlian</th>
                  <th className="py-2.5 px-2 font-bold text-right">B.Ind</th>
                  <th className="py-2.5 px-2 font-bold text-right">Mat</th>
                  <th className="py-2.5 px-2 font-bold text-right">IPA</th>
                  <th className="py-2.5 px-2 font-bold text-right">IPS</th>
                  <th className="py-2.5 px-2 font-bold text-right">B.Ing</th>
                  <th className="py-2.5 px-3 font-bold">Sumber / Batas Rombel</th>
                  {canEdit && <th className="py-2.5 px-3 font-bold text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-amber-100 bg-white/90">
                {sortedSmk.map((item) => {
                  const total =
                    item.weights.bindo +
                    item.weights.mat +
                    item.weights.ipa +
                    item.weights.ips +
                    item.weights.bing;
                  return (
                    <tr key={item.id} className="hover:bg-amber-50/70">
                      <td className="py-2.5 px-3 font-mono tabular-nums text-[#78350f]">{item.indexNo}</td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-[#4a0e17]">{item.programKeahlian}</div>
                        <div className="text-[#78350f]">{item.bidangKeahlian}</div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#4a0e17]">{item.weights.bindo}%</td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#4a0e17]">{item.weights.mat}%</td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#4a0e17]">{item.weights.ipa}%</td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#4a0e17]">{item.weights.ips}%</td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#4a0e17]">{item.weights.bing}%</td>
                      <td className="py-2.5 px-3">
                        <div className={item.isOfficialFromDeck ? 'text-[#065f46] font-semibold' : 'text-amber-800 font-medium'}>
                          {item.isOfficialFromDeck ? 'Resmi Juklak 2026' : 'Template Admin (Dapat Diedit)'}
                        </div>
                        <div className="text-[#78350f]">
                          Total: {total}%{item.isRombelCapped ? ' · Rombel Terbatas 20%' : ''}
                        </div>
                      </td>
                      {canEdit && (
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => setEditingSmk(JSON.parse(JSON.stringify(item)))}
                            className="text-[#7c1d24] hover:underline font-semibold"
                          >
                            Edit
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'piagam' && (
        <div className="space-y-4">
          <div className="bg-[#FFFDF7]/95 border-2 border-amber-300 rounded-xl p-5 space-y-4 shadow-xs">
            <div>
              <h2 className="text-base font-bold text-[#4a0e17]">Matriks Konversi Skor Piagam &amp; Kepemimpinan</h2>
              <p className="text-xs text-[#78350f]">
                Konfigurasi poin kejuaraan dan SK kepemimpinan (OSIS/MPK/Pratama) sebagai komponen jalur prestasi.
              </p>
            </div>

            <div className="overflow-x-auto rounded-lg border border-amber-200">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-gradient-to-r from-amber-100 via-orange-50 to-emerald-50 border-b border-amber-300 text-[#4a0e17]">
                    <th className="py-2.5 px-3 font-bold">Kategori</th>
                    <th className="py-2.5 px-3 font-bold">Tingkat</th>
                    <th className="py-2.5 px-3 font-bold">Peringkat / Jabatan</th>
                    <th className="py-2.5 px-3 font-bold text-right">Poin Konfigurasi</th>
                    {canEdit && <th className="py-2.5 px-3 font-bold text-right">Simpan</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-amber-100 bg-white/90">
                  {sortedPiagam.map((item) => {
                    const val = piagamEdits[item.id] ?? item.points;
                    return (
                      <tr key={item.id} className="hover:bg-amber-50/70">
                        <td className="py-2.5 px-3 font-semibold text-[#4a0e17]">{item.category}</td>
                        <td className="py-2.5 px-3 text-[#78350f]">{item.level}</td>
                        <td className="py-2.5 px-3 text-[#4a0e17]">{item.rank}</td>
                        <td className="py-2.5 px-3 text-right">
                          {canEdit ? (
                            <input
                              type="number"
                              min={0}
                              max={200}
                              value={val}
                              onChange={(e) =>
                                setPiagamEdits((prev) => ({
                                  ...prev,
                                  [item.id]: Number(e.target.value),
                                }))
                              }
                              className="w-20 px-2 py-1 text-right font-mono tabular-nums border border-amber-300 rounded bg-white"
                            />
                          ) : (
                            <span className="font-mono tabular-nums font-bold text-[#4a0e17]">{item.points}</span>
                          )}
                        </td>
                        {canEdit && (
                          <td className="py-2.5 px-3 text-right">
                            <button
                              type="button"
                              disabled={savingId === item.id}
                              onClick={() => handleSavePiagamRow(item)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#4a0e17] border border-amber-300 bg-amber-100 rounded hover:bg-amber-200"
                            >
                              <Save className="w-3 h-3" />
                              Simpan
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {canEdit && (
            <form onSubmit={handleAddPiagam} className="sunda-kawung-surface border-2 border-amber-300 rounded-xl p-5 space-y-3 shadow-xs">
              <h3 className="text-sm font-bold text-[#4a0e17]">Tambah Aturan Skor Piagam / Kepemimpinan Baru</h3>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <select
                  value={newPiagam.category}
                  onChange={(e) => setNewPiagam({ ...newPiagam, category: e.target.value as AchievementCategory })}
                  className="px-3 py-2 text-xs border border-amber-300 rounded-lg bg-white"
                >
                  <option value="AKADEMIK">AKADEMIK</option>
                  <option value="NONAKADEMIK">NONAKADEMIK</option>
                  <option value="KEPEMIMPINAN">KEPEMIMPINAN</option>
                </select>
                <select
                  value={newPiagam.level}
                  onChange={(e) => setNewPiagam({ ...newPiagam, level: e.target.value as AchievementLevel })}
                  className="px-3 py-2 text-xs border border-amber-300 rounded-lg bg-white"
                >
                  <option value="INTERNASIONAL">INTERNASIONAL</option>
                  <option value="ASEAN">ASEAN</option>
                  <option value="NASIONAL">NASIONAL</option>
                  <option value="PROVINSI">PROVINSI</option>
                  <option value="KAB_KOTA">KAB_KOTA</option>
                  <option value="SEKOLAH">SEKOLAH</option>
                </select>
                <input
                  required
                  value={newPiagam.rank}
                  onChange={(e) => setNewPiagam({ ...newPiagam, rank: e.target.value })}
                  placeholder="Contoh: Juara 2 / Ketua OSIS"
                  className="px-3 py-2 text-xs border border-amber-300 rounded-lg bg-white"
                />
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={0}
                    max={200}
                    value={newPiagam.points}
                    onChange={(e) => setNewPiagam({ ...newPiagam, points: Number(e.target.value) })}
                    className="w-24 px-3 py-2 text-xs font-mono tabular-nums border border-amber-300 rounded-lg bg-white"
                  />
                  <button
                    type="submit"
                    className="flex-1 px-3 py-2 text-xs font-semibold text-amber-50 bg-gradient-to-r from-[#6b151b] to-[#9a3412] rounded-lg hover:brightness-110"
                  >
                    Tambah
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      )}

      {editingSchedule && (
        <div className="fixed inset-0 z-50 bg-[#2d160c]/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEditingSchedule}
            className="bg-[#FFFDF7] border-2 border-amber-400 rounded-xl w-full max-w-md overflow-hidden shadow-xl"
          >
            <div className="sunda-ornament-bar" />
            <div className="p-6 space-y-4">
              <h3 className="text-lg font-bold text-[#4a0e17]">Edit Tahapan Jadwal SPMB</h3>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Urutan</label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    required
                    value={editingSchedule.order}
                    onChange={(e) => setEditingSchedule({ ...editingSchedule, order: Number(e.target.value) })}
                    className="w-28 px-3 py-2 text-xs font-mono tabular-nums border border-amber-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Tahapan</label>
                  <input
                    required
                    value={editingSchedule.stage}
                    onChange={(e) => setEditingSchedule({ ...editingSchedule, stage: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-amber-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Tanggal / Jadwal</label>
                  <input
                    required
                    value={editingSchedule.dates}
                    onChange={(e) => setEditingSchedule({ ...editingSchedule, dates: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-amber-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Jalur</label>
                  <input
                    required
                    value={editingSchedule.track}
                    onChange={(e) => setEditingSchedule({ ...editingSchedule, track: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-amber-300 rounded-lg bg-white"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingSchedule(null)}
                  className="px-4 py-2 text-xs font-semibold text-[#4a0e17] bg-amber-50 border border-amber-300 rounded-lg hover:bg-amber-100"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingId === editingSchedule.id}
                  className="px-4 py-2 text-xs font-semibold text-amber-50 bg-gradient-to-r from-[#6b151b] to-[#9a3412] rounded-lg hover:brightness-110"
                >
                  Simpan Jadwal
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {editingRule && (
        <div className="fixed inset-0 z-50 bg-[#2d160c]/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveRule}
            className="bg-[#FFFDF7] border-2 border-amber-400 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-xl"
          >
            <div className="sunda-ornament-bar" />
            <div className="p-6 space-y-4">
              <h3 className="text-lg font-bold text-[#4a0e17]">Edit Aturan: {editingRule.title}</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Judul Aturan</label>
                  <input
                    required
                    value={editingRule.title}
                    onChange={(e) => setEditingRule({ ...editingRule, title: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-amber-300 rounded-lg bg-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Acuan / Dokumen Sumber</label>
                  <input
                    required
                    value={editingRule.sourceDocument}
                    onChange={(e) => setEditingRule({ ...editingRule, sourceDocument: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-amber-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Tahun Ajaran</label>
                  <input
                    required
                    value={editingRule.academicYear}
                    onChange={(e) => setEditingRule({ ...editingRule, academicYear: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-amber-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Ambang Minimal Rerata Rapor</label>
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    max={100}
                    value={editingRule.minRaporAvg}
                    onChange={(e) => setEditingRule({ ...editingRule, minRaporAvg: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-amber-300 rounded-lg bg-white"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-bold text-[#4a0e17]">Kuota Jalur (%)</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {Object.entries(editingRule.quotas).map(([k, v]) => (
                    <div key={k}>
                      <label className="block text-[11px] font-medium text-[#78350f] mb-0.5 truncate">{k}</label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={v}
                        onChange={(e) =>
                          setEditingRule({
                            ...editingRule,
                            quotas: { ...editingRule.quotas, [k]: Number(e.target.value) },
                          })
                        }
                        className="w-full px-2 py-1.5 text-xs font-mono tabular-nums border border-amber-300 rounded bg-white"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-bold text-[#4a0e17]">Bobot Komponen per Jalur (%)</div>
                {Object.entries(editingRule.pathwayWeights).map(([pathName, pw]) => (
                  <div key={pathName} className="p-3 bg-amber-50/80 border border-amber-300 rounded-lg space-y-2">
                    <div className="text-xs font-bold text-[#4a0e17]">{pathName}</div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[11px] text-[#78350f]">Rapor (%)</label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={pw.raporPct}
                          onChange={(e) =>
                            setEditingRule({
                              ...editingRule,
                              pathwayWeights: {
                                ...editingRule.pathwayWeights,
                                [pathName]: { ...pw, raporPct: Number(e.target.value) },
                              },
                            })
                          }
                          className="w-full px-2 py-1 text-xs font-mono tabular-nums border border-amber-300 rounded bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#78350f]">TKA (%)</label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={pw.tkaPct}
                          onChange={(e) =>
                            setEditingRule({
                              ...editingRule,
                              pathwayWeights: {
                                ...editingRule.pathwayWeights,
                                [pathName]: { ...pw, tkaPct: Number(e.target.value) },
                              },
                            })
                          }
                          className="w-full px-2 py-1 text-xs font-mono tabular-nums border border-amber-300 rounded bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#78350f]">Piagam (%)</label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={pw.piagamPct}
                          onChange={(e) =>
                            setEditingRule({
                              ...editingRule,
                              pathwayWeights: {
                                ...editingRule.pathwayWeights,
                                [pathName]: { ...pw, piagamPct: Number(e.target.value) },
                              },
                            })
                          }
                          className="w-full px-2 py-1 text-xs font-mono tabular-nums border border-amber-300 rounded bg-white"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingRule(null)}
                  className="px-4 py-2 text-xs font-semibold text-[#4a0e17] bg-amber-50 border border-amber-300 rounded-lg hover:bg-amber-100"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingId === editingRule.id}
                  className="px-4 py-2 text-xs font-semibold text-amber-50 bg-gradient-to-r from-[#6b151b] to-[#9a3412] rounded-lg hover:brightness-110"
                >
                  Simpan Perubahan Aturan
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {(editingSmk || showNewSmk) && (
        <div className="fixed inset-0 z-50 bg-[#2d160c]/60 flex items-center justify-center p-4">
          <form
            onSubmit={editingSmk ? handleSaveSmk : handleAddSmk}
            className="bg-[#FFFDF7] border-2 border-amber-400 rounded-xl w-full max-w-lg overflow-hidden shadow-xl"
          >
            <div className="sunda-ornament-bar" />
            <div className="p-6 space-y-4">
              <h3 className="text-lg font-bold text-[#4a0e17]">
                {editingSmk ? `Edit Bobot #${editingSmk.indexNo}` : 'Tambah Program Keahlian SMK'}
              </h3>
              {(() => {
                const target = editingSmk || newSmk;
                const setTarget = (next: any) =>
                  editingSmk ? setEditingSmk(next) : setNewSmk(next);
                return (
                  <div className="space-y-3">
                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Nomor Urut</label>
                        <input
                          type="number"
                          value={target.indexNo}
                          onChange={(e) => setTarget({ ...target, indexNo: Number(e.target.value) })}
                          className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-amber-300 rounded-lg bg-white"
                        />
                      </div>
                      <div className="col-span-2">
                        <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Bidang Keahlian</label>
                        <input
                          required
                          value={target.bidangKeahlian}
                          onChange={(e) => setTarget({ ...target, bidangKeahlian: e.target.value })}
                          className="w-full px-3 py-2 text-xs border border-amber-300 rounded-lg bg-white"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Program Keahlian</label>
                      <input
                        required
                        value={target.programKeahlian}
                        onChange={(e) => setTarget({ ...target, programKeahlian: e.target.value })}
                        className="w-full px-3 py-2 text-xs border border-amber-300 rounded-lg bg-white"
                      />
                    </div>
                    <div className="grid grid-cols-5 gap-2">
                      {(['bindo', 'mat', 'ipa', 'ips', 'bing'] as const).map((subj) => (
                        <div key={subj}>
                          <label className="block text-[11px] font-semibold text-[#4a0e17] mb-1 uppercase">
                            {subj} (%)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={target.weights[subj]}
                            onChange={(e) =>
                              setTarget({
                                ...target,
                                weights: { ...target.weights, [subj]: Number(e.target.value) },
                              })
                            }
                            className="w-full px-2 py-1.5 text-xs font-mono tabular-nums border border-amber-300 rounded bg-white"
                          />
                        </div>
                      ))}
                    </div>
                    <label className="flex items-center gap-2 text-xs font-medium text-[#4a0e17] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={target.isRombelCapped}
                        onChange={(e) => setTarget({ ...target, isRombelCapped: e.target.checked })}
                        className="accent-[#6b151b]"
                      />
                      Tandai sebagai jurusan dengan batas kuota rombel 20%
                    </label>
                  </div>
                );
              })()}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingSmk(null);
                    setShowNewSmk(false);
                  }}
                  className="px-4 py-2 text-xs font-semibold text-[#4a0e17] bg-amber-50 border border-amber-300 rounded-lg hover:bg-amber-100"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-amber-50 bg-gradient-to-r from-[#6b151b] to-[#9a3412] rounded-lg hover:brightness-110"
                >
                  Simpan Bobot SMK
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
      {editingScoreRange && (
        <div className="fixed inset-0 z-50 bg-[#2d160c]/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveScoreRangeModal}
            className="bg-[#FFFDF7] border-2 border-amber-400 rounded-xl w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-xl"
          >
            <div className="sunda-ornament-bar" />
            <div className="p-6 space-y-4">
              <h3 className="text-lg font-bold text-[#4a0e17]">
                {editingScoreRange.id ? 'Edit Rentang Nilai SPMB 2026' : 'Tambah Data Nilai SPMB Jabar 2026'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Nama Sekolah</label>
                  <input
                    required
                    value={editingScoreRange.schoolName}
                    onChange={(e) =>
                      setEditingScoreRange({ ...editingScoreRange, schoolName: e.target.value })
                    }
                    placeholder="Contoh: SMAN 1 Palimanan"
                    className="w-full px-3 py-2 text-xs border border-amber-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Kabupaten / Kota</label>
                  <input
                    required
                    value={editingScoreRange.regencyCity}
                    onChange={(e) =>
                      setEditingScoreRange({ ...editingScoreRange, regencyCity: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs border border-amber-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Cabang Dinas</label>
                  <input
                    required
                    value={editingScoreRange.cabangDinas}
                    onChange={(e) =>
                      setEditingScoreRange({ ...editingScoreRange, cabangDinas: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs border border-amber-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Jenjang</label>
                  <select
                    value={editingScoreRange.level}
                    onChange={(e) =>
                      setEditingScoreRange({ ...editingScoreRange, level: e.target.value as SchoolLevel })
                    }
                    className="w-full px-3 py-2 text-xs border border-amber-300 rounded-lg bg-white"
                  >
                    <option value="SMA">SMA</option>
                    <option value="SMK">SMK</option>
                    <option value="MA">MA</option>
                    <option value="PESANTREN">Pesantren</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Jalur Seleksi</label>
                  <input
                    required
                    value={editingScoreRange.pathway}
                    onChange={(e) =>
                      setEditingScoreRange({ ...editingScoreRange, pathway: e.target.value })
                    }
                    placeholder="Prestasi Nilai Rapor / MAUNG"
                    className="w-full px-3 py-2 text-xs border border-amber-300 rounded-lg bg-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Jurusan / Kelompok</label>
                  <input
                    required
                    value={editingScoreRange.majorOrGroup}
                    onChange={(e) =>
                      setEditingScoreRange({ ...editingScoreRange, majorOrGroup: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs border border-amber-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Nilai Terendah Lolos</label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    max={10000}
                    required
                    value={editingScoreRange.lowestScore}
                    onChange={(e) =>
                      setEditingScoreRange({ ...editingScoreRange, lowestScore: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-amber-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Nilai Tertinggi Lolos</label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    max={10000}
                    required
                    value={editingScoreRange.highestScore}
                    onChange={(e) =>
                      setEditingScoreRange({ ...editingScoreRange, highestScore: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-amber-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Satuan Skor</label>
                  <select
                    value={editingScoreRange.scoreUnit}
                    onChange={(e) =>
                      setEditingScoreRange({
                        ...editingScoreRange,
                        scoreUnit: e.target.value as SpmbScoreRange['scoreUnit'],
                      })
                    }
                    className="w-full px-3 py-2 text-xs border border-amber-300 rounded-lg bg-white"
                  >
                    <option value="RERATA_NILAI">Rerata Nilai (0–100)</option>
                    <option value="SKOR_AKHIR">Skor Akhir / Akumulasi</option>
                    <option value="JARAK_METER">Jarak Domisili (Meter)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Kuota Penerimaan</label>
                  <input
                    type="number"
                    min={0}
                    max={5000}
                    value={editingScoreRange.quota}
                    onChange={(e) =>
                      setEditingScoreRange({ ...editingScoreRange, quota: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-amber-300 rounded-lg bg-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">URL Sumber Portal Resmi</label>
                  <input
                    required
                    value={editingScoreRange.sourceUrl}
                    onChange={(e) =>
                      setEditingScoreRange({ ...editingScoreRange, sourceUrl: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs border border-amber-300 rounded-lg bg-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Catatan</label>
                  <input
                    value={editingScoreRange.notes || ''}
                    onChange={(e) =>
                      setEditingScoreRange({ ...editingScoreRange, notes: e.target.value })
                    }
                    placeholder="Contoh: Diambil dari pengumuman resmi Tahap 1 SPMB Jabar 2026"
                    className="w-full px-3 py-2 text-xs border border-amber-300 rounded-lg bg-white"
                  />
                </div>
                <label className="sm:col-span-2 flex items-center gap-2 text-xs font-semibold text-[#4a0e17] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingScoreRange.isVerifiedPortal}
                    onChange={(e) =>
                      setEditingScoreRange({ ...editingScoreRange, isVerifiedPortal: e.target.checked })
                    }
                    className="accent-[#6b151b]"
                  />
                  Tandai sudah diverifikasi langsung dari portal jabarprov.go.id/layanan/spmb2026
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingScoreRange(null)}
                  className="px-4 py-2 text-xs font-semibold text-[#4a0e17] bg-amber-50 border border-amber-300 rounded-lg hover:bg-amber-100"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-amber-50 bg-gradient-to-r from-[#6b151b] to-[#9a3412] rounded-lg hover:brightness-110"
                >
                  Simpan Nilai SPMB 2026
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(pendingDeleteRange)}
        title="Hapus Data Rentang Nilai SPMB 2026?"
        description={`Data nilai untuk "${pendingDeleteRange?.schoolName || ''}" (${pendingDeleteRange?.pathway || ''}) akan dihapus dari katalog aplikasi.`}
        confirmLabel="Ya, Hapus Data"
        tone="danger"
        onCancel={() => setPendingDeleteRange(null)}
        onConfirm={async () => {
          if (!pendingDeleteRange) return;
          await deleteSpmbScoreRange(pendingDeleteRange.id);
          setStatusMsg(`Data nilai "${pendingDeleteRange.schoolName}" berhasil dihapus.`);
          setPendingDeleteRange(null);
        }}
      />
    </div>
  );
};
