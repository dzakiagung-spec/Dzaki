import React, { useState } from 'react';
import {
  AcademicRapor,
  AcademicTka,
  Achievement,
  School,
  SmkWeightConfig,
  SocialProfile,
  SpmbSettings,
  Student,
} from '../types/sipena';
import {
  computeOverallRaporSummary,
  computeSmkWeightedScore,
  computeTkaAverage,
  evaluateSocialEligibility,
} from '../utils/calculations';
import { CheckCircle2, GraduationCap, XCircle } from 'lucide-react';

interface MaungPageProps {
  student: Student | null;
  schools: School[];
  rapors: AcademicRapor[];
  tka?: AcademicTka;
  achievements: Achievement[];
  social?: SocialProfile;
  smkWeights: SmkWeightConfig[];
  spmbSettings?: SpmbSettings;
}

export const MaungPage: React.FC<MaungPageProps> = ({
  student,
  schools,
  rapors,
  tka,
  achievements,
  social,
  smkWeights,
  spmbSettings,
}) => {
  const maungSchools = schools.filter((s) => s.isMaung);
  const [targetUniversity, setTargetUniversity] = useState('Institut Teknologi Bandung (ITB) / UNPAD');
  const [targetMajor, setTargetMajor] = useState('Teknik Informatika / Kedokteran');

  const raporSum = computeOverallRaporSummary(rapors);
  const tkaEval = computeTkaAverage(tka);
  const socialEval = evaluateSocialEligibility(social);

  const acadPass = raporSum.overallAverage >= 85;
  const nonAcadPass =
    raporSum.overallAverage >= 80 && ['BAIK', 'SANGAT_BAIK'].includes(raporSum.bestLeadership);
  const bestAcadPiagam = achievements.filter((a) => a.category === 'AKADEMIK').sort((a, b) => b.score - a.score)[0];
  const bestNonAcadPiagam = achievements
    .filter((a) => a.category !== 'AKADEMIK')
    .sort((a, b) => b.score - a.score)[0];

  const smkMaritimeWeight = smkWeights.find((w) => w.id === 'smk_13') || smkWeights[0];
  const smkWeighted = smkMaritimeWeight ? computeSmkWeightedScore(rapors, smkMaritimeWeight) : 0;

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-gradient-to-r from-[#065f46] via-[#5c111b] to-[#92400e] text-amber-50 border-2 border-amber-400/70 p-5 shadow-sm">
        <h1 className="text-xl sm:text-2xl font-bold text-amber-50">Sekolah Manusia Unggul (MAUNG) — Cirebon &amp; Jawa Barat</h1>
        <p className="text-xs sm:text-sm text-amber-100/90 mt-0.5">
          Simulasi kelayakan khusus untuk <strong className="text-amber-200">SMAN 1 Palimanan</strong>, <strong className="text-amber-200">SMAN 2 Kota Cirebon</strong>, <strong className="text-amber-200">SMKN 1 Mundu</strong>, serta Sekolah MAUNG tambahan dari Admin.
        </p>
      </div>

      {student && (
        <div className="sunda-kawung-surface border-2 border-amber-300 rounded-xl p-6 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#4a0e17]">
              Cek Syarat Minimal MAUNG ({spmbSettings?.academicYear || '2026/2027'}) — {student.name} ({student.classSection})
            </h2>
            <span className="text-xs font-semibold text-[#6b151b]">
              {spmbSettings?.maungReference || 'Kepgub 421/Kep.210-Disdik/2026'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="p-4 rounded-xl bg-gradient-to-br from-[#6b151b] to-[#991b1b] text-amber-50 border border-amber-400/60 space-y-1">
              <div className="flex items-center justify-between text-amber-200">
                <span>Rerata Rapor Sem 1–5</span>
                {acadPass ? <CheckCircle2 className="w-4 h-4 text-emerald-300" /> : <XCircle className="w-4 h-4 text-amber-300" />}
              </div>
              <div className="text-lg font-bold font-mono text-white">{raporSum.overallAverage.toFixed(2)}</div>
              <div className="text-amber-100/90">Minimal Akademik: 85.00 · Nonakademik: 80.00</div>
            </div>

            <div className="p-4 rounded-xl bg-gradient-to-br from-[#065f46] to-[#047857] text-emerald-50 border border-emerald-300/60 space-y-1">
              <div className="flex items-center justify-between text-emerald-100">
                <span>Nilai TKA (Khusus SMA)</span>
                {tkaEval.hasTka ? <CheckCircle2 className="w-4 h-4 text-amber-300" /> : <XCircle className="w-4 h-4 text-amber-300" />}
              </div>
              <div className="text-lg font-bold font-mono text-white">
                {tkaEval.hasTka ? tkaEval.averageTka?.toFixed(2) : 'Belum Ada'}
              </div>
              <div className="text-emerald-100/90">SMK MAUNG tidak mewajibkan TKA</div>
            </div>

            <div className="p-4 rounded-xl bg-gradient-to-br from-[#1e2952] to-[#1d4ed8] text-blue-50 border border-blue-300/60 space-y-1">
              <div className="flex items-center justify-between text-blue-100">
                <span>Kepemimpinan &amp; Piagam</span>
                {nonAcadPass ? <CheckCircle2 className="w-4 h-4 text-emerald-300" /> : <XCircle className="w-4 h-4 text-amber-200" />}
              </div>
              <div className="text-sm font-bold text-white">{raporSum.bestLeadership}</div>
              <div className="text-blue-100/90">Syarat Nonakademik: min. BAIK + piagam/SK</div>
            </div>

            <div className="p-4 rounded-xl bg-gradient-to-br from-[#92400e] to-[#b45309] text-amber-50 border border-amber-300/70 space-y-1">
              <div className="flex items-center justify-between text-amber-100">
                <span>Potensi Akademik (IQ)</span>
                {socialEval.cibiValid ? <CheckCircle2 className="w-4 h-4 text-emerald-200" /> : <XCircle className="w-4 h-4 text-amber-200" />}
              </div>
              <div className="text-sm font-bold text-white">
                {socialEval.cibiValid ? `IQ ${social?.cibiIqScore}` : 'Belum Ada / Non-CIBI'}
              </div>
              <div className="text-amber-100/90">Kuota 10% · Wajib TPA/IQ luring &ge; 130</div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-amber-200">
            <div>
              <label className="block text-xs font-semibold text-[#4a0e17] mb-1">
                Rencana Perguruan Tinggi (Wajib untuk Surat Rekomendasi SMP Asal)
              </label>
              <input
                value={targetUniversity}
                onChange={(e) => setTargetUniversity(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Rencana Program Studi Tujuan</label>
              <input
                value={targetMajor}
                onChange={(e) => setTargetMajor(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white"
              />
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {maungSchools.map((sch) => {
          const isSma = sch.level === 'SMA';
          const scorePrestasiRapor = isSma
            ? tkaEval.hasTka && tkaEval.averageTka !== null
              ? Number((0.4 * raporSum.overallAverage + 0.6 * tkaEval.averageTka).toFixed(2))
              : null
            : smkWeighted;
          const scoreMinatAkad = isSma
            ? tkaEval.hasTka && tkaEval.averageTka !== null && bestAcadPiagam
              ? Number((0.4 * tkaEval.averageTka + 0.6 * bestAcadPiagam.score).toFixed(2))
              : null
            : bestAcadPiagam
              ? Number((0.4 * smkWeighted + 0.6 * bestAcadPiagam.score).toFixed(2))
              : null;
          const scoreNonAkad = bestNonAcadPiagam
            ? Number((0.4 * (isSma ? raporSum.overallAverage : smkWeighted) + 0.6 * bestNonAcadPiagam.score).toFixed(2))
            : null;

          return (
            <div key={sch.id} className="bg-[#FFFDF7]/95 border-2 border-amber-300 rounded-xl overflow-hidden flex flex-col justify-between shadow-xs">
              <div className="sunda-ornament-bar" />
              <div className="p-6 space-y-4 flex-1 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-[#065f46]">Sekolah MAUNG · {sch.level} Negeri</div>
                      <h3 className="text-lg font-bold text-[#4a0e17]">{sch.name}</h3>
                      <div className="text-xs text-stone-600">
                        {sch.regencyCity} · {sch.cabangDinas}
                      </div>
                    </div>
                    <GraduationCap className="w-6 h-6 text-[#6b151b] shrink-0" />
                  </div>

                  <div className="text-xs text-stone-700 space-y-1">
                    <div>
                      <strong>Pilihan Maksimal:</strong> {isSma ? '1 Sekolah & 1 Jalur' : '1 Sekolah & maks. 3 Program Keahlian'}
                    </div>
                    <div>
                      <strong>Jurusan / Rumpun:</strong> {sch.majors.join(', ')}
                    </div>
                  </div>

                  <div className="border-t border-amber-200 pt-3 space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-stone-700">
                        {isSma ? 'Kompetensi Akademik (40% Rapor + 60% TKA)' : 'Kompetensi Akademik (100% Rapor Berbobot)'}
                      </span>
                      <span className="font-mono font-bold text-[#6b151b]">
                        {scorePrestasiRapor !== null ? scorePrestasiRapor.toFixed(2) : 'Butuh TKA'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-stone-700">
                        {isSma ? 'Minat/Bakat Akademik (40% TKA + 60% Piagam)' : 'Minat/Bakat Akademik (40% Rapor + 60% Piagam)'}
                      </span>
                      <span className="font-mono font-bold text-[#1e2952]">
                        {scoreMinatAkad !== null ? scoreMinatAkad.toFixed(2) : 'Belum Ada Piagam/TKA'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-stone-700">Nonakademik &amp; Kepemimpinan (40/60)</span>
                      <span className="font-mono font-bold text-[#065f46]">
                        {scoreNonAkad !== null ? scoreNonAkad.toFixed(2) : 'Belum Ada Piagam'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="p-3 bg-amber-100/70 border border-amber-300 rounded-lg text-xs text-[#4a0e17]">
                  Wajib menyertakan surat rekomendasi SMP asal mencantumkan komitmen ke <strong>{targetUniversity}</strong> ({targetMajor}) dan siap mengikuti Uji Kompetensi (3 Juni 2026).
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
