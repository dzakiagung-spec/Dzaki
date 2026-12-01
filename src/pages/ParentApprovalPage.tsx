import React, { useEffect, useState } from 'react';
import {
  AcademicRapor,
  AcademicTka,
  Achievement,
  ParentApproval,
  PlannedSchoolChoice,
  RiasecAttempt,
  School,
  SmkWeightConfig,
  SocialProfile,
  SpmbScoreRange,
  SpmbSettings,
  Student,
  StudentLocation,
  UserRole,
} from '../types/sipena';
import { generateSchoolRecommendations, resolveStudentProvince } from '../utils/calculations';
import { saveParentApproval } from '../services/firestoreService';
import { buildStudentPortfolioPdf, PORTFOLIO_DISCLAIMER_TEXT } from '../services/exportService';
import { UniversityProgramSelector } from '../components/UniversityProgramSelector';
import { ArrowRight, CheckCircle2, FileCheck2, FileDown, Lock, XCircle } from 'lucide-react';

interface ParentApprovalPageProps {
  student: Student | null;
  location?: StudentLocation;
  schools: School[];
  approvals: ParentApproval[];
  rapors?: AcademicRapor[];
  tka?: AcademicTka;
  achievements?: Achievement[];
  riasec?: RiasecAttempt;
  social?: SocialProfile;
  smkWeights?: SmkWeightConfig[];
  spmbScoreRanges?: SpmbScoreRange[];
  spmbSettings?: SpmbSettings;
  activeRole: UserRole;
  currentUid: string;
  currentName: string;
  onNavigate?: (tab: string) => void;
}

export const ParentApprovalPage: React.FC<ParentApprovalPageProps> = ({
  student,
  location,
  schools,
  approvals,
  rapors = [],
  tka,
  achievements = [],
  riasec,
  social,
  smkWeights = [],
  spmbScoreRanges = [],
  spmbSettings,
  activeRole,
  currentUid,
  currentName,
  onNavigate,
}) => {
  const existing = student ? approvals.find((a) => a.studentId === student.id) : undefined;
  const studentProvince = resolveStudentProvince(student, location);

  const [intendedUniversity, setIntendedUniversity] = useState('');
  const [intendedMajor, setIntendedMajor] = useState('');
  const [parentName, setParentName] = useState(currentName);
  const [parentNotes, setParentNotes] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setErrorMsg(null);
    setStatusMsg(null);
    if (existing) {
      setIntendedUniversity(existing.intendedUniversity || '');
      setIntendedMajor(existing.intendedMajor || '');
      setParentName(existing.parentName || currentName);
      setParentNotes(existing.parentNotes || '');
    } else {
      setIntendedUniversity('');
      setIntendedMajor('');
      setParentName(currentName);
      setParentNotes('');
    }
  }, [student?.id, existing, currentName]);

  if (!student) {
    return (
      <div className="sunda-kawung-surface border-2 border-amber-300 rounded-xl p-8 text-center text-sm font-medium text-[#4a0e17] shadow-xs">
        Pilih siswa terlebih dahulu untuk mengajukan atau meninjau persetujuan orang tua/wali.
      </div>
    );
  }

  const structuredChoices: PlannedSchoolChoice[] = existing?.schoolChoices || [];
  const legacyLabels: string[] = existing?.selectedSchools || [];
  const hasAnyPlan = structuredChoices.length > 0 || legacyLabels.length > 0;
  const effectiveProvince = existing?.studentProvince || studentProvince;
  const canParentDecide = activeRole !== 'SISWA';

  const handleDownloadSundanesePdf = async () => {
    const recommendations = generateSchoolRecommendations({
      student,
      rapors,
      tka,
      achievements,
      riasec,
      location,
      social,
      schools,
      smkWeights,
      spmbScoreRanges,
    });
    const { doc, fileName } = await buildStudentPortfolioPdf({
      student,
      rapors,
      tka,
      riasec,
      location,
      social,
      recommendations,
      referenceLabel: spmbSettings?.referenceDocument,
    });
    doc.save(fileName);
  };

  const handleSubmitDecision = async (newStatus: ParentApproval['status']) => {
    setErrorMsg(null);
    setStatusMsg(null);

    if (!hasAnyPlan) {
      setErrorMsg('Siswa belum menyusun pilihan sekolah pada menu Rencana Sekolah Siswa.');
      return;
    }

    if (newStatus === 'REVISION_NEEDED' && !parentNotes.trim()) {
      setErrorMsg('Isi Catatan Orang Tua / Wali terlebih dahulu saat meminta revisi.');
      return;
    }

    const id = existing?.id || `app_${student.id}`;
    const authUids = Array.from(new Set([...student.authorizedUids, currentUid]));
    const fallbackLevel = existing?.plannedLevel || structuredChoices[0]?.level;

    await saveParentApproval({
      id,
      studentId: student.id,
      parentUid: activeRole === 'ORANG_TUA' ? currentUid : existing?.parentUid || currentUid,
      parentName: parentName.trim() || 'Orang Tua / Wali',
      ...(fallbackLevel ? { plannedLevel: fallbackLevel } : {}),
      studentProvince: effectiveProvince,
      ...(structuredChoices.length > 0 ? { schoolChoices: structuredChoices.slice(0, 3) } : {}),
      selectedSchools: legacyLabels.slice(0, 3),
      intendedUniversity: intendedUniversity.trim(),
      intendedMajor: intendedMajor.trim(),
      status: newStatus,
      parentNotes: parentNotes.trim(),
      authorizedUids: authUids,
    });
    setStatusMsg(
      newStatus === 'APPROVED'
        ? 'Persetujuan orang tua berhasil disahkan.'
        : newStatus === 'REVISION_NEEDED'
          ? 'Permintaan revisi pilihan sekolah telah dikirim ke siswa.'
          : 'Pengajuan persetujuan orang tua berhasil diperbarui.'
    );
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-gradient-to-r from-[#5c111b] via-[#7c1d24] to-[#065f46] text-amber-50 border-2 border-amber-400/70 p-5 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-amber-50">Portal Persetujuan Orang Tua / Wali</h1>
          <p className="text-sm text-amber-100/90 mt-1">
            Siswa: <strong className="text-white">{student.name}</strong> ({student.classSection}) · Tinjau rencana 1 jenjang (maks. 3 sekolah di Provinsi {effectiveProvince}) dan rencana Perguruan Tinggi (syarat Sekolah MAUNG).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start md:self-center">
          <button
            type="button"
            onClick={handleDownloadSundanesePdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#4a0e17] bg-amber-50 border border-amber-300 rounded-lg hover:bg-amber-100 whitespace-nowrap shrink-0"
          >
            <FileDown className="w-4 h-4" />
            Unduh Portofolio PDF (Kerajaan Sunda)
          </button>

          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('school_plan')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-[#4a0e17] bg-gradient-to-r from-amber-300 to-amber-400 rounded-lg hover:brightness-105 whitespace-nowrap shrink-0"
            >
              <span>{activeRole === 'SISWA' ? 'Susun / Ubah Pilihan Sekolah' : 'Lihat Detail Rencana Siswa'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-lg bg-rose-50 border-2 border-rose-300 text-xs font-semibold text-rose-900">{errorMsg}</div>
      )}
      {statusMsg && (
        <div className="p-3 rounded-lg bg-emerald-50 border-2 border-emerald-300 text-xs font-medium text-emerald-900">{statusMsg}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-[#FFFDF7]/95 border-2 border-amber-300 rounded-xl p-6 space-y-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-amber-200">
            <div className="flex items-center gap-2">
              <FileCheck2 className="w-5 h-5 text-[#7c1d24]" />
              <h2 className="text-base font-bold text-[#4a0e17]">Rencana Pilihan Sekolah &amp; Konfirmasi Orang Tua</h2>
            </div>
            <span className="text-xs font-bold text-[#7c1d24]">
              Status: {existing?.status || 'BELUM DIAJUKAN'}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-300 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span className="text-[#78350f]">Jenjang Tunggal Dipilih:</span>{' '}
                <strong className="text-[#4a0e17]">
                  {existing?.plannedLevel
                    ? existing.plannedLevel === 'PESANTREN'
                      ? 'Pondok Pesantren'
                      : existing.plannedLevel
                    : 'Belum ditentukan'}
                </strong>
              </div>
              <div className="inline-flex items-center gap-1 font-semibold text-[#6b151b]">
                <Lock className="w-3.5 h-3.5" />
                Provinsi: {effectiveProvince}
              </div>
            </div>

            {!hasAnyPlan ? (
              <div className="p-4 rounded-lg bg-white border border-dashed border-amber-300 text-xs text-[#78350f] space-y-2">
                <div>Siswa belum memilih daftar sekolah rencana lanjutan.</div>
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate('school_plan')}
                    className="inline-flex items-center gap-1 font-bold text-[#7c1d24] underline"
                  >
                    Buka Menu Rencana Sekolah Siswa
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ) : structuredChoices.length > 0 ? (
              <div className="space-y-2">
                {structuredChoices.map((choice, idx) => {
                  const schoolMeta = schools.find((s) => s.id === choice.schoolId);
                  return (
                    <div
                      key={`${choice.schoolId}_${idx}`}
                      className="p-3 rounded-lg bg-white border border-amber-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div>
                        <div className="font-bold text-[#4a0e17]">
                          <span className="font-mono tabular-nums text-[#7c1d24] mr-1.5">Pilihan {idx + 1}:</span>
                          {choice.schoolName}
                          {schoolMeta?.isMaung && (
                            <span className="ml-2 text-[11px] font-bold text-[#065f46]">· MAUNG</span>
                          )}
                        </div>
                        <div className="text-[#78350f] mt-0.5">
                          Jenjang {choice.level === 'PESANTREN' ? 'Pondok Pesantren' : choice.level} · Provinsi {choice.province}
                        </div>
                      </div>
                      {choice.major && (
                        <div className="text-xs font-semibold text-[#1e2952] bg-blue-50 border border-blue-200 px-2.5 py-1 rounded">
                          Jurusan: {choice.major}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <ul className="space-y-1.5 text-xs font-semibold text-[#4a0e17]">
                {legacyLabels.map((s, i) => (
                  <li key={i} className="p-2.5 rounded-lg bg-white border border-amber-200">
                    <span className="font-mono tabular-nums text-[#7c1d24] mr-1.5">{i + 1}.</span>
                    {s}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <UniversityProgramSelector
            universityValue={intendedUniversity}
            majorValue={intendedMajor}
            onChangeUniversity={setIntendedUniversity}
            onChangeMajor={setIntendedMajor}
            universityLabel="Rencana Perguruan Tinggi / Karier Lanjut (Wajib MAUNG)"
            majorLabel="Target Program Studi / Bidang Kerja Impian"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Nama Orang Tua / Wali</label>
              <input
                value={parentName}
                onChange={(e) => setParentName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white text-[#2d160c]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Catatan Orang Tua / Wali</label>
              <input
                value={parentNotes}
                onChange={(e) => setParentNotes(e.target.value)}
                placeholder="Contoh: Setuju pilihan utama, perhatikan jarak tempuh"
                className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white text-[#2d160c]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <button
              type="button"
              disabled={!hasAnyPlan}
              onClick={() => handleSubmitDecision('PENDING')}
              className="px-4 py-2 text-xs font-semibold text-[#4a0e17] bg-amber-50 border border-amber-300 rounded-lg hover:bg-amber-100 disabled:opacity-50"
            >
              Ajukan ke Orang Tua
            </button>

            {canParentDecide && (
              <>
                <button
                  type="button"
                  disabled={!hasAnyPlan}
                  onClick={() => handleSubmitDecision('APPROVED')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#065f46] to-[#047857] rounded-lg hover:brightness-110 shadow-xs disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Setujui Rencana Pendidikan
                </button>
                <button
                  type="button"
                  disabled={!hasAnyPlan}
                  onClick={() => handleSubmitDecision('REVISION_NEEDED')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-[#4a0e17] bg-gradient-to-r from-amber-300 to-amber-400 border border-amber-500 rounded-lg hover:brightness-105 disabled:opacity-50"
                >
                  <XCircle className="w-4 h-4" />
                  Minta Revisi
                </button>
              </>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 sunda-kawung-surface border-2 border-amber-300 rounded-xl p-6 space-y-4 shadow-xs">
          <h2 className="text-base font-bold text-[#4a0e17] pb-2 border-b border-amber-200">Ringkasan Persetujuan Tersimpan</h2>
          {existing ? (
            <div className="space-y-3 text-xs text-[#4a0e17]">
              <div>
                <span className="text-[#78350f]">Status Persetujuan:</span>{' '}
                <strong className={existing.status === 'APPROVED' ? 'text-[#065f46]' : 'text-[#7c1d24]'}>
                  {existing.status}
                </strong>
              </div>
              <div>
                <span className="text-[#78350f]">Jenjang &amp; Provinsi:</span>{' '}
                <strong>
                  {existing.plannedLevel || '-'} · {existing.studentProvince || studentProvince}
                </strong>
              </div>
              <div>
                <span className="text-[#78350f]">Sekolah Pilihan (Maks. 3):</span>
                <ul className="mt-1 space-y-1 font-semibold text-[#4a0e17]">
                  {existing.selectedSchools.map((s, i) => (
                    <li key={i}>
                      <span className="font-mono tabular-nums text-[#7c1d24]">{i + 1}.</span> {s}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <span className="text-[#78350f]">Rencana Perguruan Tinggi:</span>{' '}
                <strong>{existing.intendedUniversity || '-'}</strong> ({existing.intendedMajor || '-'})
              </div>
              <div>
                <span className="text-[#78350f]">Orang Tua / Wali:</span> {existing.parentName}
              </div>
              <div>
                <span className="text-[#78350f]">Catatan:</span> {existing.parentNotes || '-'}
              </div>
            </div>
          ) : (
            <p className="text-xs text-[#78350f]">Belum ada catatan persetujuan orang tua untuk siswa ini.</p>
          )}
        </div>
      </div>

      <div className="p-4 rounded-xl bg-amber-50/90 border-2 border-amber-300 text-xs text-[#5c111b] leading-relaxed">
        <strong>Catatan Portofolio Perencanaan Pendidikan &amp; Karier:</strong> {PORTFOLIO_DISCLAIMER_TEXT}
      </div>
    </div>
  );
};
