import React, { useEffect, useMemo, useState } from 'react';
import {
  ParentApproval,
  PlannedSchoolChoice,
  School,
  SchoolLevel,
  SpmbScoreRange,
  Student,
  StudentLocation,
  UserRole,
} from '../types/sipena';
import { INITIAL_SPMB_SCORE_RANGES, SPMB_JABAR_PORTAL_URL } from '../data/officialSeeds';
import {
  haversineKm,
  resolveSchoolProvince,
  resolveStudentProvince,
} from '../utils/calculations';
import { saveParentApproval } from '../services/firestoreService';
import { ConfirmModal } from '../components/ConfirmModal';
import { UniversityProgramSelector } from '../components/UniversityProgramSelector';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Building2,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  Lock,
  MapPin,
  Plus,
  Save,
  Search,
  Trash2,
} from 'lucide-react';

interface StudentSchoolPlanPageProps {
  student: Student | null;
  location?: StudentLocation;
  schools: School[];
  spmbScoreRanges?: SpmbScoreRange[];
  approvals: ParentApproval[];
  activeRole: UserRole;
  currentUid: string;
  onNavigate?: (tab: string) => void;
}

const JENJANG_OPTIONS: {
  level: SchoolLevel;
  title: string;
  subtitle: string;
}[] = [
  { level: 'SMA', title: 'SMA', subtitle: 'Sekolah Menengah Atas (maks. 3 pilihan)' },
  { level: 'SMK', title: 'SMK', subtitle: 'Sekolah Menengah Kejuruan + pilih jurusan (maks. 3)' },
  { level: 'MA', title: 'MA', subtitle: 'Madrasah Aliyah (maks. 3 pilihan)' },
  { level: 'PESANTREN', title: 'Pondok Pesantren', subtitle: 'Satuan Pendidikan Pesantren (maks. 3 pilihan)' },
];

function formatRangeBounds(r: Pick<SpmbScoreRange, 'lowestScore' | 'highestScore' | 'scoreUnit'>): string {
  if (r.scoreUnit === 'JARAK_METER') {
    return `Terendah ${r.lowestScore} m – Tertinggi ${r.highestScore} m`;
  }
  if (r.scoreUnit === 'SKOR_AKHIR') {
    return `Terendah ${r.lowestScore} – Tertinggi ${r.highestScore} (Skor Akhir)`;
  }
  return `Terendah ${r.lowestScore} – Tertinggi ${r.highestScore}`;
}

export const StudentSchoolPlanPage: React.FC<StudentSchoolPlanPageProps> = ({
  student,
  location,
  schools,
  spmbScoreRanges = [],
  approvals,
  activeRole,
  currentUid,
  onNavigate,
}) => {
  const existing = student ? approvals.find((a) => a.studentId === student.id) : undefined;
  const studentProvince = resolveStudentProvince(student, location);

  const [selectedLevel, setSelectedLevel] = useState<SchoolLevel>('SMA');
  const [pendingLevelSwitch, setPendingLevelSwitch] = useState<SchoolLevel | null>(null);
  const [choices, setChoices] = useState<PlannedSchoolChoice[]>([]);
  const [intendedUniversity, setIntendedUniversity] = useState('');
  const [intendedMajor, setIntendedMajor] = useState('');

  const [search, setSearch] = useState('');
  const [cityFilter, setCityFilter] = useState('ALL');
  const [maungOnly, setMaungOnly] = useState(false);

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    setErrorMsg(null);
    setStatusMsg(null);

    if (!student) {
      setChoices([]);
      return;
    }

    if (existing?.schoolChoices && existing.schoolChoices.length > 0) {
      const targetLvl = existing.plannedLevel || existing.schoolChoices[0].level;
      setSelectedLevel(targetLvl);
      const validSameProv = existing.schoolChoices
        .filter(
          (c) =>
            c.level === targetLvl &&
            c.province.toLowerCase() === studentProvince.toLowerCase()
        )
        .slice(0, 3);
      setChoices(validSameProv);
      setIntendedUniversity(existing.intendedUniversity || '');
      setIntendedMajor(existing.intendedMajor || '');
      return;
    }

    if (existing?.selectedSchools && existing.selectedSchools.length > 0) {
      const matchedSchools = existing.selectedSchools
        .map((label) =>
          schools.find(
            (s) =>
              resolveSchoolProvince(s).toLowerCase() === studentProvince.toLowerCase() &&
              (s.name === label || label.startsWith(`${s.name} —`))
          )
        )
        .filter((s): s is School => Boolean(s));

      if (matchedSchools.length > 0) {
        const inferredLevel = existing.plannedLevel || matchedSchools[0].level;
        const uniformChoices: PlannedSchoolChoice[] = matchedSchools
          .filter((s) => s.level === inferredLevel)
          .slice(0, 3)
          .map((s) => ({
            schoolId: s.id,
            schoolName: s.name,
            level: s.level,
            province: resolveSchoolProvince(s),
            major: s.level === 'SMK' ? s.majors[0] || '' : undefined,
          }));
        setSelectedLevel(inferredLevel);
        setChoices(uniformChoices);
      } else {
        setSelectedLevel(existing.plannedLevel || 'SMA');
        setChoices([]);
      }
      setIntendedUniversity(existing.intendedUniversity || '');
      setIntendedMajor(existing.intendedMajor || '');
      return;
    }

    setSelectedLevel('SMA');
    setChoices([]);
    setIntendedUniversity('');
    setIntendedMajor('');
  }, [student?.id, existing, schools, studentProvince]);

  const sameProvinceSchools = useMemo(
    () =>
      schools.filter(
        (s) => resolveSchoolProvince(s).toLowerCase() === studentProvince.toLowerCase()
      ),
    [schools, studentProvince]
  );

  const effectiveScoreRanges = useMemo(() => {
    if (spmbScoreRanges.length > 15) return spmbScoreRanges;
    const byId = new Map<string, SpmbScoreRange>();
    for (const r of INITIAL_SPMB_SCORE_RANGES) {
      byId.set(r.id, r);
    }
    for (const r of spmbScoreRanges) {
      byId.set(r.id, r);
    }
    return Array.from(byId.values());
  }, [spmbScoreRanges]);

  const otherProvinceCount = schools.length - sameProvinceSchools.length;

  const availableCities = useMemo(() => {
    const set = new Set<string>();
    sameProvinceSchools
      .filter((s) => s.level === selectedLevel)
      .forEach((s) => {
        if (s.regencyCity) set.add(s.regencyCity);
      });
    return Array.from(set).sort();
  }, [sameProvinceSchools, selectedLevel]);

  useEffect(() => {
    if (cityFilter !== 'ALL' && !availableCities.includes(cityFilter)) {
      setCityFilter('ALL');
    }
  }, [availableCities, cityFilter]);

  const filteredSchools = useMemo(() => {
    return sameProvinceSchools
      .filter((s) => {
        if (s.level !== selectedLevel) return false;
        if (cityFilter !== 'ALL' && s.regencyCity !== cityFilter) return false;
        if (maungOnly && !s.isMaung) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          return (
            s.name.toLowerCase().includes(q) ||
            (s.npsn || '').toLowerCase().includes(q) ||
            s.regencyCity.toLowerCase().includes(q) ||
            (s.district || '').toLowerCase().includes(q) ||
            s.majors.some((m) => m.toLowerCase().includes(q))
          );
        }
        return true;
      })
      .map((s) => ({
        school: s,
        distanceKm:
          location && typeof location.latitude === 'number' && typeof location.longitude === 'number'
            ? haversineKm(location.latitude, location.longitude, s.latitude, s.longitude)
            : null,
      }))
      .sort((a, b) => {
        if (a.distanceKm !== null && b.distanceKm !== null) return a.distanceKm - b.distanceKm;
        return a.school.name.localeCompare(b.school.name);
      });
  }, [sameProvinceSchools, selectedLevel, cityFilter, maungOnly, search, location]);

  if (!student) {
    return (
      <div className="sunda-kawung-surface border-2 border-amber-300 rounded-xl p-8 text-center text-sm font-medium text-[#4a0e17] shadow-xs">
        Pilih atau hubungkan profil siswa terlebih dahulu untuk mengisi rencana pilihan sekolah lanjutan.
      </div>
    );
  }

  const canEditPlan = activeRole !== 'ORANG_TUA';

  const handleSelectLevel = (nextLevel: SchoolLevel) => {
    if (!canEditPlan || nextLevel === selectedLevel) return;
    if (choices.length > 0) {
      setPendingLevelSwitch(nextLevel);
      return;
    }
    setSelectedLevel(nextLevel);
    setErrorMsg(null);
    setStatusMsg(null);
  };

  const confirmSwitchLevel = () => {
    if (!pendingLevelSwitch) return;
    setSelectedLevel(pendingLevelSwitch);
    setChoices([]);
    setPendingLevelSwitch(null);
    setErrorMsg(null);
    setStatusMsg('Jenjang tujuan diubah. Silakan pilih maksimal 3 sekolah pada jenjang baru.');
  };

  const handleAddSchool = (school: School) => {
    if (!canEditPlan) return;
    setErrorMsg(null);
    setStatusMsg(null);

    const schoolProv = resolveSchoolProvince(school);
    if (schoolProv.toLowerCase() !== studentProvince.toLowerCase()) {
      setErrorMsg(
        `Sekolah "${school.name}" berada di Provinsi ${schoolProv}, berbeda dengan provinsi Anda (${studentProvince}).`
      );
      return;
    }

    if (school.level !== selectedLevel) {
      setErrorMsg(
        `Anda sedang memilih jenjang ${selectedLevel}. Hanya sekolah jenjang ${selectedLevel} yang dapat ditambahkan.`
      );
      return;
    }

    if (choices.some((c) => c.schoolId === school.id)) {
      setErrorMsg(`Sekolah "${school.name}" sudah ada dalam daftar pilihan Anda.`);
      return;
    }

    if (choices.length >= 3) {
      setErrorMsg('Batas maksimal adalah 3 pilihan sekolah. Hapus salah satu pilihan terlebih dahulu untuk mengganti.');
      return;
    }

    setChoices((prev) => [
      ...prev,
      {
        schoolId: school.id,
        schoolName: school.name,
        level: school.level,
        province: schoolProv,
        major: school.level === 'SMK' ? '' : undefined,
      },
    ]);
  };

  const handleRemoveChoice = (schoolId: string) => {
    if (!canEditPlan) return;
    setChoices((prev) => prev.filter((c) => c.schoolId !== schoolId));
    setErrorMsg(null);
  };

  const handleMoveChoice = (index: number, direction: -1 | 1) => {
    if (!canEditPlan) return;
    const nextIdx = index + direction;
    if (nextIdx < 0 || nextIdx >= choices.length) return;
    const copy = [...choices];
    const temp = copy[index];
    copy[index] = copy[nextIdx];
    copy[nextIdx] = temp;
    setChoices(copy);
  };

  const handleChangeMajor = (schoolId: string, majorValue: string) => {
    if (!canEditPlan) return;
    setChoices((prev) =>
      prev.map((c) => (c.schoolId === schoolId ? { ...c, major: majorValue } : c))
    );
    setErrorMsg(null);
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditPlan) return;
    setErrorMsg(null);
    setStatusMsg(null);

    if (choices.length === 0) {
      setErrorMsg(`Pilih minimal 1 dan maksimal 3 sekolah jenjang ${selectedLevel} di Provinsi ${studentProvince}.`);
      return;
    }

    if (choices.length > 3) {
      setErrorMsg('Maksimal hanya boleh 3 pilihan sekolah.');
      return;
    }

    for (const c of choices) {
      if (c.level !== selectedLevel) {
        setErrorMsg('Semua pilihan sekolah harus berada pada satu jenjang yang sama.');
        return;
      }
      if (c.province.toLowerCase() !== studentProvince.toLowerCase()) {
        setErrorMsg(`Pilihan sekolah "${c.schoolName}" tidak sesuai dengan provinsi domisili (${studentProvince}).`);
        return;
      }
      if (selectedLevel === 'SMK') {
        const matched = schools.find((s) => s.id === c.schoolId);
        const allowedMajors = matched?.majors || [];
        if (!c.major || !c.major.trim()) {
          setErrorMsg(`Anda wajib memilih jurusan / program keahlian untuk "${c.schoolName}".`);
          return;
        }
        if (allowedMajors.length > 0 && !allowedMajors.includes(c.major)) {
          setErrorMsg(`Jurusan "${c.major}" tidak terdaftar pada "${c.schoolName}".`);
          return;
        }
      }
    }

    const formattedSelectedSchools = choices.map((c) =>
      c.level === 'SMK' && c.major
        ? `${c.schoolName} — ${c.major}`
        : c.major
          ? `${c.schoolName} (${c.major})`
          : c.schoolName
    );

    const hasMaungSelected = choices.some((c) => schools.find((s) => s.id === c.schoolId)?.isMaung);
    if (hasMaungSelected && !intendedUniversity.trim()) {
      setErrorMsg('Karena Anda memilih Sekolah MAUNG, isi rencana Target Perguruan Tinggi terlebih dahulu.');
      return;
    }

    setSaving(true);
    try {
      const id = existing?.id || `app_${student.id}`;
      const authUids = Array.from(new Set([...student.authorizedUids, currentUid]));
      await saveParentApproval({
        id,
        studentId: student.id,
        parentUid: existing?.parentUid || student.parentUid || currentUid,
        parentName: existing?.parentName || 'Orang Tua / Wali',
        plannedLevel: selectedLevel,
        studentProvince,
        schoolChoices: choices,
        selectedSchools: formattedSelectedSchools,
        intendedUniversity: intendedUniversity.trim(),
        intendedMajor: intendedMajor.trim(),
        status: 'PENDING',
        parentNotes: existing?.parentNotes || '',
        authorizedUids: authUids,
      });
      setStatusMsg(
        `Rencana ${choices.length} sekolah jenjang ${selectedLevel} (Provinsi ${studentProvince}) berhasil disimpan dan diajukan ke Persetujuan Orang Tua.`
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal menyimpan rencana pilihan sekolah.');
    } finally {
      setSaving(false);
    }
  };

  const levelCounts = useMemo(() => {
    const counts: Record<SchoolLevel, number> = { SMA: 0, SMK: 0, MA: 0, PESANTREN: 0 };
    sameProvinceSchools.forEach((s) => {
      counts[s.level] = (counts[s.level] || 0) + 1;
    });
    return counts;
  }, [sameProvinceSchools]);

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-gradient-to-r from-[#5c111b] via-[#7c1d24] to-[#1e2952] text-amber-50 border-2 border-amber-400/70 p-5 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-amber-50">
            Rencana Pilihan Sekolah Siswa
          </h1>
          <p className="text-xs sm:text-sm text-amber-100/90 mt-1">
            Siswa: <strong className="text-white">{student.name}</strong> ({student.classSection}) · Pilih tepat <strong>1 jenjang</strong> (SMA, SMK, MA, atau Pondok Pesantren) dan maksimal <strong>3 sekolah</strong> di Provinsi <strong className="text-amber-200">{studentProvince}</strong>.
          </p>
        </div>

        <div className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-amber-300/20 border border-amber-300/70 text-xs font-semibold text-amber-100 shrink-0 self-start md:self-center">
          <Lock className="w-4 h-4 text-amber-300 shrink-0" />
          <span>Wilayah Terkunci: {studentProvince}</span>
        </div>
      </div>

      {existing?.status === 'REVISION_NEEDED' && (
        <div className="p-4 rounded-xl bg-amber-100 border-2 border-amber-500 text-xs text-[#4a0e17] flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-[#7c1d24] shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">Orang Tua Meminta Revisi Pilihan Sekolah</div>
            <div className="mt-0.5">Catatan Orang Tua: {existing.parentNotes || 'Silakan sesuaikan pilihan sekolah.'}</div>
          </div>
        </div>
      )}

      {existing?.status === 'APPROVED' && (
        <div className="p-4 rounded-xl bg-emerald-50 border-2 border-emerald-400 text-xs text-emerald-950 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-[#065f46] shrink-0 mt-0.5" />
            <div>
              <div className="font-bold">Rencana Pilihan Sekolah Telah Disetujui Orang Tua</div>
              <div className="mt-0.5">
                Disetujui oleh {existing.parentName}. Jika Anda mengubah pilihan sekolah dan menyimpannya lagi, status persetujuan akan diperbarui menjadi menunggu tinjauan ulang orang tua.
              </div>
            </div>
          </div>
        </div>
      )}

      {!canEditPlan && (
        <div className="p-3.5 rounded-lg bg-amber-50 border-2 border-amber-300 text-xs font-medium text-[#4a0e17]">
          Mode baca untuk Orang Tua / Wali. Gunakan menu <strong>Persetujuan Orang Tua</strong> untuk menyetujui atau meminta revisi rencana pilihan anak Anda.
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-lg bg-rose-50 border-2 border-rose-300 text-xs font-semibold text-rose-900">
          {errorMsg}
        </div>
      )}

      {statusMsg && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border-2 border-emerald-300 text-xs font-semibold text-emerald-950 flex flex-wrap items-center justify-between gap-2">
          <span>{statusMsg}</span>
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('approvals')}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#065f46] underline"
            >
              Buka Persetujuan Orang Tua
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Langkah 1: Pemilihan 1 Jenjang Eksklusif */}
      <div className="bg-[#FFFDF7]/95 border-2 border-amber-300 rounded-xl p-5 space-y-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#4a0e17]">
              Langkah 1: Pilih Salah Satu Jenjang Tujuan (Tidak Dapat Dicampur)
            </h2>
            <p className="text-xs text-[#78350f]">
              Siswa hanya dapat memilih <strong>SMA</strong> atau <strong>SMK</strong> atau <strong>MA</strong> atau <strong>Pondok Pesantren</strong> dalam satu rencana.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums font-bold text-[#7c1d24]">
            {sameProvinceSchools.length} sekolah di {studentProvince}
            {otherProvinceCount > 0 ? ` (${otherProvinceCount} sekolah luar provinsi dikunci)` : ''}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {JENJANG_OPTIONS.map((opt) => {
            const active = selectedLevel === opt.level;
            const countInProv = levelCounts[opt.level] || 0;
            return (
              <button
                key={opt.level}
                type="button"
                disabled={!canEditPlan}
                onClick={() => handleSelectLevel(opt.level)}
                className={`p-4 rounded-xl border-2 text-left transition-all ${
                  active
                    ? 'bg-gradient-to-br from-[#5c111b] to-[#7c1d24] text-amber-50 border-amber-400 shadow-sm'
                    : 'bg-white border-amber-200 text-[#4a0e17] hover:border-amber-400 hover:bg-amber-50/70'
                } ${!canEditPlan ? 'opacity-80 cursor-default' : ''}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold">{opt.title}</span>
                  <span
                    className={`text-xs font-mono tabular-nums font-bold ${
                      active ? 'text-amber-300' : 'text-[#7c1d24]'
                    }`}
                  >
                    {countInProv} sekolah
                  </span>
                </div>
                <div className={`text-xs mt-1 ${active ? 'text-amber-100/90' : 'text-[#78350f]'}`}>
                  {opt.subtitle}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Langkah 2: Daftar Sekolah Provinsi Sama & Keranjang Pilihan 1-3 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-[#FFFDF7]/95 border-2 border-amber-300 rounded-xl p-5 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-amber-200">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#7c1d24]" />
              <h2 className="text-base font-bold text-[#4a0e17]">
                Daftar {selectedLevel === 'PESANTREN' ? 'Pondok Pesantren' : selectedLevel} di Provinsi {studentProvince}
              </h2>
            </div>
            <span className="text-xs font-mono tabular-nums font-semibold text-[#78350f]">
              {filteredSchools.length} tersedia
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div className="sm:col-span-6 relative">
              <Search className="w-4 h-4 text-amber-700 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Cari ${selectedLevel === 'PESANTREN' ? 'pesantren' : selectedLevel} atau jurusan...`}
                className="w-full pl-9 pr-3 py-2 text-xs border border-amber-300 rounded-lg bg-white text-[#2d160c]"
              />
            </div>
            <div className="sm:col-span-4">
              <select
                value={cityFilter}
                onChange={(e) => setCityFilter(e.target.value)}
                className="w-full px-3 py-2 text-xs font-semibold border border-amber-300 rounded-lg bg-white text-[#4a0e17]"
              >
                <option value="ALL">Semua Kab/Kota</option>
                {availableCities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <label className="sm:col-span-2 flex items-center justify-center gap-1.5 px-2 py-2 text-xs font-semibold border border-amber-300 rounded-lg bg-amber-50/70 text-[#4a0e17] cursor-pointer">
              <input
                type="checkbox"
                checked={maungOnly}
                onChange={(e) => setMaungOnly(e.target.checked)}
                className="accent-[#6b151b]"
              />
              MAUNG
            </label>
          </div>

          {filteredSchools.length === 0 ? (
            <div className="p-8 text-center bg-amber-50/60 border border-amber-200 rounded-xl text-xs text-[#78350f] space-y-1">
              <div className="font-bold text-[#4a0e17]">
                Belum ada sekolah jenjang {selectedLevel === 'PESANTREN' ? 'Pondok Pesantren' : selectedLevel} di Provinsi {studentProvince} yang cocok.
              </div>
              <div>
                Admin dapat menambahkan data sekolah jenjang ini di menu <strong>Database Sekolah</strong> dengan Provinsi {studentProvince}.
              </div>
            </div>
          ) : (
            <div className="space-y-3 max-h-[680px] overflow-y-auto pr-1">
              {filteredSchools.map(({ school, distanceKm }) => {
                const alreadyPicked = choices.some((c) => c.schoolId === school.id);
                const full = choices.length >= 3;
                const schoolRanges = effectiveScoreRanges.filter(
                  (r) =>
                    r.schoolId === school.id ||
                    r.schoolName.trim().toLowerCase() === school.name.trim().toLowerCase()
                );

                const majorGroups = (() => {
                  if (school.level !== 'SMK' || schoolRanges.length === 0) return [];
                  const grouped = new Map<string, SpmbScoreRange[]>();
                  for (const maj of school.majors) {
                    grouped.set(maj, []);
                  }
                  for (const r of schoolRanges) {
                    const key = r.majorOrGroup || 'Umum';
                    const arr = grouped.get(key) || [];
                    arr.push(r);
                    grouped.set(key, arr);
                  }
                  return Array.from(grouped.entries()).filter(([, rows]) => rows.length > 0);
                })();

                return (
                  <div
                    key={school.id}
                    className={`p-4 rounded-xl border transition-colors space-y-2.5 ${
                      alreadyPicked
                        ? 'bg-emerald-50/80 border-emerald-400'
                        : 'bg-white border-amber-200 hover:border-amber-400'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-[#4a0e17]">{school.name}</span>
                          {school.isMaung && (
                            <span className="text-[11px] font-bold text-[#065f46] bg-emerald-100 border border-emerald-300 px-1.5 py-0.5 rounded">
                              MAUNG
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#78350f] flex flex-wrap items-center gap-x-3 gap-y-0.5">
                          <span>
                            {school.level === 'PESANTREN' ? 'Pondok Pesantren' : school.level} {school.status}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-[#7c1d24]" />
                            {school.district ? `Kec. ${school.district}, ` : ''}
                            {school.regencyCity}, {resolveSchoolProvince(school)}
                          </span>
                          {distanceKm !== null && (
                            <span className="font-mono tabular-nums font-semibold text-[#6b151b]">
                              ±{distanceKm.toFixed(2)} km
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-stone-700">
                          <span className="font-semibold text-[#4a0e17]">
                            {school.level === 'SMK' ? 'Jurusan tersedia:' : 'Peminatan:'}
                          </span>{' '}
                          {school.majors.length > 0 ? school.majors.join(' · ') : 'Umum'}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!canEditPlan || alreadyPicked || full}
                        onClick={() => handleAddSchool(school)}
                        className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg whitespace-nowrap shrink-0 self-start transition-all ${
                          alreadyPicked
                            ? 'bg-emerald-100 text-[#065f46] border border-emerald-300'
                            : full || !canEditPlan
                              ? 'bg-stone-100 text-stone-400 border border-stone-200 cursor-not-allowed'
                              : 'bg-gradient-to-r from-[#6b151b] to-[#9a3412] text-amber-50 hover:brightness-110 shadow-xs'
                        }`}
                      >
                        {alreadyPicked ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Terpilih
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5" />
                            Pilih Sekolah
                          </>
                        )}
                      </button>
                    </div>

                    {schoolRanges.length > 0 && school.level === 'SMK' && (
                      <div className="bg-amber-50/90 border border-amber-300/90 rounded-lg p-3 text-[#4a0e17] space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-amber-200">
                          <span className="text-[11px] font-bold uppercase tracking-wide text-[#6b151b]">
                            Nilai SPMB 2026 per Jurusan &amp; Jalur
                          </span>
                          <a
                            href={schoolRanges[0].sourceUrl || SPMB_JABAR_PORTAL_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-0.5 text-[11px] text-[#1e2952] font-semibold underline"
                          >
                            Portal
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                        <div className="space-y-2">
                          {majorGroups.map(([majorName, rows]) => (
                            <div
                              key={majorName}
                              className="bg-white/95 border border-amber-200 rounded-md px-2.5 py-2 space-y-1"
                            >
                              <div className="text-xs font-bold text-[#4a0e17]">{majorName}</div>
                              <div className="divide-y divide-amber-100">
                                {rows.map((r) => (
                                  <div
                                    key={r.id}
                                    className="py-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[11px]"
                                  >
                                    <span className="text-[#78350f] font-medium">{r.pathway}</span>
                                    <span className="font-mono tabular-nums font-bold text-[#6b151b]">
                                      {formatRangeBounds(r)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {schoolRanges.length > 0 && school.level !== 'SMK' && (
                      <div className="bg-amber-50/90 border border-amber-300/90 rounded-lg p-3 text-[#4a0e17] space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-amber-200">
                          <span className="text-[11px] font-bold uppercase tracking-wide text-[#6b151b]">
                            Nilai SPMB 2026 per Jalur
                          </span>
                          <a
                            href={schoolRanges[0].sourceUrl || SPMB_JABAR_PORTAL_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-0.5 text-[11px] text-[#1e2952] font-semibold underline"
                          >
                            Portal
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                        <div className="divide-y divide-amber-200/70">
                          {schoolRanges.map((r) => (
                            <div
                              key={r.id}
                              className="py-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[11px]"
                            >
                              <span className="text-[#78350f] font-semibold">{r.pathway}</span>
                              <span className="font-mono tabular-nums font-bold text-[#6b151b]">
                                {formatRangeBounds(r)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Kolom Kanan: Prioritas 1-3 + Pemilihan Jurusan SMK */}
        <form
          onSubmit={handleSavePlan}
          className="lg:col-span-5 sunda-kawung-surface border-2 border-amber-300 rounded-xl p-5 space-y-4 shadow-xs self-start"
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-amber-200">
            <div className="flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-[#7c1d24]" />
              <h2 className="text-base font-bold text-[#4a0e17]">
                Pilihan Rencana {selectedLevel === 'PESANTREN' ? 'Pesantren' : selectedLevel}
              </h2>
            </div>
            <span className="text-xs font-mono tabular-nums font-bold px-2 py-1 rounded bg-amber-100 border border-amber-300 text-[#6b151b]">
              {choices.length} / 3 Sekolah
            </span>
          </div>

          {choices.length === 0 ? (
            <div className="p-5 text-center rounded-xl bg-white/85 border border-dashed border-amber-400 text-xs text-[#78350f] space-y-1">
              <div className="font-semibold text-[#4a0e17]">Belum ada sekolah dipilih.</div>
              <div>
                Klik tombol <strong>Pilih Sekolah</strong> pada daftar di samping untuk menambahkan hingga maksimal 3 sekolah jenjang <strong>{selectedLevel}</strong> di Provinsi <strong>{studentProvince}</strong>.
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {choices.map((c, idx) => {
                const schoolObj = schools.find((s) => s.id === c.schoolId);
                const availableMajors = schoolObj?.majors || [];
                const isSmk = selectedLevel === 'SMK';
                const missingSmkMajor = isSmk && (!c.major || !c.major.trim());

                return (
                  <div
                    key={c.schoolId}
                    className={`p-3.5 rounded-xl bg-white border-2 space-y-2.5 ${
                      missingSmkMajor ? 'border-rose-400' : 'border-amber-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold uppercase tracking-wide text-[#7c1d24]">
                          Pilihan {idx + 1} · {c.level} · {c.province}
                        </div>
                        <div className="text-sm font-bold text-[#2d160c] truncate">
                          {c.schoolName}
                          {schoolObj?.isMaung && (
                            <span className="ml-1.5 text-xs font-bold text-[#065f46]">· MAUNG</span>
                          )}
                        </div>
                      </div>

                      {canEditPlan && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveChoice(idx, -1)}
                            className="p-1 text-[#4a0e17] hover:bg-amber-100 rounded disabled:opacity-30"
                            aria-label="Naikkan prioritas"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === choices.length - 1}
                            onClick={() => handleMoveChoice(idx, 1)}
                            className="p-1 text-[#4a0e17] hover:bg-amber-100 rounded disabled:opacity-30"
                            aria-label="Turunkan prioritas"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveChoice(c.schoolId)}
                            className="p-1 text-rose-700 hover:bg-rose-50 rounded"
                            aria-label={`Hapus ${c.schoolName}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {isSmk && (
                      <div>
                        <label className="block text-xs font-semibold text-[#4a0e17] mb-1">
                          Jurusan / Program Keahlian di {c.schoolName} <span className="text-rose-700">*</span>
                        </label>
                        {availableMajors.length > 0 ? (
                          <select
                            required
                            disabled={!canEditPlan}
                            value={c.major || ''}
                            onChange={(e) => handleChangeMajor(c.schoolId, e.target.value)}
                            className={`w-full px-3 py-2 text-xs font-semibold border rounded-lg bg-white text-[#2d160c] ${
                              missingSmkMajor ? 'border-rose-400' : 'border-amber-300'
                            }`}
                          >
                            <option value="">-- Pilih Jurusan di {c.schoolName} --</option>
                            {availableMajors.map((maj) => (
                              <option key={maj} value={maj}>
                                {maj}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <div className="text-xs text-rose-700">
                            Daftar jurusan sekolah SMK ini belum tersedia. Hubungi Admin untuk melengkapi data jurusan.
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div className="pt-2 border-t border-amber-200">
            <UniversityProgramSelector
              universityValue={intendedUniversity}
              majorValue={intendedMajor}
              onChangeUniversity={setIntendedUniversity}
              onChangeMajor={setIntendedMajor}
              disabled={!canEditPlan}
            />
          </div>

          {canEditPlan && (
            <button
              type="submit"
              disabled={saving || choices.length === 0}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold text-amber-50 bg-gradient-to-r from-[#6b151b] to-[#9a3412] rounded-lg hover:brightness-110 disabled:opacity-50 shadow-xs"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Menyimpan Rencana...' : 'Simpan & Ajukan ke Orang Tua'}
            </button>
          )}
        </form>
      </div>

      <ConfirmModal
        open={Boolean(pendingLevelSwitch)}
        title="Ganti Jenjang Sekolah Tujuan?"
        description={`Siswa hanya dapat memilih satu jenjang (SMA, SMK, MA, atau Pondok Pesantren). Mengubah jenjang ke ${pendingLevelSwitch || ''} akan menghapus ${choices.length} sekolah yang sudah Anda pilih sebelumnya.`}
        confirmLabel={`Ya, Ubah ke ${pendingLevelSwitch || ''}`}
        tone="primary"
        onCancel={() => setPendingLevelSwitch(null)}
        onConfirm={confirmSwitchLevel}
      />
    </div>
  );
};
