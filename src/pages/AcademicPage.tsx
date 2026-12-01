import React, { useEffect, useMemo, useState } from 'react';
import {
  AcademicRapor,
  AcademicTka,
  Achievement,
  AchievementCategory,
  AchievementLevel,
  DynamicTkaSubject,
  LeadershipPredicate,
  Official10Subjects,
  PiagamScoringConfig,
  SmkWeightConfig,
  Student,
} from '../types/sipena';
import { OFFICIAL_10_SUBJECTS } from '../data/officialSeeds';
import {
  computeOverallRaporSummary,
  computeSemesterRaporTotals,
  computeSmkWeightedScore,
  computeTkaAverage,
} from '../utils/calculations';
import {
  saveAcademicRapor,
  saveAcademicTka,
  saveAchievement,
} from '../services/firestoreService';
import { RaporTrendChart } from '../components/Charts';
import { Award, Plus, Save, Search, Trash2, Wrench } from 'lucide-react';

interface AcademicPageProps {
  student: Student | null;
  rapors: AcademicRapor[];
  tka?: AcademicTka;
  achievements: Achievement[];
  smkWeights: SmkWeightConfig[];
  piagamConfigs: PiagamScoringConfig[];
  currentUid: string;
}

const DEFAULT_SUBJECTS: Official10Subjects = {
  pai: 82,
  ppkn: 82,
  bindo: 82,
  mat: 82,
  ipa: 82,
  ips: 82,
  bing: 82,
  pjok: 84,
  informatika: 84,
  seniPrakarya: 84,
};

export const AcademicPage: React.FC<AcademicPageProps> = ({
  student,
  rapors,
  tka,
  achievements,
  smkWeights,
  piagamConfigs,
  currentUid,
}) => {
  const [selectedSem, setSelectedSem] = useState<1 | 2 | 3 | 4 | 5>(5);
  const [subjects, setSubjects] = useState<Official10Subjects>(DEFAULT_SUBJECTS);
  const [leadershipPredicate, setLeadershipPredicate] = useState<LeadershipPredicate>('BAIK');

  const [hasTkaScore, setHasTkaScore] = useState<boolean>(false);
  const [tkaBindo, setTkaBindo] = useState<number>(80);
  const [tkaMat, setTkaMat] = useState<number>(80);
  const [extraTka, setExtraTka] = useState<DynamicTkaSubject[]>([]);

  const [selectedSmkWeightId, setSelectedSmkWeightId] = useState<string>(smkWeights[0]?.id || 'smk_01');
  const [smkSearch, setSmkSearch] = useState('');
  const [smkBidangFilter, setSmkBidangFilter] = useState('ALL');
  const [achForm, setAchForm] = useState({
    category: 'AKADEMIK' as AchievementCategory,
    title: '',
    level: 'KAB_KOTA' as AchievementLevel,
    rank: 'Juara 1',
    certificateYear: 2026,
    isCuratedPuspresnas: true,
    score: 50,
  });
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!student) return;
    const found = rapors.find((r) => r.semester === selectedSem);
    if (found) {
      setSubjects(found.subjects);
      setLeadershipPredicate(found.leadershipPredicate || 'BAIK');
    } else {
      setSubjects(DEFAULT_SUBJECTS);
      setLeadershipPredicate('BAIK');
    }
  }, [student?.id, selectedSem, rapors]);

  useEffect(() => {
    if (tka) {
      setHasTkaScore(tka.hasTkaScore);
      setTkaBindo(tka.bahasaIndonesia);
      setTkaMat(tka.matematika);
      setExtraTka(tka.additionalSubjects || []);
    } else {
      setHasTkaScore(false);
      setTkaBindo(0);
      setTkaMat(0);
      setExtraTka([]);
    }
  }, [student?.id, tka]);

  const sortedSmkWeights = useMemo(
    () => [...smkWeights].sort((a, b) => a.indexNo - b.indexNo),
    [smkWeights]
  );

  const smkBidangOptions = useMemo(() => {
    const set = new Set<string>();
    sortedSmkWeights.forEach((w) => set.add(w.bidangKeahlian));
    return Array.from(set);
  }, [sortedSmkWeights]);

  const allSmkSimulations = useMemo(() => {
    const q = smkSearch.trim().toLowerCase();
    return sortedSmkWeights
      .filter((w) => {
        if (smkBidangFilter !== 'ALL' && w.bidangKeahlian !== smkBidangFilter) return false;
        if (q) {
          return (
            w.programKeahlian.toLowerCase().includes(q) ||
            w.bidangKeahlian.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .map((w) => ({
        weight: w,
        score: computeSmkWeightedScore(rapors, w),
      }));
  }, [sortedSmkWeights, smkBidangFilter, smkSearch, rapors]);

  if (!student) {
    return (
      <div className="sunda-kawung-surface border-2 border-amber-300 rounded-xl p-8 text-center text-sm text-[#4a0e17]">
        Pilih siswa terlebih dahulu pada menu <strong>Data Siswa</strong> atau bilah atas untuk mengelola nilai rapor dan TKA.
      </div>
    );
  }

  const raporSummary = computeOverallRaporSummary(rapors);
  const currentSemPreview = computeSemesterRaporTotals(subjects);
  const tkaEval = computeTkaAverage(tka);
  const activeSmkWeight = sortedSmkWeights.find((w) => w.id === selectedSmkWeightId) || sortedSmkWeights[0];
  const smkWeightedPreview = activeSmkWeight ? computeSmkWeightedScore(rapors, activeSmkWeight) : 0;

  const authUids = Array.from(new Set([...student.authorizedUids, currentUid]));

  const handleSaveRapor = async () => {
    const { totalScore, averageScore } = computeSemesterRaporTotals(subjects);
    await saveAcademicRapor({
      id: `${student.id}_sem${selectedSem}`,
      studentId: student.id,
      semester: selectedSem,
      academicYear: student.academicYear,
      subjects,
      totalScore,
      averageScore,
      leadershipPredicate,
      ownerUid: student.ownerUid,
      authorizedUids: authUids,
    });
    setStatusMsg(`Nilai rapor Semester ${selectedSem} (${student.name}) berhasil disimpan.`);
  };

  const handleSaveTka = async () => {
    const allVals = [tkaBindo, tkaMat, ...extraTka.map((e) => Number(e.score || 0))];
    const avg = hasTkaScore ? Number((allVals.reduce((a, b) => a + b, 0) / allVals.length).toFixed(2)) : 0;
    await saveAcademicTka({
      studentId: student.id,
      hasTkaScore,
      bahasaIndonesia: hasTkaScore ? Number(tkaBindo) : 0,
      matematika: hasTkaScore ? Number(tkaMat) : 0,
      additionalSubjects: hasTkaScore ? extraTka : [],
      averageTka: avg,
      ownerUid: student.ownerUid,
      authorizedUids: authUids,
    });
    setStatusMsg(`Data TKA untuk ${student.name} berhasil diperbarui.`);
  };

  const handleAddAchievement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!achForm.title.trim()) return;
    const matchedConfig = piagamConfigs.find(
      (c) => c.category === achForm.category && c.level === achForm.level
    );
    await saveAchievement({
      id: `${student.id}_ach_${Date.now()}`,
      studentId: student.id,
      category: achForm.category,
      title: achForm.title.trim(),
      level: achForm.level,
      rank: achForm.rank.trim(),
      certificateYear: Number(achForm.certificateYear),
      isCuratedPuspresnas: achForm.isCuratedPuspresnas,
      score: Number(achForm.score || matchedConfig?.points || 40),
      ownerUid: student.ownerUid,
      authorizedUids: authUids,
    });
    setAchForm({ ...achForm, title: '' });
    setStatusMsg('Prestasi/piagam berhasil ditambahkan.');
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-gradient-to-r from-[#5c111b] via-[#7c1d24] to-[#065f46] text-amber-50 border-2 border-amber-400/70 p-5 shadow-sm">
        <h1 className="text-xl sm:text-2xl font-bold text-amber-50">Analisis Nilai Rapor, TKA &amp; Prestasi</h1>
        <p className="text-xs sm:text-sm text-amber-100/90 mt-0.5">
          Siswa aktif: <strong className="text-amber-200">{student.name}</strong> ({student.classSection}) · 10 Mata Pelajaran Resmi Kurikulum Merdeka (Juknis SPMB 2026 hal. 25).
        </p>
      </div>

      {statusMsg && (
        <div className="p-3 rounded-lg bg-emerald-100 border border-emerald-400 text-xs font-medium text-emerald-950 flex items-center justify-between">
          <span>{statusMsg}</span>
          <button type="button" onClick={() => setStatusMsg(null)} className="font-semibold underline">
            Tutup
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-[#FFFDF7]/95 border-2 border-amber-300 rounded-xl p-6 space-y-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold text-[#4a0e17]">Input Nilai Rapor per Semester (1–5)</h2>
            <div className="flex items-center gap-1 p-1 bg-amber-100/80 border border-amber-300 rounded-lg">
              {([1, 2, 3, 4, 5] as const).map((sem) => (
                <button
                  key={sem}
                  type="button"
                  onClick={() => setSelectedSem(sem)}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors ${
                    selectedSem === sem
                      ? 'bg-gradient-to-r from-[#6b151b] to-[#9a3412] text-amber-50 shadow-xs'
                      : 'text-[#5c111b] hover:text-[#4a0e17]'
                  }`}
                >
                  Sem {sem}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {OFFICIAL_10_SUBJECTS.map((subj) => (
              <div
                key={subj.key}
                className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-amber-50/50 border border-amber-200"
              >
                <label className="text-xs font-semibold text-[#4a0e17]">{subj.label}</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={0.5}
                  value={subjects[subj.key]}
                  onChange={(e) =>
                    setSubjects({
                      ...subjects,
                      [subj.key]: Math.min(100, Math.max(0, Number(e.target.value))),
                    })
                  }
                  className="w-20 px-2.5 py-1.5 text-sm font-mono tabular-nums text-right border border-amber-300 rounded-md bg-white text-[#2d160c]"
                />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-amber-200">
            <div>
              <label className="block text-xs font-semibold text-[#4a0e17] mb-1">
                Predikat Kepemimpinan / Organisasi (Rapor)
              </label>
              <select
                value={leadershipPredicate}
                onChange={(e) => setLeadershipPredicate(e.target.value as LeadershipPredicate)}
                className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white text-[#2d160c]"
              >
                <option value="SANGAT_BAIK">Sangat Baik</option>
                <option value="BAIK">Baik (Syarat Min. MAUNG Kepemimpinan)</option>
                <option value="CUKUP">Cukup</option>
                <option value="KURANG">Kurang</option>
                <option value="TIDAK_ADA">Tidak Ada</option>
              </select>
            </div>

            <div className="flex items-end justify-between bg-gradient-to-r from-amber-100 to-orange-50 border border-amber-300 rounded-lg p-3">
              <div>
                <div className="text-xs font-medium text-[#5c111b]">Rerata Sem {selectedSem}</div>
                <div className="text-xl font-bold font-mono tabular-nums text-[#6b151b]">
                  {currentSemPreview.averageScore.toFixed(2)}
                </div>
              </div>
              <button
                type="button"
                onClick={handleSaveRapor}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-amber-50 bg-gradient-to-r from-[#6b151b] to-[#9a3412] rounded-lg hover:brightness-110 whitespace-nowrap shrink-0"
              >
                <Save className="w-4 h-4" />
                Simpan Sem {selectedSem}
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="bg-[#FFFDF7]/95 border-2 border-amber-300 rounded-xl p-6 space-y-4 shadow-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#4a0e17]">Tren Nilai Rapor Sem 1–5</h2>
              <span className="text-xs font-mono font-bold text-[#065f46]">
                Rerata Total: {raporSummary.overallAverage.toFixed(2)}
              </span>
            </div>
            <RaporTrendChart
              semesters={rapors.map((r) => ({ semester: r.semester, averageScore: r.averageScore }))}
            />
            {activeSmkWeight && (
              <div className="p-3 bg-amber-50/80 border border-amber-300 rounded-lg space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#4a0e17]">Simulasi Nilai Berbobot SMK (Fokus):</span>
                  <span className="text-sm font-bold font-mono tabular-nums text-[#6b151b]">
                    {smkWeightedPreview.toFixed(2)}
                  </span>
                </div>
                <select
                  value={selectedSmkWeightId}
                  onChange={(e) => setSelectedSmkWeightId(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs border border-amber-300 rounded-md bg-white text-[#2d160c]"
                >
                  {sortedSmkWeights.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.indexNo}. {w.programKeahlian} — {w.bidangKeahlian}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="bg-[#FFFDF7]/95 border-2 border-amber-300 rounded-xl p-6 space-y-4 shadow-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#4a0e17]">Nilai TKA SMP (Skala 0–100)</h2>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#4a0e17] cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasTkaScore}
                  onChange={(e) => setHasTkaScore(e.target.checked)}
                  className="rounded border-amber-400 text-[#6b151b]"
                />
                Sudah Memiliki Nilai TKA
              </label>
            </div>

            {!hasTkaScore ? (
              <p className="text-xs text-amber-950 bg-amber-100/80 border border-amber-300 rounded-lg p-3 leading-relaxed">
                Status TKA belum tersedia. Menurut Kepgub Jabar 2026, jalur <strong>SMA Prestasi Rapor / Akademik</strong> &amp; <strong>SMA MAUNG Akademik</strong> tidak dapat dianalisis tanpa nilai TKA, namun jalur <strong>Domisili</strong>, <strong>Afirmasi</strong>, dan <strong>SMK (Tanpa TKA)</strong> tetap dihitung.
              </p>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Bahasa Indonesia</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={tkaBindo}
                      onChange={(e) => setTkaBindo(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-amber-300 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Matematika</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={tkaMat}
                      onChange={(e) => setTkaMat(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-amber-300 rounded-lg bg-white"
                    />
                  </div>
                </div>

                {extraTka.map((ex, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Mapel Tambahan"
                      value={ex.name}
                      onChange={(e) => {
                        const copy = [...extraTka];
                        copy[idx].name = e.target.value;
                        setExtraTka(copy);
                      }}
                      className="flex-1 px-3 py-1.5 text-xs border border-amber-300 rounded-lg bg-white"
                    />
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={ex.score}
                      onChange={(e) => {
                        const copy = [...extraTka];
                        copy[idx].score = Number(e.target.value);
                        setExtraTka(copy);
                      }}
                      className="w-20 px-2.5 py-1.5 text-xs font-mono border border-amber-300 rounded-lg bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => setExtraTka(extraTka.filter((_, i) => i !== idx))}
                      className="p-1.5 text-rose-700 hover:bg-rose-50 rounded-md"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={() => setExtraTka([...extraTka, { name: 'IPA / Tambahan', score: 80 }])}
                  className="text-xs font-semibold text-[#6b151b] hover:underline"
                >
                  + Tambah Mapel TKA Dinamis
                </button>
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <div className="text-xs text-stone-700">
                Rerata TKA:{' '}
                <strong className="font-mono text-[#4a0e17]">
                  {tkaEval.hasTka && tkaEval.averageTka !== null ? tkaEval.averageTka.toFixed(2) : '-'}
                </strong>
              </div>
              <button
                type="button"
                onClick={handleSaveTka}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#065f46] to-[#047857] rounded-lg hover:brightness-110 whitespace-nowrap shrink-0"
              >
                <Save className="w-4 h-4" />
                Simpan TKA
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Daftar Lengkap Semua Jurusan SMK di Indonesia + Simulasi Nilai Berbobot SMK di Pojok Kanan */}
      <div className="bg-[#FFFDF7]/95 border-2 border-amber-300 rounded-xl p-6 space-y-4 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Wrench className="w-5 h-5 text-[#7c1d24] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-bold text-[#4a0e17]">
                Simulasi Nilai Berbobot SMK — Seluruh Jurusan SMK di Indonesia ({allSmkSimulations.length} dari {sortedSmkWeights.length} Program Keahlian)
              </h2>
              <p className="text-xs text-[#78350f]">
                Mencakup seluruh 10 Bidang Keahlian Spektrum Keahlian SMK Nasional. Simulasi skor berbobot dari nilai rapor {student.name} ditampilkan langsung di pojok kanan tiap jurusan.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-amber-700 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={smkSearch}
                onChange={(e) => setSmkSearch(e.target.value)}
                placeholder="Cari jurusan SMK..."
                className="pl-8 pr-3 py-1.5 text-xs border border-amber-300 rounded-lg bg-white text-[#2d160c] w-48"
              />
            </div>
            <select
              value={smkBidangFilter}
              onChange={(e) => setSmkBidangFilter(e.target.value)}
              className="px-3 py-1.5 text-xs border border-amber-300 rounded-lg bg-white text-[#4a0e17] font-semibold"
            >
              <option value="ALL">Semua Bidang Keahlian ({sortedSmkWeights.length})</option>
              {smkBidangOptions.map((bid) => (
                <option key={bid} value={bid}>
                  {bid}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[540px] overflow-y-auto pr-1">
          {allSmkSimulations.map(({ weight, score }) => {
            const isSelected = activeSmkWeight?.id === weight.id;
            return (
              <button
                key={weight.id}
                type="button"
                onClick={() => setSelectedSmkWeightId(weight.id)}
                className={`w-full text-left flex items-center justify-between gap-4 p-3.5 rounded-xl border transition-all ${
                  isSelected
                    ? 'bg-gradient-to-r from-amber-100/90 to-orange-50 border-amber-500 shadow-xs'
                    : 'bg-white/95 border-amber-200 hover:bg-amber-50/70'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono font-bold text-[#78350f]">#{weight.indexNo}</span>
                    <span className="text-sm font-bold text-[#2d160c] truncate">{weight.programKeahlian}</span>
                  </div>
                  <div className="text-xs font-semibold text-[#065f46] mt-0.5">{weight.bidangKeahlian}</div>
                  <div className="text-[11px] text-stone-600 mt-0.5">
                    Bobot: B.IND ×{weight.weights.bindo} · MAT ×{weight.weights.mat} · IPA ×{weight.weights.ipa} · IPS ×{weight.weights.ips} · B.ING ×{weight.weights.bing}
                  </div>
                </div>

                <div className="text-right shrink-0 pl-3 border-l border-amber-200">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-[#78350f]">
                    Simulasi Nilai Berbobot SMK
                  </div>
                  <div className="text-lg font-extrabold font-mono tabular-nums text-[#6b151b]">
                    {score.toFixed(2)}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="bg-[#FFFDF7]/95 border-2 border-amber-300 rounded-xl p-6 space-y-4 shadow-xs">
        <div className="flex items-center gap-2">
          <Award className="w-5 h-5 text-[#7c1d24]" />
          <h2 className="text-base font-bold text-[#4a0e17]">Catatan Prestasi, Piagam &amp; Kepemimpinan (Maks. 3 Tahun Terakhir)</h2>
        </div>

        <form onSubmit={handleAddAchievement} className="grid grid-cols-1 sm:grid-cols-6 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Kategori</label>
            <select
              value={achForm.category}
              onChange={(e) => setAchForm({ ...achForm, category: e.target.value as AchievementCategory })}
              className="w-full px-2.5 py-2 text-xs border border-amber-300 rounded-lg bg-white"
            >
              <option value="AKADEMIK">Akademik</option>
              <option value="NONAKADEMIK">Nonakademik</option>
              <option value="KEPEMIMPINAN">Kepemimpinan (OSIS/MPK/Pratama)</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Nama Kejuaraan / Jabatan</label>
            <input
              required
              value={achForm.title}
              onChange={(e) => setAchForm({ ...achForm, title: e.target.value })}
              placeholder="Contoh: OSN Matematika / Ketua OSIS"
              className="w-full px-3 py-2 text-xs border border-amber-300 rounded-lg bg-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Tingkat</label>
            <select
              value={achForm.level}
              onChange={(e) => setAchForm({ ...achForm, level: e.target.value as AchievementLevel })}
              className="w-full px-2.5 py-2 text-xs border border-amber-300 rounded-lg bg-white"
            >
              <option value="INTERNASIONAL">Internasional</option>
              <option value="ASEAN">ASEAN</option>
              <option value="NASIONAL">Nasional</option>
              <option value="PROVINSI">Provinsi</option>
              <option value="KAB_KOTA">Kab/Kota</option>
              <option value="SEKOLAH">Sekolah (OSIS/MPK)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Skor Konversi</label>
            <input
              type="number"
              min={0}
              max={200}
              value={achForm.score}
              onChange={(e) => setAchForm({ ...achForm, score: Number(e.target.value) })}
              className="w-full px-3 py-2 text-xs font-mono border border-amber-300 rounded-lg bg-white"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-amber-50 bg-gradient-to-r from-[#6b151b] to-[#9a3412] rounded-lg hover:brightness-110 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Tambah Prestasi
          </button>
        </form>

        <div className="overflow-x-auto rounded-lg border border-amber-200">
          <table className="w-full text-left border-collapse text-xs bg-white/90">
            <thead className="bg-gradient-to-r from-amber-100 via-orange-50 to-emerald-50 border-b border-amber-300 text-[#4a0e17]">
              <tr>
                <th className="py-2.5 px-3 font-bold">Kategori</th>
                <th className="py-2.5 px-3 font-bold">Prestasi / Jabatan</th>
                <th className="py-2.5 px-3 font-bold">Tingkat</th>
                <th className="py-2.5 px-3 font-bold">Tahun</th>
                <th className="py-2.5 px-3 text-right font-bold">Skor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-amber-100">
              {achievements.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-4 text-center text-stone-600">
                    Belum ada catatan piagam atau kepemimpinan untuk siswa ini.
                  </td>
                </tr>
              ) : (
                achievements.map((a) => (
                  <tr key={a.id} className="hover:bg-amber-50/70">
                    <td className="py-2.5 px-3 font-semibold text-[#4a0e17]">{a.category}</td>
                    <td className="py-2.5 px-3 text-[#2d160c]">{a.title} ({a.rank})</td>
                    <td className="py-2.5 px-3 text-stone-700">{a.level}</td>
                    <td className="py-2.5 px-3 font-mono">{a.certificateYear}</td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-[#065f46]">{a.score}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
