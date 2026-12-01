import React from 'react';
import { Award, BookOpen, Compass, MapPin, ShieldAlert, Sparkles } from 'lucide-react';
import garudaNagaraImg from '../assets/images/garuda_nagara_emblem_1796120983144.jpg';
import {
  AcademicRapor,
  AcademicTka,
  RiasecAttempt,
  SchoolRecommendationItem,
  SocialProfile,
  Student,
  StudentLocation,
} from '../types/sipena';
import { PORTFOLIO_DISCLAIMER_TEXT } from '../services/exportService';
import { computeOverallRaporSummary, computeTkaAverage, evaluateSocialEligibility } from '../utils/calculations';

const MGBK_LOGO = '/assets/aistudio/images_cea09df0.jpg';

interface SundanesePortfolioCardProps {
  student: Student;
  rapors: AcademicRapor[];
  tka?: AcademicTka | null;
  riasec?: RiasecAttempt | null;
  location?: StudentLocation | null;
  social?: SocialProfile | null;
  recommendations: {
    targetChoices: SchoolRecommendationItem[];
    realistisChoices: SchoolRecommendationItem[];
    alternatifChoices: SchoolRecommendationItem[];
  };
  intendedUniversity?: string;
  intendedMajor?: string;
  referenceLabel?: string;
}

export const SundanesePortfolioCard: React.FC<SundanesePortfolioCardProps> = ({
  student,
  rapors,
  tka,
  riasec,
  location,
  social,
  recommendations,
  intendedUniversity,
  intendedMajor,
  referenceLabel,
}) => {
  const raporSum = computeOverallRaporSummary(rapors);
  const tkaEval = computeTkaAverage(tka);
  const socEval = evaluateSocialEligibility(social);

  return (
    <section
      id="printable-sunda-portfolio"
      className="relative overflow-hidden rounded-2xl border-2 border-amber-500 bg-gradient-to-br from-[#fffdf7] via-[#fff8e7] to-[#ecfdf5] shadow-lg text-[#2d160c]"
    >
      {/* Background Tipis Garuda Nagara */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 flex items-center justify-center overflow-hidden z-0"
      >
        <img
          src={garudaNagaraImg}
          alt=""
          className="w-[420px] h-[420px] sm:w-[500px] sm:h-[500px] object-contain opacity-[0.07] mix-blend-multiply"
        />
      </div>

      {/* Header Full Color Ciri Khas Kerajaan Sunda */}
      <div className="relative z-10 bg-gradient-to-r from-[#5c111b] via-[#7c1d24] to-[#1e2952] px-6 py-5 text-amber-50 border-b-4 border-amber-400">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <img
              src={MGBK_LOGO}
              alt="Logo MGBK"
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-full object-cover border-2 border-amber-300 bg-white shadow-sm shrink-0"
            />
            <div className="min-w-0">
              <div className="text-[11px] font-bold tracking-wider uppercase text-amber-300">
                SIPENA SMP · Tatar Pasundan Pajajaran · Silih Asah, Silih Asih, Silih Asuh
              </div>
              <h2 className="text-lg sm:text-xl font-extrabold text-white tracking-tight mt-0.5">
                PORTOFOLIO PERENCANAAN PENDIDIKAN &amp; KARIER
              </h2>
              <p className="text-xs text-amber-100/90 mt-0.5">
                TA {student.academicYear} · {referenceLabel || 'Referensi SPMB & Sekolah MAUNG'}
              </p>
            </div>
          </div>

          {/* Ikon Garuda Nagara di Sudut */}
          <div className="shrink-0 flex flex-col items-center gap-1">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl p-1 bg-gradient-to-br from-amber-300 via-yellow-400 to-amber-600 shadow-md">
              <img
                src={garudaNagaraImg}
                alt="Garuda Nagara Kerajaan Sunda"
                className="w-full h-full object-cover rounded-lg bg-[#fffdf7]"
              />
            </div>
            <span className="text-[10px] font-bold tracking-wide text-amber-200 uppercase">
              Garuda Nagara
            </span>
          </div>
        </div>
      </div>

      <div className="h-1.5 bg-gradient-to-r from-[#6b151b] via-[#f59e0b] via-[#047857] to-[#1e3a8a] relative z-10" />

      {/* Konten Utama Full Color */}
      <div className="relative z-10 p-6 space-y-5">
        {/* Identitas & Ringkasan Berwarna */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-xl border-2 border-[#6b151b]/25 bg-gradient-to-br from-[#fff5f5]/95 to-amber-50/90 p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-[#6b151b] uppercase tracking-wide">
              <Award className="w-4 h-4 text-amber-600" />
              Identitas &amp; Domisili
            </div>
            <div className="text-sm font-extrabold text-[#4a0e17]">{student.name}</div>
            <div className="text-xs text-stone-700">
              NISN <span className="font-mono font-semibold">{student.nisn}</span> · Kelas{' '}
              <span className="font-semibold">{student.classSection}</span>
            </div>
            <div className="text-xs text-stone-700 flex items-start gap-1">
              <MapPin className="w-3.5 h-3.5 text-[#6b151b] shrink-0 mt-0.5" />
              <span>
                Kec. {location?.district || student.district}, {location?.regencyCity || student.regencyCity} (
                {student.province || 'Jawa Barat'})
              </span>
            </div>
            <div className="text-[11px] font-semibold text-amber-800">
              Rayon: {location?.detectedRayonCode || '-'}
            </div>
          </div>

          <div className="rounded-xl border-2 border-emerald-500/35 bg-gradient-to-br from-emerald-50/95 to-teal-50/90 p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-900 uppercase tracking-wide">
              <BookOpen className="w-4 h-4 text-emerald-700" />
              Akademik &amp; Afirmasi
            </div>
            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <div className="bg-white/85 rounded-lg p-2 border border-emerald-200">
                <div className="text-[10px] text-emerald-800 font-semibold">Rerata Rapor</div>
                <div className="text-base font-extrabold font-mono text-emerald-950">
                  {raporSum.overallAverage || '-'}
                </div>
              </div>
              <div className="bg-white/85 rounded-lg p-2 border border-emerald-200">
                <div className="text-[10px] text-emerald-800 font-semibold">Rerata TKA</div>
                <div className="text-base font-extrabold font-mono text-emerald-950">
                  {tkaEval.hasTka ? tkaEval.averageTka : '-'}
                </div>
              </div>
            </div>
            <div className="text-[11px] text-emerald-950 font-medium">
              Kepemimpinan: <span className="font-bold">{raporSum.bestLeadership}</span>
            </div>
            <div className="text-[11px] text-emerald-900">
              Status: {socEval.labels[0] || 'Reguler'}
            </div>
          </div>

          <div className="rounded-xl border-2 border-indigo-400/40 bg-gradient-to-br from-indigo-50/95 to-amber-50/90 p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-indigo-950 uppercase tracking-wide">
              <Compass className="w-4 h-4 text-indigo-700" />
              Minat Bakat RIASEC &amp; Karier
            </div>
            <div className="text-sm font-extrabold text-indigo-950">
              Kode Holland: <span className="font-mono text-amber-700">{riasec?.topCode || 'Belum Tes'}</span>
            </div>
            <div className="text-xs text-stone-700">
              Peminatan: <span className="font-semibold">{riasec?.ipaIpsBahasa || '-'}</span>
            </div>
            <div className="text-[11px] text-indigo-900">
              Rumpun: {riasec?.fourClusters?.join(', ') || '-'}
            </div>
            <div className="text-[11px] text-stone-800 pt-1 border-t border-indigo-200/70">
              Target Karier/PT:{' '}
              <span className="font-semibold">
                {intendedUniversity ? `${intendedUniversity} (${intendedMajor || '-'})` : student.careerGoal || '-'}
              </span>
            </div>
          </div>
        </div>

        {/* Ringkasan Pilihan Sekolah 3 Jalur */}
        <div className="rounded-xl border-2 border-amber-400/70 bg-white/90 p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[#6b151b] uppercase tracking-wide">
            <Sparkles className="w-4 h-4 text-amber-600" />
            Pemetaan Rekomendasi Sekolah Lanjutan (Target · Realistis · Alternatif)
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            {[
              {
                title: 'Target / Impian',
                badgeClass: 'bg-[#6b151b] text-amber-100',
                items: recommendations.targetChoices.slice(0, 3),
              },
              {
                title: 'Realistis',
                badgeClass: 'bg-emerald-800 text-emerald-50',
                items: recommendations.realistisChoices.slice(0, 3),
              },
              {
                title: 'Alternatif',
                badgeClass: 'bg-[#1e2952] text-amber-100',
                items: recommendations.alternatifChoices.slice(0, 3),
              },
            ].map((grp) => (
              <div key={grp.title} className="rounded-lg border border-amber-200 bg-amber-50/45 p-3 space-y-2">
                <div className={`inline-block px-2.5 py-0.5 rounded-md text-[11px] font-bold ${grp.badgeClass}`}>
                  {grp.title}
                </div>
                {grp.items.length === 0 ? (
                  <div className="text-stone-500">Belum ada rekomendasi.</div>
                ) : (
                  <ul className="space-y-1.5">
                    {grp.items.map((c) => (
                      <li key={c.schoolId} className="border-b border-amber-200/60 last:border-b-0 pb-1">
                        <div className="font-bold text-[#2d160c]">{c.schoolName}</div>
                        <div className="text-[11px] text-stone-600">
                          {c.recommendedPathway} · Skor {c.eligibilityScore ?? '-'} ·{' '}
                          {c.distanceKm !== null ? `${c.distanceKm} km` : '-'}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Catatan Resmi Di Bawah Portofolio */}
        <div className="rounded-xl border-2 border-amber-500 bg-gradient-to-r from-amber-100 via-yellow-50 to-amber-100 px-4 py-3 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" />
          <p className="text-xs font-semibold text-amber-950 leading-relaxed">
            {PORTFOLIO_DISCLAIMER_TEXT}
          </p>
        </div>
      </div>
    </section>
  );
};
