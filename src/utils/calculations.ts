import {
  AcademicRapor,
  AcademicTka,
  Achievement,
  Official10Subjects,
  RiasecDimension,
  RiasecScores,
  School,
  SchoolRecommendationItem,
  SmkWeightConfig,
  SocialProfile,
  SpmbScoreRange,
  Student,
  StudentLocation,
} from '../types/sipena';
import { CIREBON_RAYONS, OFFICIAL_10_SUBJECTS, SPMB_JABAR_PORTAL_URL } from '../data/officialSeeds';

export function computeSemesterRaporTotals(subjects: Official10Subjects): { totalScore: number; averageScore: number } {
  const vals = OFFICIAL_10_SUBJECTS.map((s) => Number(subjects[s.key] || 0));
  const totalScore = Number(vals.reduce((acc, v) => acc + v, 0).toFixed(2));
  const averageScore = Number((totalScore / 10).toFixed(2));
  return { totalScore, averageScore };
}

export function computeOverallRaporSummary(rapors: AcademicRapor[]): {
  semesterCount: number;
  sumSemesterAverages: number;
  overallAverage: number;
  hasFiveSemesters: boolean;
  subjectAverages: Record<keyof Official10Subjects, number>;
  bestLeadership: string;
} {
  if (rapors.length === 0) {
    return {
      semesterCount: 0,
      sumSemesterAverages: 0,
      overallAverage: 0,
      hasFiveSemesters: false,
      subjectAverages: {
        pai: 0, ppkn: 0, bindo: 0, mat: 0, ipa: 0, ips: 0, bing: 0, pjok: 0, informatika: 0, seniPrakarya: 0,
      },
      bestLeadership: 'TIDAK_ADA',
    };
  }

  const sorted = [...rapors].sort((a, b) => a.semester - b.semester);
  const sumSemesterAverages = Number(sorted.reduce((acc, r) => acc + r.averageScore, 0).toFixed(2));
  const overallAverage = Number((sumSemesterAverages / sorted.length).toFixed(2));

  const subjectAverages = {} as Record<keyof Official10Subjects, number>;
  for (const subj of OFFICIAL_10_SUBJECTS) {
    const avg = sorted.reduce((acc, r) => acc + Number(r.subjects?.[subj.key] || 0), 0) / sorted.length;
    subjectAverages[subj.key] = Number(avg.toFixed(2));
  }

  const rankMap: Record<string, number> = { SANGAT_BAIK: 4, BAIK: 3, CUKUP: 2, KURANG: 1, TIDAK_ADA: 0 };
  let bestLeadership = 'TIDAK_ADA';
  for (const r of sorted) {
    const p = r.leadershipPredicate || 'TIDAK_ADA';
    if ((rankMap[p] || 0) > (rankMap[bestLeadership] || 0)) {
      bestLeadership = p;
    }
  }

  return {
    semesterCount: sorted.length,
    sumSemesterAverages,
    overallAverage,
    hasFiveSemesters: sorted.length >= 5,
    subjectAverages,
    bestLeadership,
  };
}

// Official SMK 5-Subject Weighted Formula (Materi hal. 24)
export function computeSmkWeightedScore(rapors: AcademicRapor[], weightConfig: SmkWeightConfig): number {
  if (rapors.length === 0) return 0;
  const w = weightConfig.weights;
  const weightSum = w.bindo + w.mat + w.ipa + w.ips + w.bing || 1;

  const semesterWeightedScores = rapors.map((r) => {
    const s = r.subjects;
    const raw =
      (Number(s.bindo || 0) * w.bindo +
        Number(s.mat || 0) * w.mat +
        Number(s.ipa || 0) * w.ipa +
        Number(s.ips || 0) * w.ips +
        Number(s.bing || 0) * w.bing) /
      5;
    // Normalize back to 0-100 scale for fair cross-track display, while keeping raw weighted sum accurate
    return { rawWeighted: raw, normalized100: (raw * 5) / weightSum };
  });

  const avgNormalized =
    semesterWeightedScores.reduce((acc, item) => acc + item.normalized100, 0) / semesterWeightedScores.length;
  return Number(avgNormalized.toFixed(2));
}

export function computeTkaAverage(tka?: AcademicTka | null): { hasTka: boolean; averageTka: number | null } {
  if (!tka || !tka.hasTkaScore) {
    return { hasTka: false, averageTka: null };
  }
  const extraVals = (tka.additionalSubjects || []).map((s) => Number(s.score || 0));
  const all = [Number(tka.bahasaIndonesia || 0), Number(tka.matematika || 0), ...extraVals];
  const avg = all.reduce((a, b) => a + b, 0) / all.length;
  return { hasTka: true, averageTka: Number(avg.toFixed(2)) };
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

export function detectRayonFromDistrict(regencyCity: string, district: string): string | null {
  const normCity = regencyCity.trim().toLowerCase();
  const normDistrict = district.trim().toLowerCase();
  for (const r of CIREBON_RAYONS) {
    if (r.regencyCity.toLowerCase() === normCity) {
      if (r.districts.some((d) => d.toLowerCase() === normDistrict)) {
        return r.rayonCode;
      }
    }
  }
  for (const r of CIREBON_RAYONS) {
    if (r.borderDistricts?.some((d) => d.toLowerCase() === normDistrict)) {
      return r.rayonCode;
    }
  }
  return null;
}

export function resolveSchoolProvince(school?: Pick<School, 'province'> | null): string {
  return school?.province?.trim() || 'Jawa Barat';
}

export function resolveStudentProvince(
  student?: Pick<Student, 'province'> | null,
  location?: Pick<StudentLocation, 'province'> | null
): string {
  return location?.province?.trim() || student?.province?.trim() || 'Jawa Barat';
}

export function mapRiasecToTracks(scores: RiasecScores): {
  topCode: string;
  ipaIpsBahasa: string;
  fourClusters: string[];
  smkClusters: string[];
} {
  const ordered = (Object.entries(scores) as [RiasecDimension, number][]).sort((a, b) => b[1] - a[1]);
  const topCode = ordered.slice(0, 3).map(([k]) => k).join('');
  const top1 = ordered[0]?.[0] || 'I';
  const top2 = ordered[1]?.[0] || 'R';

  // Model 1: IPA / IPS / Bahasa
  let ipaIpsBahasa = 'IPA';
  if (['I', 'R'].includes(top1)) {
    ipaIpsBahasa = 'IPA';
  } else if (['S', 'E', 'C'].includes(top1)) {
    ipaIpsBahasa = 'IPS';
  } else if (top1 === 'A') {
    ipaIpsBahasa = top2 === 'S' || top2 === 'E' ? 'Bahasa & Humaniora' : 'Bahasa / Seni';
  }

  // Model 2: 4 Rumpun Baru (Sains & Kesehatan, Teknologi & Rekayasa, Sosial, Humaniora)
  const clusterScores: { name: string; score: number }[] = [
    { name: 'Sains & Kesehatan', score: scores.I * 1.1 + scores.S * 0.5 },
    { name: 'Teknologi & Rekayasa', score: scores.R * 1.1 + scores.I * 0.6 },
    { name: 'Sosial', score: scores.E * 0.9 + scores.S * 0.8 + scores.C * 0.6 },
    { name: 'Humaniora', score: scores.A * 1.1 + scores.S * 0.6 },
  ];
  clusterScores.sort((a, b) => b.score - a.score);
  const fourClusters = clusterScores.slice(0, 2).map((c) => c.name);

  // Model 3: SMK Clusters
  const smkScores: { name: string; score: number }[] = [
    { name: 'Teknologi Manufaktur, Konstruksi & Kemaritiman', score: scores.R * 1.2 + scores.I * 0.4 },
    { name: 'Teknologi Informasi (PPLG / TJKT)', score: scores.I * 0.9 + scores.R * 0.8 + scores.C * 0.4 },
    { name: 'Bisnis, Akuntansi & Manajemen Perkantoran', score: scores.C * 1.0 + scores.E * 0.9 },
    { name: 'Kesehatan & Pekerjaan Sosial', score: scores.S * 1.1 + scores.I * 0.6 },
    { name: 'Seni, Desain & Pariwisata', score: scores.A * 1.1 + scores.E * 0.5 + scores.S * 0.4 },
  ];
  smkScores.sort((a, b) => b.score - a.score);
  const smkClusters = smkScores.slice(0, 2).map((c) => c.name);

  return { topCode, ipaIpsBahasa, fourClusters, smkClusters };
}

export function evaluateSocialEligibility(profile?: SocialProfile | null): {
  isKetmEligible: boolean;
  isDirectPlacementEligible: boolean;
  isMbkEligible: boolean;
  cibiValid: boolean;
  labels: string[];
  warnings: string[];
} {
  if (!profile) {
    return {
      isKetmEligible: false,
      isDirectPlacementEligible: false,
      isMbkEligible: false,
      cibiValid: false,
      labels: ['Reguler (Belum ada data Desil/Afirmasi)'],
      warnings: [],
    };
  }

  const labels: string[] = [];
  const warnings: string[] = [];

  const isDesil1 = profile.desilDtsen === 1;
  const isDesil1to4 = profile.desilDtsen >= 1 && profile.desilDtsen <= 4;
  const isDesil1to5 = profile.desilDtsen >= 1 && profile.desilDtsen <= 5;
  const isKetmEligible = isDesil1to5 || profile.pkhStatus || profile.sembakoStatus || profile.pbiJkStatus || profile.kipPipStatus;

  if (isDesil1) {
    labels.push('Prioritas Penempatan Langsung KETM (Desil 1 DTSEN, kuota maks. 25%)');
  } else if (isDesil1to4) {
    labels.push(`Afirmasi KETM (Desil ${profile.desilDtsen} DTSEN — PKH/Sembako)`);
  } else if (isDesil1to5) {
    labels.push(`Afirmasi KETM (Desil ${profile.desilDtsen} DTSEN — PBI-JK/Atensi)`);
  }
  if (profile.kipPipStatus) labels.push('Terdaftar KIP/PIP');
  if (profile.pkhStatus) labels.push('Peserta PKH');

  let cibiValid = false;
  if (profile.mbkType === 'DISABILITAS') {
    labels.push('Afirmasi MBK (Penyandang Disabilitas)');
  } else if (profile.mbkType === 'CIBI') {
    if ((profile.cibiIqScore || 0) >= 130 && profile.cibiAssessmentMode === 'OFFLINE_PSYCHOLOGIST') {
      cibiValid = true;
      labels.push(`Afirmasi MBK CIBI Valid (IQ ${profile.cibiIqScore} Wechsler, Asesmen Luring Psikolog HIMPSI)`);
    } else if (profile.cibiAssessmentMode === 'ONLINE') {
      warnings.push('Diagnosis CIBI daring TIDAK berlaku menurut Juknis SPMB Jabar 2026 hal. 61 (wajib luring oleh psikolog HIMPSI/PT terakreditasi).');
    } else {
      warnings.push('Skor IQ CIBI wajib >= 130 skala Wechsler dengan bukti asesmen luring psikolog HIMPSI.');
    }
  }

  if (labels.length === 0) {
    labels.push(profile.desilDtsen > 0 ? `Desil ${profile.desilDtsen} (Non-KETM Afirmasi)` : 'Jalur Reguler');
  }

  return {
    isKetmEligible,
    isDirectPlacementEligible: isDesil1,
    isMbkEligible: profile.mbkType === 'DISABILITAS' || cibiValid,
    cibiValid,
    labels,
    warnings,
  };
}

export function generateSchoolRecommendations(params: {
  student: Student;
  rapors: AcademicRapor[];
  tka?: AcademicTka | null;
  achievements: Achievement[];
  riasec?: { scores: RiasecScores; topCode: string; fourClusters: string[]; smkClusters: string[] } | null;
  location?: StudentLocation | null;
  social?: SocialProfile | null;
  schools: School[];
  smkWeights: SmkWeightConfig[];
  spmbScoreRanges?: SpmbScoreRange[];
}): {
  targetChoices: SchoolRecommendationItem[];
  realistisChoices: SchoolRecommendationItem[];
  alternatifChoices: SchoolRecommendationItem[];
} {
  const { student, rapors, tka, achievements, riasec, location, social, schools, smkWeights, spmbScoreRanges = [] } = params;
  const raporSummary = computeOverallRaporSummary(rapors);
  const { hasTka, averageTka } = computeTkaAverage(tka);
  const socialEval = evaluateSocialEligibility(social);

  const bestAcadPiagam = achievements
    .filter((a) => a.category === 'AKADEMIK')
    .sort((a, b) => b.score - a.score)[0];
  const bestNonAcadPiagam = achievements
    .filter((a) => a.category === 'NONAKADEMIK' || a.category === 'KEPEMIMPINAN')
    .sort((a, b) => b.score - a.score)[0];

  const defaultSmkWeight = smkWeights[0] || {
    id: 'default',
    indexNo: 1,
    bidangKeahlian: 'Umum',
    programKeahlian: 'Teknik',
    weights: { bindo: 2, mat: 3, ipa: 3, ips: 1, bing: 2 },
    isRombelCapped: false,
    isOfficialFromDeck: true,
    visibility: 'SCHOOL_PUBLIC' as const,
  };

  const studentProvince = resolveStudentProvince(student, location);
  const sameProvinceSchools = schools.filter(
    (s) => resolveSchoolProvince(s).toLowerCase() === studentProvince.toLowerCase()
  );

  const detectedRayon =
    location?.detectedRayonCode || detectRayonFromDistrict(student.regencyCity, student.district) || '';

  const evaluated: SchoolRecommendationItem[] = sameProvinceSchools.map((school) => {
    const distanceKm =
      location && typeof location.latitude === 'number' && typeof location.longitude === 'number'
        ? haversineKm(location.latitude, location.longitude, school.latitude, school.longitude)
        : null;

    const inRayon = Boolean(detectedRayon && school.rayonCodes.includes(detectedRayon));

    // RIASEC fit score (0 - 100)
    let fitScore = 65;
    const majorsMatched: string[] = [];
    if (riasec) {
      const targetInterests = [...riasec.fourClusters, ...riasec.smkClusters].map((s) => s.toLowerCase());
      for (const m of school.majors) {
        const mLow = m.toLowerCase();
        if (
          targetInterests.some((t) => mLow.includes(t.split(' ')[0]) || t.includes(mLow.split(' ')[0])) ||
          (riasec.topCode.includes('R') && (mLow.includes('teknik') || mLow.includes('nautika') || mLow.includes('otomotif'))) ||
          (riasec.topCode.includes('I') && (mLow.includes('sains') || mLow.includes('ipa') || mLow.includes('pplg') || mLow.includes('tjkt'))) ||
          (riasec.topCode.includes('C') && (mLow.includes('akuntansi') || mLow.includes('perkantoran'))) ||
          (riasec.topCode.includes('E') && (mLow.includes('pemasaran') || mLow.includes('sosial'))) ||
          (riasec.topCode.includes('A') && (mLow.includes('bahasa') || mLow.includes('humaniora') || mLow.includes('desain')))
        ) {
          majorsMatched.push(m);
        }
      }
      fitScore = majorsMatched.length > 0 ? Math.min(96, 76 + majorsMatched.length * 6) : 68;
    } else if (school.majors.length > 0) {
      majorsMatched.push(school.majors[0]);
    }

    const notes: string[] = [];
    let eligibilityScore: number | null = null;
    let recommendedPathway = 'Domisili';
    let statusLabel = 'Layak Dipertimbangkan';
    let tier: 'TARGET' | 'REALISTIS' | 'ALTERNATIF' = 'REALISTIS';

    if (school.isMaung) {
      if (school.level === 'SMA') {
        const meetsMinRapor = raporSummary.overallAverage >= 85;
        const meetsNonAcadMin =
          raporSummary.overallAverage >= 80 &&
          ['BAIK', 'SANGAT_BAIK'].includes(raporSummary.bestLeadership) &&
          Boolean(bestNonAcadPiagam);

        if (hasTka && averageTka !== null && meetsMinRapor) {
          const scoreRaporTka = Number((0.4 * raporSummary.overallAverage + 0.6 * averageTka).toFixed(2));
          eligibilityScore = scoreRaporTka;
          recommendedPathway = socialEval.cibiValid
            ? 'MAUNG Potensi Akademik (IQ >= 130)'
            : 'MAUNG Kompetensi Akademik (Rapor & TKA)';
          statusLabel = 'Memenuhi Syarat Minimal MAUNG';
          notes.push(`Rerata rapor ${raporSummary.overallAverage} (>= 85) & TKA ${averageTka}. Wajib surat rekomendasi PT & persetujuan ortu.`);
          tier = scoreRaporTka >= 86 ? 'TARGET' : 'REALISTIS';
        } else if (meetsNonAcadMin && bestNonAcadPiagam) {
          eligibilityScore = Number((0.4 * raporSummary.overallAverage + 0.6 * bestNonAcadPiagam.score).toFixed(2));
          recommendedPathway = 'MAUNG Kompetensi Nonakademik & Kepemimpinan';
          statusLabel = 'Memenuhi Jalur Nonakademik MAUNG';
          notes.push('Rerata rapor >= 80, predikat kepemimpinan minimal BAIK, dan memiliki piagam/SK.');
          tier = 'TARGET';
        } else {
          recommendedPathway = hasTka ? 'MAUNG (Target Peningkatan Nilai)' : 'MAUNG (Menunggu Nilai TKA)';
          statusLabel = !hasTka
            ? 'Belum dapat dianalisis penuh (Nilai TKA belum tersedia)'
            : 'Rerata rapor belum memenuhi batas minimal 85';
          notes.push('Sekolah MAUNG mensyaratkan rerata rapor >= 85 (akademik) atau >= 80 + kepemimpinan BAIK (nonakademik) serta TKA untuk SMA.');
          tier = 'TARGET';
        }
      } else {
        // SMK MAUNG (Tanpa TKA)
        const smkWeighted = computeSmkWeightedScore(rapors, defaultSmkWeight);
        if (raporSummary.overallAverage >= 85) {
          eligibilityScore = smkWeighted;
          recommendedPathway = 'SMK MAUNG Kompetensi Akademik (Tanpa TKA)';
          statusLabel = 'Memenuhi Syarat Minimal SMK MAUNG';
          notes.push(`Rerata rapor ${raporSummary.overallAverage} (>= 85), nilai berbobot 5 mapel: ${smkWeighted}.`);
          tier = 'TARGET';
        } else {
          eligibilityScore = smkWeighted || null;
          recommendedPathway = 'SMK MAUNG (Target Peningkatan)';
          statusLabel = 'Rerata rapor belum mencapai 85';
          notes.push('SMK MAUNG tidak mensyaratkan TKA, namun mewajibkan rerata rapor >= 85 (akademik) atau >= 80 + piagam.');
          tier = 'TARGET';
        }
      }
    } else if (school.level === 'SMA') {
      if (socialEval.isDirectPlacementEligible && inRayon) {
        recommendedPathway = 'Afirmasi KETM Penempatan Langsung (Desil 1)';
        eligibilityScore = 92;
        statusLabel = 'Prioritas Utama Afirmasi Desil 1';
        notes.push('Desil 1 DTSEN berhak prioritas penempatan langsung hingga 25% kuota pada sekolah rayon terdekat.');
        tier = 'REALISTIS';
      } else if (socialEval.isKetmEligible) {
        recommendedPathway = 'Afirmasi KETM (Kuota 30%)';
        eligibilityScore = raporSummary.overallAverage || 75;
        statusLabel = 'Layak Jalur Afirmasi KETM';
        notes.push('Menggunakan data DTSEN/PKH/Sembako/PBI-JK/KIP (SKTM tidak berlaku).');
        tier = inRayon ? 'REALISTIS' : 'ALTERNATIF';
      } else if (hasTka && averageTka !== null) {
        const prestScore = Number((0.5 * raporSummary.overallAverage + 0.5 * averageTka).toFixed(2));
        eligibilityScore = prestScore;
        recommendedPathway = inRayon && distanceKm !== null && distanceKm <= 4
          ? 'Domisili Rayon / Prestasi Nilai Rapor'
          : 'Prestasi Nilai Rapor (50% Rapor + 50% TKA)';
        statusLabel = inRayon ? 'Masuk Rayon Domisili & Siap Prestasi' : 'Jalur Prestasi Rapor + TKA';
        if (bestAcadPiagam) {
          notes.push(`Tersedia opsi Bidang Akademik (50% TKA + 50% Piagam ${bestAcadPiagam.title}).`);
        }
        tier = prestScore >= 85 && !inRayon ? 'TARGET' : inRayon ? 'REALISTIS' : 'ALTERNATIF';
      } else if (inRayon && (location?.kkDurationMonths ?? 12) >= 12) {
        recommendedPathway = 'Domisili Rayon (Kuota 35%, Tanpa TKA)';
        eligibilityScore = raporSummary.overallAverage || 70;
        statusLabel = 'Memenuhi Rayon & Usia KK >= 1 Tahun';
        notes.push('Jalur Prestasi Rapor/Akademik SMA membutuhkan TKA; jalur Domisili tetap dapat diikuti.');
        tier = distanceKm !== null && distanceKm <= 6 ? 'REALISTIS' : 'ALTERNATIF';
      } else if (school.status === 'SWASTA') {
        recommendedPathway = 'Seleksi Reguler Sekolah Swasta';
        eligibilityScore = raporSummary.overallAverage || 72;
        statusLabel = 'Alternatif Sekolah Swasta Terakreditasi';
        notes.push('Pilihan aman bila kuota domisili/prestasi negeri padat.');
        tier = 'ALTERNATIF';
      } else {
        recommendedPathway = bestNonAcadPiagam
          ? 'Prestasi Nonakademik (40% Rapor + 60% Piagam)'
          : 'Prestasi / Domisili (Perlu Kelengkapan Data)';
        eligibilityScore = bestNonAcadPiagam
          ? Number((0.4 * raporSummary.overallAverage + 0.6 * bestNonAcadPiagam.score).toFixed(2))
          : null;
        statusLabel = hasTka ? 'Luar Rayon Utama' : 'Menunggu TKA / Verifikasi Rayon';
        tier = 'ALTERNATIF';
      }
    } else if (school.level === 'SMK') {
      const smkWeighted = computeSmkWeightedScore(rapors, defaultSmkWeight);
      if (socialEval.isKetmEligible) {
        recommendedPathway = 'Afirmasi KETM SMK (Kuota 30%)';
        eligibilityScore = smkWeighted || raporSummary.overallAverage;
        statusLabel = 'Layak Afirmasi SMK (Tanpa TKA)';
        tier = 'REALISTIS';
      } else if (bestAcadPiagam || bestNonAcadPiagam) {
        const piagam = bestAcadPiagam || bestNonAcadPiagam!;
        eligibilityScore = Number((0.4 * raporSummary.overallAverage + 0.6 * piagam.score).toFixed(2));
        recommendedPathway = 'Prestasi SMK (40% Rapor + 60% Piagam, Tanpa TKA)';
        statusLabel = 'Kuat di Jalur Prestasi SMK';
        tier = eligibilityScore >= 78 ? 'REALISTIS' : 'ALTERNATIF';
      } else {
        eligibilityScore = smkWeighted || raporSummary.overallAverage || null;
        recommendedPathway =
          distanceKm !== null && distanceKm <= 5
            ? 'Domisili Terdekat SMK (<= 10%) / Prestasi Rapor (25%)'
            : 'Prestasi Nilai Rapor SMK (100% Rapor, Tanpa TKA)';
        statusLabel = raporSummary.overallAverage > 0 ? 'Siap Seleksi SMK Tanpa TKA' : 'Lengkapi Nilai Rapor';
        notes.push('SPMB SMK Reguler 2026 tidak mensyaratkan TKA.');
        tier = school.status === 'SWASTA' ? 'ALTERNATIF' : (smkWeighted >= 80 ? 'REALISTIS' : 'ALTERNATIF');
      }
    } else {
      // MA / Pesantren
      eligibilityScore = raporSummary.overallAverage || null;
      recommendedPathway = 'Seleksi Madrasah Aliyah (Kemenag / Jalur Prestasi & Reguler)';
      statusLabel = 'Alternatif Madrasah Unggulan';
      notes.push('Mengacu pada ketentuan PPDB Madrasah Kementerian Agama.');
      tier = 'ALTERNATIF';
    }

    if (distanceKm !== null) {
      notes.unshift(`Jarak udara dari rumah: ${distanceKm} km${inRayon ? ' (Dalam Rayon)' : ''}.`);
    }

    const matchedRange =
      spmbScoreRanges.find((r) => r.schoolId === school.id) ||
      spmbScoreRanges.find(
        (r) => r.schoolName.trim().toLowerCase() === school.name.trim().toLowerCase()
      );

    let spmb2026Summary: SchoolRecommendationItem['spmb2026Summary'] = null;
    if (matchedRange) {
      spmb2026Summary = {
        lowestScore: matchedRange.lowestScore,
        highestScore: matchedRange.highestScore,
        pathway: matchedRange.pathway,
        scoreUnit: matchedRange.scoreUnit,
        sourceUrl: matchedRange.sourceUrl || SPMB_JABAR_PORTAL_URL,
        isVerifiedPortal: matchedRange.isVerifiedPortal,
      };
      const unitLabel =
        matchedRange.scoreUnit === 'SKOR_AKHIR'
          ? 'skor akhir'
          : matchedRange.scoreUnit === 'JARAK_METER'
            ? 'meter'
            : 'rerata nilai';
      let compareText = `Rentang SPMB 2026 (${matchedRange.pathway}): terendah ${matchedRange.lowestScore} – tertinggi ${matchedRange.highestScore} (${unitLabel}).`;
      if (
        eligibilityScore !== null &&
        matchedRange.scoreUnit === 'RERATA_NILAI'
      ) {
        if (eligibilityScore >= matchedRange.highestScore) {
          compareText += ` Skor Anda (${eligibilityScore.toFixed(2)}) melampaui batas tertinggi acuan.`;
        } else if (eligibilityScore >= matchedRange.lowestScore) {
          compareText += ` Skor Anda (${eligibilityScore.toFixed(2)}) berada di dalam rentang lolos acuan.`;
        } else {
          compareText += ` Skor Anda (${eligibilityScore.toFixed(2)}) masih di bawah nilai terendah acuan (${matchedRange.lowestScore}).`;
        }
      }
      notes.push(compareText);
    }

    return {
      schoolId: school.id,
      schoolName: school.name,
      level: school.level,
      status: school.status,
      isMaung: school.isMaung,
      tier,
      recommendedPathway,
      eligibilityScore,
      fitScore,
      distanceKm,
      inRayon,
      majorsMatched: majorsMatched.slice(0, 3),
      statusLabel,
      notes,
      spmb2026Summary,
    };
  });

  const sortFn = (a: SchoolRecommendationItem, b: SchoolRecommendationItem) => {
    const scoreA = (a.eligibilityScore ?? 50) * 0.55 + a.fitScore * 0.45 - (a.distanceKm ? Math.min(a.distanceKm, 25) * 0.4 : 0);
    const scoreB = (b.eligibilityScore ?? 50) * 0.55 + b.fitScore * 0.45 - (b.distanceKm ? Math.min(b.distanceKm, 25) * 0.4 : 0);
    return scoreB - scoreA;
  };

  return {
    targetChoices: evaluated.filter((e) => e.tier === 'TARGET').sort(sortFn).slice(0, 5),
    realistisChoices: evaluated.filter((e) => e.tier === 'REALISTIS').sort(sortFn).slice(0, 6),
    alternatifChoices: evaluated.filter((e) => e.tier === 'ALTERNATIF').sort(sortFn).slice(0, 6),
  };
}

export interface RiasecSchoolSuggestion {
  schoolId: string;
  schoolName: string;
  level: School['level'];
  status: School['status'];
  province: string;
  regencyCity: string;
  isMaung: boolean;
  fitScore: number;
  distanceKm: number | null;
  matchedMajors: string[];
  riasecReason: string;
}

export interface RiasecLevelRecommendations {
  sma: RiasecSchoolSuggestion[];
  smk: RiasecSchoolSuggestion[];
  ma: RiasecSchoolSuggestion[];
  pesantren: RiasecSchoolSuggestion[];
}

const RIASEC_KEYWORD_MAP: Record<RiasecDimension, string[]> = {
  R: ['teknik', 'rekayasa', 'otomotif', 'mesin', 'las', 'konstruksi', 'nautika', 'teknika', 'kelistrikan', 'pertanian', 'agribisnis', 'geomatika', 'energi'],
  I: ['ipa', 'sains', 'kesehatan', 'pplg', 'tjkt', 'komputer', 'jaringan', 'informatika', 'kimia', 'farmasi', 'keperawatan', 'laboratorium', 'analis'],
  A: ['bahasa', 'humaniora', 'seni', 'desain', 'dkv', 'animasi', 'broadcasting', 'busana', 'musik', 'kri', 'sastra', 'tata boga', 'kuliner'],
  S: ['sosial', 'kesehatan', 'keperawatan', 'layanan', 'pariwisata', 'keagamaan', 'tahfidz', 'kitab', 'pendidikan', 'pekerjaan sosial'],
  E: ['sosial', 'pemasaran', 'bisnis', 'manajemen', 'perhotelan', 'pariwisata', 'kuliner', 'kewirausahaan', 'ips'],
  C: ['akuntansi', 'keuangan', 'perkantoran', 'manajemen', 'logistik', 'administrasi', 'tjkt', 'kitab'],
};

export function generateRiasecLevelRecommendations(params: {
  student: Student;
  riasec?: { scores: RiasecScores; topCode: string; fourClusters: string[]; smkClusters: string[] } | null;
  location?: StudentLocation | null;
  schools: School[];
}): RiasecLevelRecommendations {
  const { student, riasec, location, schools } = params;
  const studentProvince = resolveStudentProvince(student, location);

  const rankedDims: RiasecDimension[] = riasec
    ? (Object.entries(riasec.scores) as [RiasecDimension, number][])
        .sort((a, b) => b[1] - a[1])
        .map(([k]) => k)
    : ['I', 'R', 'C', 'E', 'S', 'A'];

  const primaryDim = rankedDims[0] || 'I';
  const secondaryDim = rankedDims[1] || 'R';
  const tertiaryDim = rankedDims[2] || 'C';

  const scoreSchoolForRiasec = (school: School): RiasecSchoolSuggestion => {
    const prov = resolveSchoolProvince(school);
    const sameProv = prov.toLowerCase() === studentProvince.toLowerCase();
    const distanceKm =
      location && typeof location.latitude === 'number' && typeof location.longitude === 'number'
        ? haversineKm(location.latitude, location.longitude, school.latitude, school.longitude)
        : null;

    const matchedMajors: string[] = [];
    let keywordPoints = 0;

    for (const major of school.majors) {
      const mLow = major.toLowerCase();
      let majorPts = 0;
      if (RIASEC_KEYWORD_MAP[primaryDim].some((kw) => mLow.includes(kw))) majorPts += 16;
      if (RIASEC_KEYWORD_MAP[secondaryDim].some((kw) => mLow.includes(kw))) majorPts += 10;
      if (RIASEC_KEYWORD_MAP[tertiaryDim].some((kw) => mLow.includes(kw))) majorPts += 5;
      if (majorPts > 0) {
        matchedMajors.push(major);
        keywordPoints += majorPts;
      }
    }

    if (matchedMajors.length === 0 && school.majors.length > 0) {
      matchedMajors.push(school.majors[0]);
    }

    // Level affinity bonus from RIASEC code
    let levelAffinity = 0;
    if (school.level === 'SMA' && (primaryDim === 'I' || primaryDim === 'S' || primaryDim === 'A')) levelAffinity += 8;
    if (school.level === 'SMK' && (primaryDim === 'R' || primaryDim === 'C' || primaryDim === 'E' || primaryDim === 'A')) levelAffinity += 8;
    if (school.level === 'MA' && (primaryDim === 'S' || primaryDim === 'I' || primaryDim === 'A' || primaryDim === 'C')) levelAffinity += 8;
    if (school.level === 'PESANTREN' && (primaryDim === 'S' || primaryDim === 'A' || primaryDim === 'C' || primaryDim === 'I')) levelAffinity += 8;

    const provBonus = sameProv ? 14 : 0;
    const proxBonus = distanceKm !== null ? Math.max(0, 8 - Math.min(distanceKm, 40) * 0.2) : 0;
    const rawFit = 58 + Math.min(26, keywordPoints) + levelAffinity + (sameProv ? 6 : 0);
    const fitScore = Math.min(98, Math.round(rawFit));

    const codeLabel = riasec?.topCode || `${primaryDim}${secondaryDim}${tertiaryDim}`;
    const riasecReason = `Cocok kode RIASEC ${codeLabel}: peminatan ${matchedMajors.slice(0, 2).join(', ') || school.level}${sameProv ? ` (${prov})` : ` (Luar Provinsi: ${prov})`}.`;

    return {
      schoolId: school.id,
      schoolName: school.name,
      level: school.level,
      status: school.status,
      province: prov,
      regencyCity: school.regencyCity,
      isMaung: school.isMaung,
      fitScore,
      distanceKm,
      matchedMajors: matchedMajors.slice(0, 3),
      riasecReason,
      _sortWeight: fitScore + provBonus + proxBonus,
    } as RiasecSchoolSuggestion & { _sortWeight: number };
  };

  const pickByLevel = (lvl: School['level'], limit = 5): RiasecSchoolSuggestion[] => {
    const scored = schools
      .filter((s) => s.level === lvl)
      .map(scoreSchoolForRiasec)
      .sort((a, b) => ((b as unknown as { _sortWeight: number })._sortWeight - (a as unknown as { _sortWeight: number })._sortWeight));
    return scored.slice(0, limit).map((item) => {
      const { _sortWeight: _, ...rest } = item as RiasecSchoolSuggestion & { _sortWeight: number };
      void _;
      return rest;
    });
  };

  return {
    sma: pickByLevel('SMA', 5),
    smk: pickByLevel('SMK', 5),
    ma: pickByLevel('MA', 5),
    pesantren: pickByLevel('PESANTREN', 5),
  };
}

