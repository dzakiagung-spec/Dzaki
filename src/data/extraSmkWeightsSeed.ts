import { SmkWeightConfig } from '../types/sipena';

type SmkSeed = Omit<SmkWeightConfig, 'updatedAt'>;

function smk(
  id: string,
  indexNo: number,
  bidangKeahlian: string,
  programKeahlian: string,
  weights: SmkSeed['weights'],
  isRombelCapped = false
): SmkSeed {
  return {
    id,
    indexNo,
    bidangKeahlian,
    programKeahlian,
    weights,
    isRombelCapped,
    isOfficialFromDeck: false,
    visibility: 'SCHOOL_PUBLIC',
  };
}

// Melengkapi smk_01 s.d. smk_17 menjadi seluruh Spektrum Keahlian SMK di Indonesia (10 Bidang Keahlian Nasional)
export const EXTRA_SMK_WEIGHTS: SmkSeed[] = [
  // Teknologi Manufaktur & Rekayasa (lanjutan)
  smk('smk_18', 18, 'Teknologi Manufaktur dan Rekayasa', 'Teknik Elektronika', { bindo: 2, mat: 3, ipa: 3, ips: 1, bing: 2 }),
  smk('smk_19', 19, 'Teknologi Manufaktur dan Rekayasa', 'Teknik Pesawat Udara (Airframe & Powerplant)', { bindo: 2, mat: 3, ipa: 3, ips: 1, bing: 3 }),
  smk('smk_20', 20, 'Teknologi Manufaktur dan Rekayasa', 'Teknik Konstruksi Kapal', { bindo: 2, mat: 3, ipa: 3, ips: 1, bing: 2 }),
  smk('smk_21', 21, 'Teknologi Manufaktur dan Rekayasa', 'Kimia Analisis (4 Tahun)', { bindo: 2, mat: 3, ipa: 4, ips: 1, bing: 2 }),
  smk('smk_22', 22, 'Teknologi Manufaktur dan Rekayasa', 'Teknik Kimia Industri', { bindo: 2, mat: 3, ipa: 4, ips: 1, bing: 2 }),
  smk('smk_23', 23, 'Teknologi Manufaktur dan Rekayasa', 'Teknik Tekstil', { bindo: 2, mat: 3, ipa: 3, ips: 1, bing: 2 }),

  // Energi dan Pertambangan
  smk('smk_24', 24, 'Energi dan Pertambangan', 'Teknik Ketenagalistrikan (TITL / TPTL)', { bindo: 2, mat: 3, ipa: 3, ips: 1, bing: 2 }),
  smk('smk_25', 25, 'Energi dan Pertambangan', 'Teknik Energi Terbarukan (Surya, Hidro, Biomassa)', { bindo: 2, mat: 3, ipa: 3, ips: 1, bing: 2 }),
  smk('smk_26', 26, 'Energi dan Pertambangan', 'Teknik Geospasial / Geomatika', { bindo: 2, mat: 3, ipa: 3, ips: 2, bing: 2 }),
  smk('smk_27', 27, 'Energi dan Pertambangan', 'Teknik Geologi Pertambangan', { bindo: 2, mat: 3, ipa: 3, ips: 2, bing: 2 }),
  smk('smk_28', 28, 'Energi dan Pertambangan', 'Teknik Perminyakan', { bindo: 2, mat: 3, ipa: 4, ips: 1, bing: 2 }),

  // Teknologi Informasi (lanjutan)
  smk('smk_29', 29, 'Teknologi Informasi', 'Sistem Informasi, Jaringan dan Aplikasi (SIJA - 4 Tahun)', { bindo: 2, mat: 3, ipa: 2, ips: 1, bing: 3 }, true),
  smk('smk_30', 30, 'Teknologi Informasi', 'Teknik Transmisi Telekomunikasi', { bindo: 2, mat: 3, ipa: 3, ips: 1, bing: 2 }),

  // Kesehatan dan Pekerjaan Sosial
  smk('smk_31', 31, 'Kesehatan dan Pekerjaan Sosial', 'Asisten Keperawatan dan Caregiver', { bindo: 3, mat: 2, ipa: 4, ips: 2, bing: 2 }),
  smk('smk_32', 32, 'Kesehatan dan Pekerjaan Sosial', 'Farmasi Klinis dan Komunitas', { bindo: 2, mat: 3, ipa: 4, ips: 1, bing: 2 }),
  smk('smk_33', 33, 'Kesehatan dan Pekerjaan Sosial', 'Farmasi Industri', { bindo: 2, mat: 3, ipa: 4, ips: 1, bing: 2 }),
  smk('smk_34', 34, 'Kesehatan dan Pekerjaan Sosial', 'Teknologi Laboratorium Medik', { bindo: 2, mat: 3, ipa: 4, ips: 1, bing: 2 }),
  smk('smk_35', 35, 'Kesehatan dan Pekerjaan Sosial', 'Layanan Penunjang Kesehatan Gigi (Dental Asisten)', { bindo: 2, mat: 2, ipa: 4, ips: 2, bing: 2 }),
  smk('smk_36', 36, 'Kesehatan dan Pekerjaan Sosial', 'Pekerjaan Sosial', { bindo: 3, mat: 2, ipa: 2, ips: 3, bing: 2 }),

  // Agribisnis dan Agriteknologi
  smk('smk_37', 37, 'Agribisnis dan Agriteknologi', 'Agribisnis Tanaman Pangan dan Hortikultura (ATPH)', { bindo: 2, mat: 2, ipa: 4, ips: 2, bing: 2 }),
  smk('smk_38', 38, 'Agribisnis dan Agriteknologi', 'Agribisnis Tanaman Perkebunan', { bindo: 2, mat: 2, ipa: 4, ips: 2, bing: 2 }),
  smk('smk_39', 39, 'Agribisnis dan Agriteknologi', 'Agribisnis Ternak Ruminansia & Unggas', { bindo: 2, mat: 2, ipa: 4, ips: 2, bing: 2 }),
  smk('smk_40', 40, 'Agribisnis dan Agriteknologi', 'Agribisnis Perikanan Air Tawar & Payau', { bindo: 2, mat: 2, ipa: 4, ips: 2, bing: 2 }),
  smk('smk_41', 41, 'Agribisnis dan Agriteknologi', 'Usaha Pertanian Terpadu & Mekanisasi Pertanian', { bindo: 2, mat: 3, ipa: 3, ips: 2, bing: 2 }),
  smk('smk_42', 42, 'Agribisnis dan Agriteknologi', 'Agriteknologi Pengolahan Hasil Pertanian (APHP)', { bindo: 2, mat: 2, ipa: 4, ips: 2, bing: 2 }),
  smk('smk_43', 43, 'Agribisnis dan Agriteknologi', 'Kehutanan', { bindo: 2, mat: 2, ipa: 4, ips: 2, bing: 2 }),

  // Kemaritiman (lanjutan)
  smk('smk_44', 44, 'Kemaritiman', 'Nautika Kapal Niaga', { bindo: 2, mat: 3, ipa: 3, ips: 1, bing: 3 }),
  smk('smk_45', 45, 'Kemaritiman', 'Teknika Kapal Niaga', { bindo: 2, mat: 3, ipa: 3, ips: 1, bing: 3 }),
  smk('smk_46', 46, 'Kemaritiman', 'Pengolahan Hasil Perikanan', { bindo: 2, mat: 2, ipa: 4, ips: 2, bing: 2 }),

  // Bisnis dan Manajemen (lanjutan)
  smk('smk_47', 47, 'Bisnis dan Manajemen', 'Perbankan dan Keuangan Mikro / Syariah', { bindo: 2, mat: 3, ipa: 1, ips: 3, bing: 2 }),
  smk('smk_48', 48, 'Bisnis dan Manajemen', 'Bisnis Digital dan E-Commerce', { bindo: 3, mat: 2, ipa: 1, ips: 3, bing: 3 }),
  smk('smk_49', 49, 'Bisnis dan Manajemen', 'Bisnis Ritel', { bindo: 3, mat: 2, ipa: 1, ips: 3, bing: 2 }),

  // Pariwisata
  smk('smk_50', 50, 'Pariwisata', 'Usaha Layanan Wisata / Pariwisata', { bindo: 3, mat: 2, ipa: 1, ips: 3, bing: 3 }),
  smk('smk_51', 51, 'Pariwisata', 'Perhotelan', { bindo: 3, mat: 2, ipa: 1, ips: 3, bing: 4 }),
  smk('smk_52', 52, 'Pariwisata', 'Kuliner / Tata Boga', { bindo: 3, mat: 2, ipa: 3, ips: 2, bing: 3 }),
  smk('smk_53', 53, 'Pariwisata', 'Tata Kecantikan dan Spa', { bindo: 3, mat: 2, ipa: 3, ips: 2, bing: 2 }),

  // Seni dan Ekonomi Kreatif
  smk('smk_54', 54, 'Seni dan Ekonomi Kreatif', 'Seni Rupa', { bindo: 3, mat: 2, ipa: 1, ips: 3, bing: 2 }),
  smk('smk_55', 55, 'Seni dan Ekonomi Kreatif', 'Desain Komunikasi Visual (DKV / Multimedia)', { bindo: 3, mat: 2, ipa: 2, ips: 2, bing: 3 }),
  smk('smk_56', 56, 'Seni dan Ekonomi Kreatif', 'Desain dan Produksi Kriya (Kayu, Tekstil, Logam, Keramik)', { bindo: 3, mat: 2, ipa: 2, ips: 3, bing: 2 }),
  smk('smk_57', 57, 'Seni dan Ekonomi Kreatif', 'Seni Pertunjukan (Musik, Tari, Karawitan, Pedalangan)', { bindo: 3, mat: 1, ipa: 1, ips: 3, bing: 3 }),
  smk('smk_58', 58, 'Seni dan Ekonomi Kreatif', 'Broadcasting dan Perfilman', { bindo: 3, mat: 2, ipa: 2, ips: 2, bing: 3 }),
  smk('smk_59', 59, 'Seni dan Ekonomi Kreatif', 'Animasi', { bindo: 3, mat: 2, ipa: 2, ips: 2, bing: 3 }),
  smk('smk_60', 60, 'Seni dan Ekonomi Kreatif', 'Desain dan Produksi Busana (Tata Busana)', { bindo: 3, mat: 2, ipa: 2, ips: 3, bing: 2 }),
];
