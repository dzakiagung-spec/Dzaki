import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import garudaNagaraImg from '../assets/images/garuda_nagara_emblem_1796120983144.jpg';
import {
  AcademicRapor,
  AcademicTka,
  RiasecAttempt,
  School,
  SchoolRecommendationItem,
  SocialProfile,
  Student,
  StudentLocation,
} from '../types/sipena';
import { computeOverallRaporSummary, computeTkaAverage, evaluateSocialEligibility } from '../utils/calculations';

export const PORTFOLIO_DISCLAIMER_TEXT =
  'CATATAN PENTING: Berkas PORTOFOLIO PERENCANAAN PENDIDIKAN & KARIER ini disusun semata-mata sebagai gambaran, pemetaan potensi, dan bahan pertimbangan perencanaan pendidikan siswa. Dokumen ini BUKAN merupakan hasil resmi seleksi SPMB/MAUNG maupun jaminan atau janji bahwa siswa akan diterima di sekolah pilihannya.';

async function loadImageAsDataUrl(src: string): Promise<string | null> {
  if (typeof window === 'undefined' || !src) return null;
  try {
    return await new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth || 512;
          canvas.height = img.naturalHeight || 512;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(null);
            return;
          }
          ctx.drawImage(img, 0, 0);
          resolve(canvas.toDataURL('image/jpeg', 0.9));
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = src;
    });
  } catch {
    return null;
  }
}

export function exportWorkbookXlsx(params: {
  students: Student[];
  rapors: AcademicRapor[];
  tkas: AcademicTka[];
  riasecAttempts: RiasecAttempt[];
  locations: StudentLocation[];
  socials: SocialProfile[];
}) {
  const { students, rapors, tkas, riasecAttempts, locations, socials } = params;
  const wb = XLSX.utils.book_new();

  const profilRows = students.map((s) => ({
    NISN: s.nisn,
    Nama_Lengkap: s.name,
    Kelas: s.classSection,
    Tingkat: s.grade,
    Jenis_Kelamin: s.gender,
    Tanggal_Lahir: s.birthDate,
    Provinsi: s.province || 'Jawa Barat',
    Kecamatan: s.district,
    Kab_Kota: s.regencyCity,
    Asal_Sekolah: s.schoolOrigin,
    WhatsApp_Siswa: s.whatsappNumber || '-',
    WhatsApp_Ortu: s.parentWhatsapp || '-',
    Cita_Cita: s.careerGoal || '-',
  }));

  const akademikRows = students.map((s) => {
    const stuRapors = rapors.filter((r) => r.studentId === s.id);
    const summary = computeOverallRaporSummary(stuRapors);
    const tka = tkas.find((t) => t.studentId === s.id);
    const tkaEval = computeTkaAverage(tka);
    return {
      NISN: s.nisn,
      Nama: s.name,
      Kelas: s.classSection,
      Jumlah_Semester: summary.semesterCount,
      Rerata_Rapor_10_Mapel: summary.overallAverage,
      Status_TKA: tkaEval.hasTka ? 'Tersedia' : 'Belum Tersedia',
      TKA_B_Indonesia: tkaEval.hasTka ? tka?.bahasaIndonesia : '-',
      TKA_Matematika: tkaEval.hasTka ? tka?.matematika : '-',
      Rerata_TKA: tkaEval.averageTka ?? '-',
      Predikat_Kepemimpinan: summary.bestLeadership,
    };
  });

  const riasecRows = students.map((s) => {
    const attempt = riasecAttempts.find((r) => r.studentId === s.id);
    return {
      NISN: s.nisn,
      Nama: s.name,
      Kelas: s.classSection,
      Kode_RIASEC: attempt?.topCode || 'Belum Tes',
      Peminatan_IPA_IPS_Bahasa: attempt?.ipaIpsBahasa || '-',
      Rumpun_Kurikulum_Baru: attempt?.fourClusters?.join(', ') || '-',
      Rumpun_SMK_Cocok: attempt?.smkClusters?.join(', ') || '-',
    };
  });

  const domisiliDesilRows = students.map((s) => {
    const loc = locations.find((l) => l.studentId === s.id);
    const soc = socials.find((p) => p.studentId === s.id);
    const evalSoc = evaluateSocialEligibility(soc);
    return {
      NISN: s.nisn,
      Nama: s.name,
      Kelas: s.classSection,
      Kecamatan: loc?.district || s.district,
      Rayon_Terdeteksi: loc?.detectedRayonCode || '-',
      Usia_KK_Bulan: loc?.kkDurationMonths ?? '-',
      Desil_DTSEN: soc?.desilDtsen ?? '-',
      KIP_PIP: soc?.kipPipStatus ? 'Ya' : 'Tidak',
      Status_Afirmasi: evalSoc.labels.join('; '),
    };
  });

  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(profilRows), 'Profil_Siswa');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(akademikRows), 'Akademik_Rapor_TKA');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(riasecRows), 'RIASEC_Peminatan');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(domisiliDesilRows), 'Domisili_Desil');

  XLSX.writeFile(wb, `Rekap_SIPENA_SMP_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function downloadStudentExcelTemplate() {
  const wb = XLSX.utils.book_new();
  const sample = [
    {
      NISN: '0115566778',
      Nama: 'Contoh Siswa Gegesik',
      Kelas: '9A',
      Tanggal_Lahir: '2011-04-12',
      Jenis_Kelamin: 'L',
      Provinsi: 'Jawa Barat',
      Kecamatan: 'Gegesik',
      Kab_Kota: 'Kabupaten Cirebon',
      WhatsApp_Siswa: '081234567890',
      WhatsApp_Ortu: '081298765432',
      Cita_Cita: 'Teknik Elektro / SMAN 1 Palimanan',
    },
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sample), 'Template_Siswa');
  XLSX.writeFile(wb, 'Template_Impor_Siswa_SIPENA.xlsx');
}

export function downloadSchoolExcelTemplate() {
  const wb = XLSX.utils.book_new();
  const sample = [
    {
      Nama_Sekolah: 'SMAN 1 Plumbon',
      Jenjang: 'SMA',
      Status: 'NEGERI',
      MAUNG: 'TIDAK',
      Provinsi: 'Jawa Barat',
      Cabang_Dinas: 'Wilayah X',
      Kab_Kota: 'Kabupaten Cirebon',
      Kecamatan: 'Plumbon',
      Rayon: 'KAB_CIREBON_RAYON_BARAT',
      Latitude: -6.7061,
      Longitude: 108.4743,
      Jurusan: 'Sains & Kesehatan (IPA); Sosial (IPS); Humaniora & Bahasa',
    },
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sample), 'Template_Sekolah');
  XLSX.writeFile(wb, 'Template_Impor_Sekolah_SIPENA.xlsx');
}

export function downloadSpmbScoreRangeTemplate() {
  const wb = XLSX.utils.book_new();
  const sample = [
    {
      Nama_Sekolah: 'SMAN 1 Palimanan',
      Kab_Kota: 'Kabupaten Cirebon',
      Cabang_Dinas: 'Wilayah X',
      Jenjang: 'SMA',
      Jalur: 'Prestasi Nilai Rapor',
      Jurusan_Kelompok: 'Umum / Sains & Sosial',
      Tahun_Ajaran: '2026/2027',
      Nilai_Terendah: 85.4,
      Nilai_Tertinggi: 94.8,
      Satuan_Skor: 'RERATA_NILAI',
      Kuota: 144,
      Terverifikasi_Portal: 'YA',
      Sumber_Resmi: 'https://jabarprov.go.id/layanan/spmb2026',
      Catatan: 'Diambil dari hasil seleksi SPMB Jabar 2026',
    },
    {
      Nama_Sekolah: 'SMAN Jatinangor (Sumedang)',
      Kab_Kota: 'Kabupaten Sumedang',
      Cabang_Dinas: 'Wilayah VIII',
      Jenjang: 'SMA',
      Jalur: 'Prestasi Akademik Rapor',
      Jurusan_Kelompok: 'Umum / Semua Jurusan',
      Tahun_Ajaran: '2026/2027',
      Nilai_Terendah: 284.58,
      Nilai_Tertinggi: 285.15,
      Satuan_Skor: 'SKOR_AKHIR',
      Kuota: 108,
      Terverifikasi_Portal: 'YA',
      Sumber_Resmi: 'https://jabarprov.go.id/layanan/spmb2026',
      Catatan: 'Rujukan kelompok skor akhir SPMB Jabar 2026',
    },
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sample), 'Template_Nilai_SPMB_2026');
  XLSX.writeFile(wb, 'Template_Nilai_SPMB_Jabar_2026.xlsx');
}

export async function parseExcelFile(file: File): Promise<Record<string, any>[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const firstSheet = wb.SheetNames[0];
  if (!firstSheet) return [];
  return XLSX.utils.sheet_to_json(wb.Sheets[firstSheet], { defval: '' });
}

export async function buildStudentPortfolioPdf(params: {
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
  aiSummary?: string;
  referenceLabel?: string;
}): Promise<{ doc: jsPDF; base64: string; fileName: string }> {
  const { student, rapors, tka, riasec, location, social, recommendations, aiSummary, referenceLabel } = params;
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const raporSum = computeOverallRaporSummary(rapors);
  const tkaEval = computeTkaAverage(tka);
  const socEval = evaluateSocialEligibility(social);

  const garudaDataUrl = await loadImageAsDataUrl(garudaNagaraImg);

  // Full-color Kerajaan Sunda warm ivory page background
  pdf.setFillColor(255, 251, 235);
  pdf.rect(0, 0, 210, 297, 'F');

  // Faint Garuda Nagara Watermark centered behind content
  if (garudaDataUrl) {
    try {
      const GStateCtor = (pdf as unknown as { GState?: new (opts: { opacity: number }) => unknown }).GState;
      if (GStateCtor && typeof (pdf as unknown as { saveGraphicsState?: () => void }).saveGraphicsState === 'function') {
        (pdf as unknown as { saveGraphicsState: () => void }).saveGraphicsState();
        (pdf as unknown as { setGState: (gs: unknown) => void }).setGState(new GStateCtor({ opacity: 0.08 }));
        pdf.addImage(garudaDataUrl, 'JPEG', 45, 95, 120, 120);
        (pdf as unknown as { restoreGraphicsState: () => void }).restoreGraphicsState();
      }
    } catch {
      // Fallback safely if GState unsupported
    }
  }

  // Kerajaan Sunda Maroon & Gold Header Banner
  pdf.setFillColor(92, 17, 27); // Maroon Pajajaran
  pdf.rect(0, 0, 210, 34, 'F');
  pdf.setFillColor(245, 158, 11); // Gold ornamental strip
  pdf.rect(0, 34, 210, 2.2, 'F');
  pdf.setFillColor(6, 95, 70); // Emerald accent strip
  pdf.rect(0, 36.2, 210, 1.3, 'F');

  // Top-right corner Garuda Nagara Emblem
  if (garudaDataUrl) {
    pdf.setFillColor(253, 230, 138);
    pdf.roundedRect(178, 4, 24, 24, 3, 3, 'F');
    pdf.addImage(garudaDataUrl, 'JPEG', 179.5, 5.5, 21, 21);
  }

  pdf.setTextColor(254, 243, 199);
  pdf.setFontSize(8.5);
  pdf.text('SIPENA SMP · TATAR PASUNDAN KERAJAAN SUNDA · SILIH ASAH · SILIH ASIH · SILIH ASUH', 14, 10);
  pdf.setTextColor(255, 255, 255);
  pdf.setFontSize(14);
  pdf.text('PORTOFOLIO PERENCANAAN PENDIDIKAN & KARIER', 14, 19);
  pdf.setTextColor(253, 230, 138);
  pdf.setFontSize(9);
  pdf.text(
    `Tahun Ajaran ${student.academicYear} · ${referenceLabel || 'Acuan SPMB & Sekolah MAUNG'}`,
    14,
    27
  );

  // Section 1
  pdf.setTextColor(74, 14, 23);
  pdf.setFontSize(11);
  pdf.text('1. Identitas Siswa & Domisili', 14, 46);

  autoTable(pdf, {
    startY: 49,
    theme: 'grid',
    headStyles: { fillColor: [107, 21, 27], textColor: [255, 251, 235] },
    styles: { fontSize: 8.8, cellPadding: 2.2, lineColor: [217, 119, 6], lineWidth: 0.2 },
    bodyStyles: { fillColor: [255, 253, 247] },
    alternateRowStyles: { fillColor: [254, 243, 199] },
    body: [
      ['Nama Lengkap', student.name, 'NISN / Kelas', `${student.nisn} / ${student.classSection}`],
      ['Asal Sekolah', student.schoolOrigin, 'Provinsi & Kab/Kota', `${student.province || 'Jawa Barat'} · ${location?.regencyCity || student.regencyCity}`],
      ['Kecamatan & Rayon', `${location?.district || student.district} (${location?.detectedRayonCode || '-'})`, 'Cita-Cita Karier', student.careerGoal || '-'],
    ],
  });

  // Section 2
  let nextY = (pdf as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;
  pdf.setTextColor(6, 95, 70);
  pdf.setFontSize(11);
  pdf.text('2. Ringkasan Akademik, TKA, Minat RIASEC & Afirmasi', 14, nextY);

  autoTable(pdf, {
    startY: nextY + 3,
    theme: 'grid',
    styles: { fontSize: 8.8, cellPadding: 2.2, lineColor: [5, 150, 105], lineWidth: 0.2 },
    bodyStyles: { fillColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [236, 253, 245] },
    body: [
      ['Rerata Rapor (10 Mapel Resmi)', `${raporSum.overallAverage} (${raporSum.semesterCount} semester)`, 'Nilai TKA', tkaEval.hasTka ? `${tkaEval.averageTka} (B.Ind ${tka?.bahasaIndonesia}, Mat ${tka?.matematika})` : 'Belum Tersedia'],
      ['Kode Holland RIASEC', riasec?.topCode || 'Belum Tes', 'Peminatan & Rumpun', riasec ? `${riasec.ipaIpsBahasa} · ${riasec.fourClusters.join(', ')}` : '-'],
      ['Desil DTSEN & Afirmasi', socEval.labels.join('; '), 'Predikat Kepemimpinan', raporSum.bestLeadership],
    ],
  });

  // Section 3
  nextY = (pdf as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;
  pdf.setTextColor(30, 41, 82);
  pdf.setFontSize(11);
  pdf.text('3. Pemetaan Rekomendasi Sekolah Lanjutan (Target, Realistis, Alternatif)', 14, nextY);

  const allChoices = [
    ...recommendations.targetChoices.slice(0, 3),
    ...recommendations.realistisChoices.slice(0, 3),
    ...recommendations.alternatifChoices.slice(0, 3),
  ];

  autoTable(pdf, {
    startY: nextY + 3,
    theme: 'striped',
    head: [['Kategori', 'Nama Sekolah', 'Jalur Rekomendasi', 'Skor', 'Jarak']],
    headStyles: { fillColor: [30, 41, 82], textColor: [254, 243, 199] },
    styles: { fontSize: 8.3, cellPadding: 2, lineColor: [217, 119, 6], lineWidth: 0.15 },
    alternateRowStyles: { fillColor: [254, 249, 231] },
    body: allChoices.map((c) => [
      c.tier,
      `${c.schoolName}${c.isMaung ? ' [MAUNG]' : ''}`,
      c.recommendedPathway,
      c.eligibilityScore !== null ? String(c.eligibilityScore) : '-',
      c.distanceKm !== null ? `${c.distanceKm} km` : '-',
    ]),
  });

  if (aiSummary) {
    nextY = (pdf as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;
    if (nextY < 245) {
      pdf.setTextColor(92, 17, 27);
      pdf.setFontSize(10.5);
      pdf.text('4. Catatan Analisis Perencanaan Pendidikan', 14, nextY);
      pdf.setTextColor(45, 22, 12);
      pdf.setFontSize(8.8);
      const lines = pdf.splitTextToSize(aiSummary, 182);
      pdf.text(lines.slice(0, 5), 14, nextY + 5);
    }
  }

  // Bottom Official Disclaimer Box (Always visible on last page)
  const disclaimerY = 266;
  pdf.setFillColor(254, 243, 199);
  pdf.setDrawColor(180, 83, 9);
  pdf.setLineWidth(0.5);
  pdf.roundedRect(14, disclaimerY, 182, 22, 2.5, 2.5, 'FD');
  pdf.setTextColor(120, 53, 15);
  pdf.setFontSize(7.8);
  const disclaimerLines = pdf.splitTextToSize(PORTFOLIO_DISCLAIMER_TEXT, 174);
  pdf.text(disclaimerLines, 18, disclaimerY + 6.5);

  const fileName = `Portofolio_SIPENA_${student.name.replace(/\s+/g, '_')}_${student.classSection}.pdf`;
  const dataUri = pdf.output('datauristring');
  const base64 = dataUri.split(',')[1] || '';

  return { doc: pdf, base64, fileName };
}

export function buildSheetsPayload(params: {
  students: Student[];
  rapors: AcademicRapor[];
  tkas: AcademicTka[];
  riasecAttempts: RiasecAttempt[];
  locations: StudentLocation[];
  socials: SocialProfile[];
  schools: School[];
}): Record<string, (string | number | boolean)[][]> {
  const { students, rapors, tkas, riasecAttempts, locations, socials } = params;

  const Profil_Siswa: (string | number | boolean)[][] = [
    ['ID', 'NISN', 'Nama_Lengkap', 'Kelas', 'Tingkat', 'Gender', 'Tanggal_Lahir', 'Provinsi', 'Kecamatan', 'Kab_Kota', 'Asal_Sekolah', 'WA_Siswa', 'WA_Ortu', 'Cita_Cita'],
    ...students.map((s) => [
      s.id,
      s.nisn,
      s.name,
      s.classSection,
      s.grade,
      s.gender,
      s.birthDate,
      s.province || 'Jawa Barat',
      s.district,
      s.regencyCity,
      s.schoolOrigin,
      s.whatsappNumber || '',
      s.parentWhatsapp || '',
      s.careerGoal || '',
    ]),
  ];

  const Akademik_Rapor_TKA: (string | number | boolean)[][] = [
    ['NISN', 'Nama', 'Kelas', 'Semester_Tercatat', 'Rerata_Rapor_10_Mapel', 'Status_TKA', 'TKA_B_Indonesia', 'TKA_Matematika', 'Rerata_TKA', 'Kepemimpinan'],
    ...students.map((s) => {
      const rSum = computeOverallRaporSummary(rapors.filter((r) => r.studentId === s.id));
      const tka = tkas.find((t) => t.studentId === s.id);
      const tEval = computeTkaAverage(tka);
      return [
        s.nisn,
        s.name,
        s.classSection,
        rSum.semesterCount,
        rSum.overallAverage,
        tEval.hasTka ? 'Tersedia' : 'Belum Tersedia',
        tEval.hasTka ? tka?.bahasaIndonesia || 0 : '-',
        tEval.hasTka ? tka?.matematika || 0 : '-',
        tEval.averageTka ?? '-',
        rSum.bestLeadership,
      ];
    }),
  ];

  const RIASEC_Peminatan: (string | number | boolean)[][] = [
    ['NISN', 'Nama', 'Kelas', 'Kode_RIASEC', 'Model_IPA_IPS_Bahasa', 'Empat_Rumpun', 'Rumpun_SMK'],
    ...students.map((s) => {
      const att = riasecAttempts.find((a) => a.studentId === s.id);
      return [
        s.nisn,
        s.name,
        s.classSection,
        att?.topCode || 'Belum Tes',
        att?.ipaIpsBahasa || '-',
        att?.fourClusters?.join(', ') || '-',
        att?.smkClusters?.join(', ') || '-',
      ];
    }),
  ];

  const Rekomendasi_Desil: (string | number | boolean)[][] = [
    ['NISN', 'Nama', 'Kelas', 'Rayon', 'Desil_DTSEN', 'KIP_PIP', 'Kelayakan_Afirmasi'],
    ...students.map((s) => {
      const loc = locations.find((l) => l.studentId === s.id);
      const soc = socials.find((p) => p.studentId === s.id);
      const evalSoc = evaluateSocialEligibility(soc);
      return [
        s.nisn,
        s.name,
        s.classSection,
        loc?.detectedRayonCode || '-',
        soc?.desilDtsen ?? '-',
        soc?.kipPipStatus ? 'Ya' : 'Tidak',
        evalSoc.labels.join('; '),
      ];
    }),
  ];

  return { Profil_Siswa, Akademik_Rapor_TKA, RIASEC_Peminatan, Rekomendasi_Desil };
}
