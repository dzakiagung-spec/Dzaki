import React, { useMemo, useState } from 'react';
import {
  AcademicRapor,
  AcademicTka,
  Achievement,
  RiasecAttempt,
  School,
  SchoolRecommendationItem,
  SmkWeightConfig,
  SocialProfile,
  SpmbScoreRange,
  SpmbSettings,
  Student,
  StudentLocation,
} from '../types/sipena';
import { SPMB_JABAR_PORTAL_URL } from '../data/officialSeeds';
import {
  computeOverallRaporSummary,
  computeTkaAverage,
  evaluateSocialEligibility,
  generateRiasecLevelRecommendations,
  generateSchoolRecommendations,
  resolveStudentProvince,
  RiasecSchoolSuggestion,
} from '../utils/calculations';
import { fetchAiRecommendationSummary, uploadFileToGoogleDrive } from '../services/workspaceService';
import { buildStudentPortfolioPdf } from '../services/exportService';
import { logWorkspaceSync, saveRecommendationRecord } from '../services/firestoreService';
import { ConfirmModal } from '../components/ConfirmModal';
import { SundanesePortfolioCard } from '../components/SundanesePortfolioCard';
import { CloudUpload, Compass, ExternalLink, FileDown, Sparkles } from 'lucide-react';

interface RecommendationPageProps {
  student: Student | null;
  rapors: AcademicRapor[];
  tka?: AcademicTka;
  achievements: Achievement[];
  riasec?: RiasecAttempt;
  location?: StudentLocation;
  social?: SocialProfile;
  schools: School[];
  smkWeights: SmkWeightConfig[];
  spmbScoreRanges?: SpmbScoreRange[];
  currentUid: string;
  spmbSettings?: SpmbSettings;
}

export const RecommendationPage: React.FC<RecommendationPageProps> = ({
  student,
  rapors,
  tka,
  achievements,
  riasec,
  location,
  social,
  schools,
  smkWeights,
  spmbScoreRanges = [],
  currentUid,
  spmbSettings,
}) => {
  const [aiSummary, setAiSummary] = useState<string>('');
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [confirmDriveOpen, setConfirmDriveOpen] = useState(false);
  const [uploadingDrive, setUploadingDrive] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const recs = useMemo(() => {
    if (!student) return { targetChoices: [], realistisChoices: [], alternatifChoices: [] };
    return generateSchoolRecommendations({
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
  }, [student, rapors, tka, achievements, riasec, location, social, schools, smkWeights, spmbScoreRanges]);

  const riasecColumns = useMemo(() => {
    if (!student) {
      return { sma: [], smk: [], ma: [], pesantren: [] };
    }
    return generateRiasecLevelRecommendations({
      student,
      riasec,
      location,
      schools,
    });
  }, [student, riasec, location, schools]);

  if (!student) {
    return (
      <div className="sunda-kawung-surface border-2 border-amber-300 rounded-xl p-8 text-center text-sm text-[#4a0e17]">
        Pilih siswa terlebih dahulu untuk melihat rekomendasi sekolah lanjutan.
      </div>
    );
  }

  const raporSum = computeOverallRaporSummary(rapors);
  const tkaEval = computeTkaAverage(tka);
  const socEval = evaluateSocialEligibility(social);

  const handleGenerateAi = async () => {
    setLoadingAi(true);
    setAiError(null);
    try {
      const topAll = [
        ...recs.targetChoices.slice(0, 2),
        ...recs.realistisChoices.slice(0, 3),
        ...recs.alternatifChoices.slice(0, 2),
      ];
      const result = await fetchAiRecommendationSummary({
        studentProfile: {
          name: student.name,
          classSection: student.classSection,
          district: location?.district || student.district,
          regencyCity: location?.regencyCity || student.regencyCity,
          careerGoal: student.careerGoal,
        },
        academicSummary: {
          semesterCount: raporSum.semesterCount,
          overallAverage: raporSum.overallAverage,
          hasTkaScore: tkaEval.hasTka,
          averageTka: tkaEval.averageTka,
          bestLeadership: raporSum.bestLeadership,
        },
        riasecSummary: riasec
          ? `Kode ${riasec.topCode}, Klasik: ${riasec.ipaIpsBahasa}, Rumpun: ${riasec.fourClusters.join(', ')}, SMK: ${riasec.smkClusters.join(', ')}`
          : 'Belum mengerjakan tes RIASEC',
        socialEligibility: socEval.labels,
        topRecommendations: topAll.map((c) => ({
          schoolName: c.schoolName,
          tier: c.tier,
          recommendedPathway: c.recommendedPathway,
          eligibilityScore: c.eligibilityScore,
          distanceKm: c.distanceKm,
        })),
      });

      setAiSummary(result.summary);
      await saveRecommendationRecord({
        studentId: student.id,
        academicYear: student.academicYear,
        targetChoices: recs.targetChoices,
        realistisChoices: recs.realistisChoices,
        alternatifChoices: recs.alternatifChoices,
        geminiSummary: result.summary,
        ownerUid: student.ownerUid,
        authorizedUids: Array.from(new Set([...student.authorizedUids, currentUid])),
      });
    } catch (err: any) {
      setAiError(err?.message || 'Gagal meminta ringkasan AI.');
    } finally {
      setLoadingAi(false);
    }
  };

  const handleDownloadPdf = async () => {
    const { doc, fileName } = await buildStudentPortfolioPdf({
      student,
      rapors,
      tka,
      riasec,
      location,
      social,
      recommendations: recs,
      aiSummary,
      referenceLabel: spmbSettings?.referenceDocument,
    });
    doc.save(fileName);
  };

  const handleUploadPdfToDrive = async () => {
    setUploadingDrive(true);
    try {
      const { base64, fileName } = await buildStudentPortfolioPdf({
        student,
        rapors,
        tka,
        riasec,
        location,
        social,
        recommendations: recs,
        aiSummary,
        referenceLabel: spmbSettings?.referenceDocument,
      });
      const res = await uploadFileToGoogleDrive({
        fileName,
        mimeType: 'application/pdf',
        base64Content: base64,
        academicYear: student.academicYear.replace('/', '-'),
        classSection: student.classSection,
        studentFolderName: `${student.nisn}_${student.name}`,
      });
      await logWorkspaceSync({
        id: `drive_${Date.now()}`,
        targetType: 'GOOGLE_DRIVE',
        status: 'SUCCESS',
        detail: `Unggah portofolio PDF ${fileName} ke Drive`,
        triggeredByUid: currentUid,
      });
      setStatusMsg(`Portofolio PDF berhasil diarsipkan ke Google Drive (${res.fileName}).`);
    } catch (err: any) {
      setStatusMsg(err?.message || 'Gagal mengunggah ke Google Drive.');
    } finally {
      setUploadingDrive(false);
      setConfirmDriveOpen(false);
    }
  };

  const renderRiasecColumn = (
    title: string,
    headerClass: string,
    cardBorderClass: string,
    items: RiasecSchoolSuggestion[]
  ) => (
    <div className={`bg-white/95 border-2 ${cardBorderClass} rounded-xl overflow-hidden flex flex-col shadow-xs`}>
      <div className={`${headerClass} px-4 py-3 text-amber-50 flex items-center justify-between gap-2`}>
        <h3 className="text-sm font-bold">{title}</h3>
        <span className="text-[11px] font-mono font-bold bg-black/20 px-2 py-0.5 rounded">
          {items.length} opsi
        </span>
      </div>
      <div className="p-3 space-y-2.5 flex-1">
        {items.length === 0 ? (
          <p className="text-xs text-stone-600 p-2">Belum ada sekolah jenjang ini di database.</p>
        ) : (
          items.map((item) => (
            <div key={item.schoolId} className="p-3 rounded-lg bg-amber-50/50 border border-amber-200 space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-[#2d160c] leading-snug">{item.schoolName}</div>
                  <div className="text-[11px] text-[#78350f]">
                    {item.status} · {item.regencyCity}
                    {item.distanceKm !== null ? ` · ${item.distanceKm.toFixed(1)} km` : ''}
                  </div>
                </div>
                <span className="text-xs font-mono font-bold text-[#065f46] shrink-0">
                  Skor {item.fitScore}
                </span>
              </div>
              {item.matchedMajors.length > 0 && (
                <div className="text-[11px] text-[#4a0e17] font-medium">
                  Peminatan: {item.matchedMajors.slice(0, 3).join(', ')}
                </div>
              )}
              <div className="text-[11px] text-stone-600 leading-snug">{item.riasecReason}</div>
            </div>
          ))
        )}
      </div>
    </div>
  );

  const renderTier = (
    title: string,
    subtitle: string,
    items: SchoolRecommendationItem[],
    accentClass: string,
    cardSurfaceClass: string
  ) => (
    <div className="bg-[#FFFDF7]/95 border-2 border-amber-300 rounded-xl p-6 space-y-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 pb-3">
        <div>
          <h2 className={`text-base font-bold ${accentClass}`}>{title}</h2>
          <p className="text-xs text-stone-600">{subtitle}</p>
        </div>
        <span className="text-xs font-mono font-semibold text-[#6b151b]">{items.length} sekolah</span>
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-stone-600 py-4">Belum ada sekolah pada kategori ini.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((item) => (
            <div key={item.schoolId} className={`p-4 rounded-lg space-y-2.5 ${cardSurfaceClass}`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#2d160c]">{item.schoolName}</h3>
                  <div className="text-xs text-stone-600">
                    {item.level === 'PESANTREN' ? 'Pondok Pesantren' : item.level} {item.status}{' '}
                    {item.isMaung ? '· Sekolah MAUNG' : ''} · {item.statusLabel}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs text-stone-600">Skor Jalur</div>
                  <div className="text-base font-bold font-mono tabular-nums text-[#6b151b]">
                    {item.eligibilityScore !== null ? item.eligibilityScore.toFixed(1) : '-'}
                  </div>
                </div>
              </div>

              <div className="text-xs text-[#2d160c]">
                <strong>Jalur Disarankan:</strong> {item.recommendedPathway}
              </div>

              {item.majorsMatched.length > 0 && (
                <div className="text-xs text-stone-700">
                  <strong>Peminatan/Jurusan Selaras:</strong> {item.majorsMatched.join(', ')}
                </div>
              )}

              {item.spmb2026Summary && (
                <div className="p-2.5 rounded-lg bg-white/85 border border-amber-300/90 text-xs flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-semibold text-[#78350f]">
                      Data Nilai SPMB Jabar 2026 ({item.spmb2026Summary.pathway})
                    </div>
                    <div className="font-mono tabular-nums font-bold text-[#6b151b]">
                      Terendah: {item.spmb2026Summary.lowestScore} — Tertinggi: {item.spmb2026Summary.highestScore}{' '}
                      <span className="font-sans text-[11px] font-medium text-[#78350f]">
                        ({item.spmb2026Summary.scoreUnit === 'SKOR_AKHIR' ? 'Skor Akhir' : item.spmb2026Summary.scoreUnit === 'JARAK_METER' ? 'Meter' : 'Rerata Nilai'})
                      </span>
                    </div>
                  </div>
                  <a
                    href={item.spmb2026Summary.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1e2952] underline shrink-0"
                  >
                    Portal Jabar
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}

              <ul className="text-xs text-stone-600 space-y-0.5 pt-1 border-t border-amber-200/70">
                {item.notes.map((n, i) => (
                  <li key={i}>• {n}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-gradient-to-r from-[#5c111b] via-[#1e2952] to-[#065f46] text-amber-50 border-2 border-amber-400/70 p-5 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-amber-50">Rekomendasi Sekolah Lanjutan (SMA, SMK, MA, Pesantren &amp; MAUNG)</h1>
          <p className="text-xs sm:text-sm text-amber-100/90 mt-0.5">
            Analisis multi-jalur untuk <strong className="text-amber-200">{student.name}</strong> ({student.classSection}) · Provinsi <strong className="text-amber-200">{resolveStudentProvince(student, location)}</strong> · Rerata Rapor {raporSum.overallAverage.toFixed(2)} · TKA {tkaEval.hasTka ? tkaEval.averageTka : 'Belum Ada'}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleGenerateAi}
            disabled={loadingAi}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#4a0e17] bg-gradient-to-r from-amber-300 to-amber-400 rounded-lg hover:brightness-105 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-4 h-4" />
            {loadingAi ? 'Menganalisis...' : 'Ringkasan Analisis AI'}
          </button>
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#4a0e17] bg-amber-50 border border-amber-300 rounded-lg hover:bg-amber-100 whitespace-nowrap shrink-0"
          >
            <FileDown className="w-4 h-4" />
            Ekspor PDF Portofolio
          </button>
          <button
            type="button"
            onClick={() => setConfirmDriveOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#065f46] to-[#047857] border border-emerald-300/60 rounded-lg hover:brightness-110 whitespace-nowrap shrink-0"
          >
            <CloudUpload className="w-4 h-4" />
            Simpan PDF ke Drive
          </button>
        </div>
      </div>

      <div className="bg-amber-50/90 border-2 border-amber-300 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#4a0e17]">
        <div>
          <strong>Sumber Acuan Nilai Terendah – Tertinggi SPMB 2026 Jawa Barat:</strong>{' '}
          Menampilkan perbandingan skor siswa dengan {spmbScoreRanges.length} data rentang nilai sekolah dari portal resmi Jawa Barat.
        </div>
        <a
          href={SPMB_JABAR_PORTAL_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-amber-400 font-bold text-[#1e2952] hover:bg-amber-100 shrink-0"
        >
          <span>jabarprov.go.id/layanan/spmb2026</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      {statusMsg && (
        <div className="p-3 rounded-lg bg-emerald-100 border border-emerald-400 text-xs font-medium text-emerald-950">{statusMsg}</div>
      )}
      {aiError && (
        <div className="p-3 rounded-lg bg-rose-100 border border-rose-300 text-xs font-medium text-rose-950">{aiError}</div>
      )}

      {aiSummary && (
        <div className="sunda-kawung-surface border-2 border-amber-400 rounded-xl p-6 space-y-2 shadow-xs">
          <h2 className="text-sm font-bold text-[#6b151b]">Ringkasan Penjelasan Perencanaan Pendidikan &amp; Karier</h2>
          <div className="text-sm text-[#2d160c] whitespace-pre-line leading-relaxed">{aiSummary}</div>
        </div>
      )}

      {/* 4 Kolom Rekomendasi Sekolah Berdasarkan Hasil Tes Minat RIASEC */}
      <div className="bg-[#FFFDF7]/95 border-2 border-amber-300 rounded-xl p-6 space-y-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-200 pb-3">
          <div className="flex items-start gap-2.5">
            <Compass className="w-5 h-5 text-[#6b151b] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-bold text-[#4a0e17]">
                Rekomendasi Sekolah Berdasarkan Hasil Tes Minat RIASEC (4 Kolom Jenjang)
              </h2>
              <p className="text-xs text-[#78350f]">
                {riasec
                  ? `Berdasarkan kode Holland RIASEC "${riasec.topCode}" · Klasik: ${riasec.ipaIpsBahasa} · SMK: ${riasec.smkClusters.join(', ')}`
                  : 'Siswa belum menyelesaikan Tes Minat RIASEC — menampilkan opsi awal per jenjang (selesaikan tes RIASEC untuk kecocokan minat penuh).'}
              </p>
            </div>
          </div>
          {riasec && (
            <span className="px-3 py-1 rounded-lg bg-gradient-to-r from-[#6b151b] to-[#9a3412] text-amber-100 font-mono text-xs font-bold">
              Kode RIASEC: {riasec.topCode}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {renderRiasecColumn(
            'Rekomendasi SMA',
            'bg-gradient-to-r from-[#6b151b] to-[#9a3412]',
            'border-amber-300',
            riasecColumns.sma
          )}
          {renderRiasecColumn(
            'Rekomendasi SMK',
            'bg-gradient-to-r from-[#b45309] to-[#d97706]',
            'border-amber-300',
            riasecColumns.smk
          )}
          {renderRiasecColumn(
            'Rekomendasi MA',
            'bg-gradient-to-r from-[#065f46] to-[#047857]',
            'border-emerald-300',
            riasecColumns.ma
          )}
          {renderRiasecColumn(
            'Pondok Pesantren',
            'bg-gradient-to-r from-[#1e2952] to-[#312e81]',
            'border-indigo-300',
            riasecColumns.pesantren
          )}
        </div>
      </div>

      {renderTier(
        'Pilihan Target (Sekolah MAUNG & Sekolah Kompetitif)',
        'Membutuhkan kesiapan nilai tinggi (>= 85 untuk MAUNG), TKA (khusus SMA), serta rencana Perguruan Tinggi.',
        recs.targetChoices,
        'text-[#6b151b]',
        'bg-gradient-to-br from-amber-50 to-orange-50/70 border border-amber-300'
      )}
      {renderTier(
        'Pilihan Realistis (Peluang Kuat Sesuai Rayon, Afirmasi & Skor)',
        'Sekolah negeri dalam rayon, afirmasi Desil DTSEN, atau SMK sesuai bobot & jarak terdekat.',
        recs.realistisChoices,
        'text-[#065f46]',
        'bg-gradient-to-br from-emerald-50 to-teal-50/70 border border-emerald-300'
      )}
      {renderTier(
        'Pilihan Alternatif (SMA/SMK/MA Negeri Lintas & Swasta Terakreditasi)',
        'Opsi cadangan strategis agar siswa tetap memiliki kepastian lanjut studi.',
        recs.alternatifChoices,
        'text-[#1e2952]',
        'bg-gradient-to-br from-blue-50 to-indigo-50/60 border border-blue-200'
      )}

      {/* Pratinjau Lengkap Portofolio Kerajaan Sunda + Garuda Nagara + Catatan Disclaimer */}
      <SundanesePortfolioCard
        student={student}
        rapors={rapors}
        tka={tka}
        riasec={riasec}
        location={location}
        social={social}
        recommendations={recs}
        referenceLabel={spmbSettings?.referenceDocument}
      />

      <ConfirmModal
        open={confirmDriveOpen}
        title="Unggah Portofolio PDF ke Google Drive?"
        description={`Aplikasi akan membuat folder arsip "SIPENA_SMP_Arsip / ${student.academicYear} / ${student.classSection} / ${student.nisn}_${student.name}" di Google Drive Anda dan menyimpan file PDF portofolio siswa.`}
        confirmLabel="Ya, Unggah ke Drive"
        loading={uploadingDrive}
        onCancel={() => setConfirmDriveOpen(false)}
        onConfirm={handleUploadPdfToDrive}
      />
    </div>
  );
};
