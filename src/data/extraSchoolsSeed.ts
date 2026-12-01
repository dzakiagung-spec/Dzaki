import { School } from '../types/sipena';

type SeedSchool = Omit<School, 'createdAt' | 'updatedAt'>;

function s(
  id: string,
  name: string,
  level: School['level'],
  status: School['status'],
  province: string,
  cabangDinas: string,
  regencyCity: string,
  district: string,
  latitude: number,
  longitude: number,
  majors: string[],
  options?: { isMaung?: boolean; npsn?: string; rayonCodes?: string[]; isVerifiedOfficial?: boolean }
): SeedSchool {
  return {
    id,
    npsn: options?.npsn || '',
    name,
    level,
    status,
    isMaung: Boolean(options?.isMaung),
    province,
    cabangDinas,
    regencyCity,
    district,
    rayonCodes: options?.rayonCodes || [],
    latitude,
    longitude,
    majors,
    isVerifiedOfficial: options?.isVerifiedOfficial ?? true,
    visibility: 'SCHOOL_PUBLIC',
  };
}

const SMA_ALL = ['Sains & Kesehatan (IPA)', 'Teknologi & Rekayasa', 'Sosial (IPS)', 'Humaniora & Bahasa'];
const SMA_STD = ['Sains & Kesehatan (IPA)', 'Sosial (IPS)', 'Humaniora & Bahasa'];
const MA_STD = ['Sains & Kesehatan (IPA)', 'Sosial (IPS)', 'Keagamaan & Bahasa'];
const PESANTREN_STD = ['Keagamaan & Kitab Kuning', 'Tahfidz Al-Quran', 'Sains & Kesehatan (IPA)', 'Humaniora & Bahasa'];

export const EXTRA_INDONESIA_SCHOOLS: SeedSchool[] = [
  // ======================== JAWA BARAT (WILAYAH I - XIII & CIREBON SWASTA/MA/PESANTREN) ========================
  s('sma_santa_maria_1_cirebon', 'SMA Santa Maria 1 Cirebon', 'SMA', 'SWASTA', 'Jawa Barat', 'Wilayah X', 'Kota Cirebon', 'Kejaksan', -6.7124, 108.5561, SMA_STD),
  s('sma_bpk_penabur_cirebon', 'SMAK 1 BPK Penabur Cirebon', 'SMA', 'SWASTA', 'Jawa Barat', 'Wilayah X', 'Kota Cirebon', 'Kejaksan', -6.7109, 108.5542, SMA_ALL),
  s('sma_nu_kaplongan_indramayu', 'SMA NU Kaplongan', 'SMA', 'SWASTA', 'Jawa Barat', 'Wilayah IX', 'Kabupaten Indramayu', 'Karangampel', -6.4892, 108.4312, SMA_STD),
  s('smk_pgri_palimanan', 'SMK PGRI 1 Palimanan', 'SMK', 'SWASTA', 'Jawa Barat', 'Wilayah X', 'Kabupaten Cirebon', 'Palimanan', -6.7068, 108.4331, ['Teknik Otomotif', 'Teknik Komputer & Jaringan (TJKT)', 'Akuntansi & Keuangan Lembaga']),
  s('smkn_1_lemahabang_cirebon', 'SMKN 1 Lemahabang', 'SMK', 'NEGERI', 'Jawa Barat', 'Wilayah X', 'Kabupaten Cirebon', 'Lemahabang', -6.8274, 108.6225, ['Akuntansi & Keuangan Lembaga', 'Manajemen Perkantoran & Layanan Bisnis', 'Pemasaran', 'Teknik Jaringan Komputer & Telekomunikasi (TJKT)']),
  s('sman_1_kuningan', 'SMAN 1 Kuningan', 'SMA', 'NEGERI', 'Jawa Barat', 'Wilayah X', 'Kabupaten Kuningan', 'Kuningan', -6.9765, 108.4819, SMA_ALL),
  s('smkn_1_kuningan', 'SMKN 1 Kuningan', 'SMK', 'NEGERI', 'Jawa Barat', 'Wilayah X', 'Kabupaten Kuningan', 'Kuningan', -6.9821, 108.4785, ['Agribisnis Tanaman Pangan & Hortikultura', 'Teknik Otomotif', 'Rekayasa Perangkat Lunak (RPL)', 'Akuntansi & Keuangan Lembaga']),
  s('pp_husnul_khotimah_kuningan', 'Pondok Pesantren Husnul Khotimah Kuningan (MA)', 'PESANTREN', 'SWASTA', 'Jawa Barat', 'Wilayah X', 'Kabupaten Kuningan', 'Jalaksana', -6.9125, 108.4872, PESANTREN_STD),
  s('sman_1_majalengka', 'SMAN 1 Majalengka', 'SMA', 'NEGERI', 'Jawa Barat', 'Wilayah IX', 'Kabupaten Majalengka', 'Majalengka', -6.8367, 108.2279, SMA_ALL),
  s('smkn_1_indramayu', 'SMKN 1 Indramayu', 'SMK', 'NEGERI', 'Jawa Barat', 'Wilayah IX', 'Kabupaten Indramayu', 'Indramayu', -6.3274, 108.3204, ['Teknik Jaringan Komputer & Telekomunikasi (TJKT)', 'Akuntansi & Keuangan Lembaga', 'Perhotelan', 'Kuliner / Tata Boga']),

  // Wilayah I (Kabupaten Bogor)
  s('sman_1_cibinong', 'SMAN 1 Cibinong', 'SMA', 'NEGERI', 'Jawa Barat', 'Wilayah I', 'Kabupaten Bogor', 'Cibinong', -6.4754, 106.8428, SMA_ALL, { isMaung: true }),
  s('smkn_1_cibinong', 'SMKN 1 Cibinong', 'SMK', 'NEGERI', 'Jawa Barat', 'Wilayah I', 'Kabupaten Bogor', 'Cibinong', -6.4892, 106.8415, ['Pengembangan Perangkat Lunak & Gim (PPLG)', 'Teknik Komputer & Jaringan (TJKT)', 'Desain Komunikasi Visual', 'Teknik Otomotif']),
  s('sma_kornita_ipb_bogor', 'SMA Kornita IPB Dramaga', 'SMA', 'SWASTA', 'Jawa Barat', 'Wilayah I', 'Kabupaten Bogor', 'Dramaga', -6.5579, 106.7263, SMA_ALL),
  s('pp_darunnajah_2_cipining', 'Pondok Pesantren Darunnajah 2 Cipining Bogor', 'PESANTREN', 'SWASTA', 'Jawa Barat', 'Wilayah I', 'Kabupaten Bogor', 'Cigudeg', -6.4945, 106.5488, PESANTREN_STD),

  // Wilayah II (Kota Bogor & Kota Depok)
  s('sman_1_kota_bogor', 'SMAN 1 Kota Bogor', 'SMA', 'NEGERI', 'Jawa Barat', 'Wilayah II', 'Kota Bogor', 'Bogor Tengah', -6.5994, 106.7942, SMA_ALL, { isMaung: true }),
  s('sman_1_depok', 'SMAN 1 Depok', 'SMA', 'NEGERI', 'Jawa Barat', 'Wilayah II', 'Kota Depok', 'Pancoran Mas', -6.3948, 106.8195, SMA_ALL),
  s('smkn_1_depok', 'SMKN 1 Depok', 'SMK', 'NEGERI', 'Jawa Barat', 'Wilayah II', 'Kota Depok', 'Tapos', -6.4184, 106.8856, ['Pengembangan Perangkat Lunak & Gim (PPLG)', 'Teknik Otomotif', 'Akuntansi & Keuangan Lembaga', 'Perhotelan']),
  s('sma_regina_pacis_bogor', 'SMA Regina Pacis Bogor', 'SMA', 'SWASTA', 'Jawa Barat', 'Wilayah II', 'Kota Bogor', 'Bogor Tengah', -6.5973, 106.7931, SMA_STD),
  s('man_2_kota_bogor', 'MAN 2 Kota Bogor', 'MA', 'NEGERI', 'Jawa Barat', 'Wilayah II', 'Kota Bogor', 'Tanah Sareal', -6.5568, 106.7935, MA_STD),

  // Wilayah III (Kota Bekasi & Kabupaten Bekasi)
  s('sman_1_kota_bekasi', 'SMAN 1 Kota Bekasi', 'SMA', 'NEGERI', 'Jawa Barat', 'Wilayah III', 'Kota Bekasi', 'Bekasi Selatan', -6.2408, 106.9942, SMA_ALL, { isMaung: true }),
  s('smkn_1_kota_bekasi', 'SMKN 1 Kota Bekasi', 'SMK', 'NEGERI', 'Jawa Barat', 'Wilayah III', 'Kota Bekasi', 'Bekasi Barat', -6.2356, 106.9688, ['Teknik Pengelasan dan Fabrikasi Logam', 'Teknik Otomotif', 'Rekayasa Perangkat Lunak', 'Akuntansi & Keuangan Lembaga']),
  s('sman_1_tambun_selatan', 'SMAN 1 Tambun Selatan', 'SMA', 'NEGERI', 'Jawa Barat', 'Wilayah III', 'Kabupaten Bekasi', 'Tambun Selatan', -6.2582, 107.0642, SMA_ALL),
  s('sma_labschool_cibubur', 'SMA Labschool Cibubur', 'SMA', 'SWASTA', 'Jawa Barat', 'Wilayah III', 'Kota Bekasi', 'Jatisampurna', -6.3735, 106.9241, SMA_ALL),
  s('pp_att_aqwa_bekasi', 'Pondok Pesantren Attaqwa Pusat Bekasi (MA)', 'PESANTREN', 'SWASTA', 'Jawa Barat', 'Wilayah III', 'Kabupaten Bekasi', 'Babelan', -6.1783, 107.0398, PESANTREN_STD),

  // Wilayah IV (Karawang, Purwakarta, Subang)
  s('sman_1_karawang', 'SMAN 1 Karawang', 'SMA', 'NEGERI', 'Jawa Barat', 'Wilayah IV', 'Kabupaten Karawang', 'Karawang Barat', -6.3065, 107.2981, SMA_ALL, { isMaung: true }),
  s('smkn_1_karawang', 'SMKN 1 Karawang', 'SMK', 'NEGERI', 'Jawa Barat', 'Wilayah IV', 'Kabupaten Karawang', 'Telukjambe Timur', -6.3189, 107.2745, ['Teknik Mesin', 'Teknik Otomotif', 'Teknik Elektronika', 'Teknik Jaringan Komputer & Telekomunikasi (TJKT)']),
  s('sman_1_purwakarta', 'SMAN 1 Purwakarta', 'SMA', 'NEGERI', 'Jawa Barat', 'Wilayah IV', 'Kabupaten Purwakarta', 'Purwakarta', -6.5541, 107.4426, SMA_ALL),
  s('sman_1_subang', 'SMAN 1 Subang', 'SMA', 'NEGERI', 'Jawa Barat', 'Wilayah IV', 'Kabupaten Subang', 'Subang', -6.5653, 107.7618, SMA_ALL),
  s('pp_al_muhajirin_purwakarta', 'Pondok Pesantren Al-Muhajirin Purwakarta (MA/SMA/SMK)', 'PESANTREN', 'SWASTA', 'Jawa Barat', 'Wilayah IV', 'Kabupaten Purwakarta', 'Purwakarta', -6.5396, 107.4452, PESANTREN_STD),

  // Wilayah V (Kota Sukabumi & Kabupaten Sukabumi)
  s('sman_1_kota_sukabumi', 'SMAN 1 Kota Sukabumi', 'SMA', 'NEGERI', 'Jawa Barat', 'Wilayah V', 'Kota Sukabumi', 'Cikole', -6.9189, 106.9277, SMA_ALL),
  s('smkn_1_cibadak', 'SMKN 1 Cibadak Sukabumi', 'SMK', 'NEGERI', 'Jawa Barat', 'Wilayah V', 'Kabupaten Sukabumi', 'Cibadak', -6.8893, 106.7945, ['Agribisnis Pengolahan Hasil Pertanian', 'Agribisnis Ternak', 'Teknik Informatika / RPL']),
  s('man_1_kota_sukabumi', 'MAN 1 Kota Sukabumi', 'MA', 'NEGERI', 'Jawa Barat', 'Wilayah V', 'Kota Sukabumi', 'Citamiang', -6.9295, 106.9351, MA_STD),
  s('pp_assalam_sukabumi', 'Pondok Pesantren Modern Assalam Sukabumi', 'PESANTREN', 'SWASTA', 'Jawa Barat', 'Wilayah V', 'Kabupaten Sukabumi', 'Warungkiara', -6.9765, 106.7311, PESANTREN_STD),

  // Wilayah VI (Cianjur & Bandung Barat)
  s('sman_1_cianjur', 'SMAN 1 Cianjur', 'SMA', 'NEGERI', 'Jawa Barat', 'Wilayah VI', 'Kabupaten Cianjur', 'Cianjur', -6.8195, 107.1419, SMA_ALL),
  s('sman_1_lembang', 'SMAN 1 Lembang', 'SMA', 'NEGERI', 'Jawa Barat', 'Wilayah VI', 'Kabupaten Bandung Barat', 'Lembang', -6.8132, 107.6194, SMA_ALL),
  s('smkn_4_padalarang', 'SMKN 4 Padalarang', 'SMK', 'NEGERI', 'Jawa Barat', 'Wilayah VI', 'Kabupaten Bandung Barat', 'Padalarang', -6.8442, 107.4791, ['Agribisnis Tanaman Pangan & Hortikultura', 'Pengembangan Perangkat Lunak & Gim (PPLG)', 'Teknik Otomotif']),
  s('pp_al_ittihad_cianjur', 'Pondok Pesantren Al-Ittihad Cianjur (MA)', 'PESANTREN', 'SWASTA', 'Jawa Barat', 'Wilayah VI', 'Kabupaten Cianjur', 'Karangtengah', -6.8104, 107.1812, PESANTREN_STD),

  // Wilayah VII (Kota Bandung & Kota Cimahi)
  s('sman_3_bandung', 'SMAN 3 Bandung', 'SMA', 'NEGERI', 'Jawa Barat', 'Wilayah VII', 'Kota Bandung', 'Sumur Bandung', -6.9122, 107.6151, SMA_ALL, { isMaung: true }),
  s('sman_5_bandung', 'SMAN 5 Bandung', 'SMA', 'NEGERI', 'Jawa Barat', 'Wilayah VII', 'Kota Bandung', 'Sumur Bandung', -6.9125, 107.6163, SMA_ALL),
  s('smkn_1_cimahi', 'SMKN 1 Cimahi (STM Pembangunan Bandung)', 'SMK', 'NEGERI', 'Jawa Barat', 'Wilayah VII', 'Kota Cimahi', 'Cimahi Selatan', -6.9019, 107.5396, ['Pengembangan Perangkat Lunak & Gim (PPLG)', 'Teknik Elektronika Industri', 'Teknik Otomasi Industri', 'Broadcasting & Perfilman'], { isMaung: true }),
  s('smkn_4_bandung', 'SMKN 4 Bandung', 'SMK', 'NEGERI', 'Jawa Barat', 'Wilayah VII', 'Kota Bandung', 'Lengkong', -6.9415, 107.6289, ['Pengembangan Perangkat Lunak & Gim (PPLG)', 'Teknik Komputer & Jaringan (TJKT)', 'Teknik Ketenagalistrikan', 'Teknik Audio Video']),
  s('man_2_kota_bandung', 'MAN 2 Kota Bandung', 'MA', 'NEGERI', 'Jawa Barat', 'Wilayah VII', 'Kota Bandung', 'Cibiru', -6.9321, 107.7215, MA_STD),
  s('sma_santa_angela_bandung', 'SMA Santa Angela Bandung', 'SMA', 'SWASTA', 'Jawa Barat', 'Wilayah VII', 'Kota Bandung', 'Sumur Bandung', -6.9144, 107.6095, SMA_ALL),
  s('pp_daarul_tauhiid_bandung', 'Pondok Pesantren Daarut Tauhiid Bandung (SMA/SMK)', 'PESANTREN', 'SWASTA', 'Jawa Barat', 'Wilayah VII', 'Kota Bandung', 'Sukasari', -6.8633, 107.5896, PESANTREN_STD),

  // Wilayah VIII (Kabupaten Bandung & Kabupaten Sumedang)
  s('sman_jatinangor_sumedang', 'SMAN Jatinangor (Sumedang)', 'SMA', 'NEGERI', 'Jawa Barat', 'Wilayah VIII', 'Kabupaten Sumedang', 'Jatinangor', -6.9355, 107.7704, SMA_ALL, { isMaung: true }),
  s('sman_1_margahayu', 'SMAN 1 Margahayu Bandung', 'SMA', 'NEGERI', 'Jawa Barat', 'Wilayah VIII', 'Kabupaten Bandung', 'Margahayu', -6.9682, 107.5712, SMA_ALL),
  s('smkn_1_katapang', 'SMKN 1 Katapang Kab. Bandung', 'SMK', 'NEGERI', 'Jawa Barat', 'Wilayah VIII', 'Kabupaten Bandung', 'Katapang', -7.0018, 107.5519, ['Pengembangan Perangkat Lunak & Gim (PPLG)', 'Teknik Otomotif', 'Teknik Elektronika', 'Teknik Pemesinan']),
  s('pp_al_masoem_jatinangor', 'Pondok Pesantren & SMA Al-Ma\'soem Jatinangor', 'PESANTREN', 'SWASTA', 'Jawa Barat', 'Wilayah VIII', 'Kabupaten Sumedang', 'Jatinangor', -6.9428, 107.7524, PESANTREN_STD),

  // Wilayah XI (Garut)
  s('sman_1_garut', 'SMAN 1 Garut', 'SMA', 'NEGERI', 'Jawa Barat', 'Wilayah XI', 'Kabupaten Garut', 'Tarogong Kidul', -7.2067, 107.8935, SMA_ALL, { isMaung: true }),
  s('smkn_1_garut', 'SMKN 1 Garut', 'SMK', 'NEGERI', 'Jawa Barat', 'Wilayah XI', 'Kabupaten Garut', 'Tarogong Kidul', -7.2008, 107.8981, ['Akuntansi & Keuangan Lembaga', 'Manajemen Perkantoran & Layanan Bisnis', 'Teknik Jaringan Komputer & Telekomunikasi (TJKT)', 'Farmasi Klinis & Komunitas']),
  s('pp_darul_arqam_garut', 'Pondok Pesantren Darul Arqam Muhammadiyah Garut', 'PESANTREN', 'SWASTA', 'Jawa Barat', 'Wilayah XI', 'Kabupaten Garut', 'Cilawu', -7.2462, 107.9041, PESANTREN_STD),

  // Wilayah XII (Kota Tasikmalaya & Kabupaten Tasikmalaya)
  s('sman_1_tasikmalaya', 'SMAN 1 Tasikmalaya', 'SMA', 'NEGERI', 'Jawa Barat', 'Wilayah XII', 'Kota Tasikmalaya', 'Tawang', -7.3292, 108.2211, SMA_ALL),
  s('smkn_2_tasikmalaya', 'SMKN 2 Tasikmalaya', 'SMK', 'NEGERI', 'Jawa Barat', 'Wilayah XII', 'Kota Tasikmalaya', 'Tawang', -7.3389, 108.2156, ['Teknik Konstruksi dan Properti', 'Teknik Mesin', 'Teknik Otomotif', 'Teknik Jaringan Komputer & Telekomunikasi (TJKT)']),
  s('man_1_kota_tasikmalaya', 'MAN 1 Kota Tasikmalaya', 'MA', 'NEGERI', 'Jawa Barat', 'Wilayah XII', 'Kota Tasikmalaya', 'Cibeureum', -7.3502, 108.2485, MA_STD),
  s('pp_cipa_singaparna', 'Pondok Pesantren Cipasung Tasikmalaya (MA/SMA)', 'PESANTREN', 'SWASTA', 'Jawa Barat', 'Wilayah XII', 'Kabupaten Tasikmalaya', 'Singaparna', -7.3491, 108.1112, PESANTREN_STD),

  // Wilayah XIII (Kota Banjar, Kab. Ciamis, Kab. Pangandaran)
  s('sman_1_ciamis', 'SMAN 1 Ciamis', 'SMA', 'NEGERI', 'Jawa Barat', 'Wilayah XIII', 'Kabupaten Ciamis', 'Ciamis', -7.3264, 108.3489, SMA_ALL),
  s('sman_1_pangandaran', 'SMAN 1 Pangandaran', 'SMA', 'NEGERI', 'Jawa Barat', 'Wilayah XIII', 'Kabupaten Pangandaran', 'Pangandaran', -7.6845, 108.6491, SMA_STD),
  s('smkn_1_banjar', 'SMKN 1 Banjar', 'SMK', 'NEGERI', 'Jawa Barat', 'Wilayah XIII', 'Kota Banjar', 'Banjar', -7.3728, 108.5326, ['Akuntansi & Keuangan Lembaga', 'Pemasaran', 'Teknik Otomotif', 'Teknik Jaringan Komputer & Telekomunikasi (TJKT)']),
  s('pp_darussalam_ciamis', 'Pondok Pesantren Darussalam Ciamis (MA)', 'PESANTREN', 'SWASTA', 'Jawa Barat', 'Wilayah XIII', 'Kabupaten Ciamis', 'Cijeungjing', -7.3289, 108.4018, PESANTREN_STD),

  // ======================== SELURUH INDONESIA (37 PROVINSI DI LUAR JAWA BARAT) ========================
  // DKI Jakarta
  s('sman_8_jakarta', 'SMAN 8 Jakarta', 'SMA', 'NEGERI', 'DKI Jakarta', 'Jakarta Selatan', 'Kota Jakarta Selatan', 'Tebet', -6.2241, 106.8588, SMA_ALL),
  s('smkn_26_jakarta', 'SMKN 26 Jakarta (STM Pembangunan)', 'SMK', 'NEGERI', 'DKI Jakarta', 'Jakarta Timur', 'Kota Jakarta Timur', 'Pulo Gadung', -6.1924, 106.8859, ['Teknik Konstruksi dan Properti', 'Teknik Otomotif', 'Teknik Ketenagalistrikan', 'Sistem Informasi Jaringan & Aplikasi']),
  s('man_4_jakarta', 'MAN 4 Jakarta', 'MA', 'NEGERI', 'DKI Jakarta', 'Jakarta Selatan', 'Kota Jakarta Selatan', 'Kebayoran Lama', -6.2869, 106.7745, MA_STD),
  s('sma_santa_ursula_jakarta', 'SMA Santa Ursula Jakarta', 'SMA', 'SWASTA', 'DKI Jakarta', 'Jakarta Pusat', 'Kota Jakarta Pusat', 'Sawah Besar', -6.1687, 106.8351, SMA_ALL),

  // Banten
  s('sman_1_serang', 'SMAN 1 Kota Serang', 'SMA', 'NEGERI', 'Banten', 'Kota Serang', 'Kota Serang', 'Serang', -6.1185, 106.1538, SMA_ALL),
  s('man_insan_cendekia_serpong', 'MAN Insan Cendekia Serpong', 'MA', 'NEGERI', 'Banten', 'Tangerang Selatan', 'Kota Tangerang Selatan', 'Serpong', -6.3145, 106.6801, SMA_ALL),
  s('smkn_1_tangerang', 'SMKN 1 Kota Tangerang', 'SMK', 'NEGERI', 'Banten', 'Kota Tangerang', 'Kota Tangerang', 'Tangerang', -6.1731, 106.6312, ['Akuntansi & Keuangan Lembaga', 'Teknik Jaringan Komputer & Telekomunikasi (TJKT)', 'Desain Komunikasi Visual']),
  s('pp_daar_el_qolam_tangerang', 'Pondok Pesantren Daar El-Qolam Tangerang', 'PESANTREN', 'SWASTA', 'Banten', 'Kab. Tangerang', 'Kabupaten Tangerang', 'Jayanti', -6.2054, 106.3821, PESANTREN_STD),

  // Jawa Tengah
  s('sman_3_semarang', 'SMAN 3 Semarang', 'SMA', 'NEGERI', 'Jawa Tengah', 'Wilayah I Jateng', 'Kota Semarang', 'Semarang Tengah', -6.9822, 110.4139, SMA_ALL),
  s('smkn_7_semarang', 'SMKN 7 Semarang (STM Pembangunan)', 'SMK', 'NEGERI', 'Jawa Tengah', 'Wilayah I Jateng', 'Kota Semarang', 'Semarang Selatan', -6.9912, 110.4222, ['Teknik Konstruksi dan Properti', 'Teknik Mesin', 'Sistem Informasi Jaringan & Aplikasi', 'Teknik Elektronika']),
  s('sma_taruna_nusantara_magelang', 'SMA Taruna Nusantara Magelang', 'SMA', 'SWASTA', 'Jawa Tengah', 'Wilayah VIII Jateng', 'Kabupaten Magelang', 'Mertoyudan', -7.5236, 110.2225, SMA_ALL),
  s('man_2_kudus', 'MAN 2 Kudus', 'MA', 'NEGERI', 'Jawa Tengah', 'Wilayah III Jateng', 'Kabupaten Kudus', 'Bae', -6.7875, 110.8589, MA_STD),
  s('pp_al_muayyad_solo', 'Pondok Pesantren Al-Muayyad Surakarta (MA/SMA)', 'PESANTREN', 'SWASTA', 'Jawa Tengah', 'Wilayah VII Jateng', 'Kota Surakarta', 'Laweyan', -7.5675, 110.8051, PESANTREN_STD),

  // DI Yogyakarta
  s('sman_3_yogyakarta', 'SMAN 3 Yogyakarta (Padmanaba)', 'SMA', 'NEGERI', 'DI Yogyakarta', 'Kota Yogyakarta', 'Kota Yogyakarta', 'Gondokusuman', -7.7866, 110.3765, SMA_ALL),
  s('smkn_2_depok_sleman', 'SMKN 2 Depok Sleman (STM Pembangunan)', 'SMK', 'NEGERI', 'DI Yogyakarta', 'Kab. Sleman', 'Kabupaten Sleman', 'Depok', -7.7712, 110.3917, ['Teknik Geologi Pertambangan', 'Sistem Informasi Jaringan & Aplikasi', 'Teknik Mesin', 'Kimia Industri']),
  s('man_1_yogyakarta', 'MAN 1 Yogyakarta', 'MA', 'NEGERI', 'DI Yogyakarta', 'Kota Yogyakarta', 'Kota Yogyakarta', 'Gondokusuman', -7.7805, 110.3772, MA_STD),
  s('pp_krapyak_al_munawwir', 'Pondok Pesantren Al-Munawwir Krapyak (MA)', 'PESANTREN', 'SWASTA', 'DI Yogyakarta', 'Kab. Bantul', 'Kabupaten Bantul', 'Sewon', -7.8261, 110.3608, PESANTREN_STD),

  // Jawa Timur
  s('sman_5_surabaya', 'SMAN 5 Surabaya', 'SMA', 'NEGERI', 'Jawa Timur', 'Surabaya', 'Kota Surabaya', 'Genteng', -7.2591, 112.7495, SMA_ALL),
  s('smkn_1_surabaya', 'SMKN 1 Surabaya', 'SMK', 'NEGERI', 'Jawa Timur', 'Surabaya', 'Kota Surabaya', 'Wonokromo', -7.3055, 112.7351, ['Rekayasa Perangkat Lunak', 'Desain Komunikasi Visual', 'Akuntansi & Keuangan Lembaga', 'Perhotelan']),
  s('man_2_kota_malang', 'MAN 2 Kota Malang', 'MA', 'NEGERI', 'Jawa Timur', 'Malang', 'Kota Malang', 'Klojen', -7.9631, 112.6251, MA_STD),
  s('pp_darussalam_gontor', 'Pondok Modern Darussalam Gontor Ponorogo', 'PESANTREN', 'SWASTA', 'Jawa Timur', 'Ponorogo', 'Kabupaten Ponorogo', 'Mlarak', -7.9436, 111.4981, PESANTREN_STD),
  s('pp_tebuireng_jombang', 'Pondok Pesantren Tebuireng Jombang (MA/SMA)', 'PESANTREN', 'SWASTA', 'Jawa Timur', 'Jombang', 'Kabupaten Jombang', 'Diwek', -7.6041, 112.2389, PESANTREN_STD),

  // Aceh
  s('sman_10_fajar_harapan_aceh', 'SMAN 10 Fajar Harapan Banda Aceh', 'SMA', 'NEGERI', 'Aceh', 'Banda Aceh', 'Kota Banda Aceh', 'Banda Raya', 5.5342, 95.3189, SMA_ALL),
  s('smkn_1_banda_aceh', 'SMKN 1 Banda Aceh', 'SMK', 'NEGERI', 'Aceh', 'Banda Aceh', 'Kota Banda Aceh', 'Kuta Alam', 5.5579, 95.3372, ['Akuntansi & Keuangan Lembaga', 'Pemasaran', 'Teknik Jaringan Komputer & Telekomunikasi (TJKT)']),
  s('pp_gontor_10_aceh', 'Pondok Pesantren Modern Tgk. Chiek Oemar Diyan Aceh', 'PESANTREN', 'SWASTA', 'Aceh', 'Aceh Besar', 'Kabupaten Aceh Besar', 'Indrapuri', 5.4241, 95.4422, PESANTREN_STD),

  // Sumatera Utara
  s('sman_1_medan', 'SMAN 1 Medan', 'SMA', 'NEGERI', 'Sumatera Utara', 'Medan', 'Kota Medan', 'Medan Petisah', 3.5861, 98.6725, SMA_ALL),
  s('smkn_9_medan', 'SMKN 9 Medan', 'SMK', 'NEGERI', 'Sumatera Utara', 'Medan', 'Kota Medan', 'Medan Helvetia', 3.5978, 98.6279, ['Pengembangan Perangkat Lunak & Gim (PPLG)', 'Desain Komunikasi Visual', 'Pekerjaan Sosial']),
  s('sma_sutomo_1_medan', 'SMA Sutomo 1 Medan', 'SMA', 'SWASTA', 'Sumatera Utara', 'Medan', 'Kota Medan', 'Medan Kota', 3.5831, 98.6889, SMA_ALL),
  s('pp_musthafawiyah_madina', 'Pondok Pesantren Musthafawiyah Purba Baru (MA)', 'PESANTREN', 'SWASTA', 'Sumatera Utara', 'Mandailing Natal', 'Kabupaten Mandailing Natal', 'Lembah Sorik Marapi', 0.7795, 99.5462, PESANTREN_STD),

  // Sumatera Barat
  s('sman_1_padang', 'SMAN 1 Padang', 'SMA', 'NEGERI', 'Sumatera Barat', 'Padang', 'Kota Padang', 'Padang Utara', -0.9228, 100.3549, SMA_ALL),
  s('smkn_2_padang', 'SMKN 2 Padang', 'SMK', 'NEGERI', 'Sumatera Barat', 'Padang', 'Kota Padang', 'Padang Timur', -0.9465, 100.3712, ['Akuntansi & Keuangan Lembaga', 'Pengembangan Perangkat Lunak & Gim (PPLG)', 'Usaha Layanan Pariwisata']),
  s('pp_sumatera_thawalib_parabek', 'Pondok Pesantren Sumatera Thawalib Parabek Bukittinggi', 'PESANTREN', 'SWASTA', 'Sumatera Barat', 'Agam', 'Kabupaten Agam', 'Banuhampu', -0.3412, 100.3821, PESANTREN_STD),

  // Riau & Kepulauan Riau
  s('sman_8_pekanbaru', 'SMAN 8 Pekanbaru', 'SMA', 'NEGERI', 'Riau', 'Pekanbaru', 'Kota Pekanbaru', 'Sail', 0.5175, 101.4642, SMA_ALL),
  s('smkn_2_pekanbaru', 'SMKN 2 Pekanbaru', 'SMK', 'NEGERI', 'Riau', 'Pekanbaru', 'Kota Pekanbaru', 'Lima Puluh', 0.5254, 101.4541, ['Teknik Mesin', 'Teknik Otomotif', 'Teknik Jaringan Komputer & Telekomunikasi (TJKT)']),
  s('sma_darul_hikmah_pekanbaru', 'Pondok Pesantren Dar El Hikmah Pekanbaru (MA/SMA)', 'PESANTREN', 'SWASTA', 'Riau', 'Pekanbaru', 'Kota Pekanbaru', 'Tampan', 0.4712, 101.3911, PESANTREN_STD),
  s('sman_3_batam', 'SMAN 3 Batam', 'SMA', 'NEGERI', 'Kepulauan Riau', 'Batam', 'Kota Batam', 'Nongsa', 1.1328, 104.0934, SMA_ALL),
  s('smkn_1_batam', 'SMKN 1 Batam', 'SMK', 'NEGERI', 'Kepulauan Riau', 'Batam', 'Kota Batam', 'Batu Aji', 1.0459, 103.9721, ['Teknik Mekatronika / Elektronika', 'Teknik Mesin', 'Teknik Jaringan Komputer & Telekomunikasi (TJKT)']),

  // Jambi, Sumsel, Bengkulu, Lampung, Babel
  s('sman_1_kota_jambi', 'SMAN 1 Kota Jambi', 'SMA', 'NEGERI', 'Jambi', 'Kota Jambi', 'Kota Jambi', 'Telanaipura', -1.6024, 103.5889, SMA_ALL),
  s('smkn_1_kota_jambi', 'SMKN 1 Kota Jambi', 'SMK', 'NEGERI', 'Jambi', 'Kota Jambi', 'Kota Jambi', 'Pasar Jambi', -1.5941, 103.6114, ['Akuntansi & Keuangan Lembaga', 'Perhotelan', 'Teknik Komputer & Jaringan']),
  s('sman_sumatera_selatan', 'SMAN Sumatera Selatan (Sampoerna)', 'SMA', 'NEGERI', 'Sumatera Selatan', 'Palembang', 'Kota Palembang', 'Jakabaring', -3.0165, 104.7824, SMA_ALL),
  s('smkn_2_palembang', 'SMKN 2 Palembang', 'SMK', 'NEGERI', 'Sumatera Selatan', 'Palembang', 'Kota Palembang', 'Kemuning', -2.9612, 104.7491, ['Teknik Otomotif', 'Teknik Konstruksi dan Properti', 'Teknik Jaringan Komputer & Telekomunikasi (TJKT)']),
  s('pp_al_ittifaqiah_ogan_ilir', 'Pondok Pesantren Al-Ittifaqiah Indralaya (MA)', 'PESANTREN', 'SWASTA', 'Sumatera Selatan', 'Ogan Ilir', 'Kabupaten Ogan Ilir', 'Indralaya', -3.2254, 104.6512, PESANTREN_STD),
  s('sman_5_bengkulu', 'SMAN 5 Kota Bengkulu', 'SMA', 'NEGERI', 'Bengkulu', 'Kota Bengkulu', 'Kota Bengkulu', 'Gading Cempaka', -3.8118, 102.2882, SMA_ALL),
  s('smkn_1_bengkulu', 'SMKN 1 Kota Bengkulu', 'SMK', 'NEGERI', 'Bengkulu', 'Kota Bengkulu', 'Kota Bengkulu', 'Ratu Samban', -3.7985, 102.2641, ['Akuntansi & Keuangan Lembaga', 'Pemasaran', 'Teknik Komputer & Jaringan']),
  s('sman_2_bandar_lampung', 'SMAN 2 Bandar Lampung', 'SMA', 'NEGERI', 'Lampung', 'Bandar Lampung', 'Kota Bandar Lampung', 'Tanjungkarang Pusat', -5.4148, 105.2528, SMA_ALL),
  s('smkn_4_bandar_lampung', 'SMKN 4 Bandar Lampung', 'SMK', 'NEGERI', 'Lampung', 'Bandar Lampung', 'Kota Bandar Lampung', 'Enggal', -5.4241, 105.2634, ['Akuntansi & Keuangan Lembaga', 'Perhotelan', 'Teknik Jaringan Komputer & Telekomunikasi (TJKT)']),
  s('sman_1_pangkalpinang', 'SMAN 1 Pangkalpinang', 'SMA', 'NEGERI', 'Kepulauan Bangka Belitung', 'Pangkalpinang', 'Kota Pangkalpinang', 'Taman Sari', -2.1264, 106.1128, SMA_ALL),
  s('smkn_2_pangkalpinang', 'SMKN 2 Pangkalpinang', 'SMK', 'NEGERI', 'Kepulauan Bangka Belitung', 'Pangkalpinang', 'Kota Pangkalpinang', 'Rangkui', -2.1389, 106.1072, ['Teknik Mesin', 'Teknik Otomotif', 'Teknik Geologi Pertambangan']),

  // Bali, NTB, NTT
  s('sman_4_denpasar', 'SMAN 4 Denpasar', 'SMA', 'NEGERI', 'Bali', 'Denpasar', 'Kota Denpasar', 'Denpasar Barat', -8.6654, 115.2061, SMA_ALL),
  s('smkn_1_denpasar', 'SMKN 1 Denpasar', 'SMK', 'NEGERI', 'Bali', 'Denpasar', 'Kota Denpasar', 'Denpasar Utara', -8.6367, 115.2054, ['Teknik Konstruksi dan Properti', 'Teknik Otomotif', 'Pengembangan Perangkat Lunak & Gim (PPLG)', 'Desain Komunikasi Visual']),
  s('sma_kristen_harapan_denpasar', 'SMA Kristen Harapan Denpasar', 'SMA', 'SWASTA', 'Bali', 'Denpasar', 'Kota Denpasar', 'Denpasar Selatan', -8.6789, 115.2241, SMA_STD),
  s('sman_1_mataram', 'SMAN 1 Mataram', 'SMA', 'NEGERI', 'Nusa Tenggara Barat', 'Mataram', 'Kota Mataram', 'Selaparang', -8.5794, 116.1045, SMA_ALL),
  s('man_2_mataram', 'MAN 2 Mataram', 'MA', 'NEGERI', 'Nusa Tenggara Barat', 'Mataram', 'Kota Mataram', 'Selaparang', -8.5831, 116.1102, MA_STD),
  s('pp_darunnahdlatain_nw_lombok', 'Pondok Pesantren Darunnahdlatain NW Pancor Lombok', 'PESANTREN', 'SWASTA', 'Nusa Tenggara Barat', 'Lombok Timur', 'Kabupaten Lombok Timur', 'Selong', -8.6542, 116.5298, PESANTREN_STD),
  s('sman_1_kupang', 'SMAN 1 Kupang', 'SMA', 'NEGERI', 'Nusa Tenggara Timur', 'Kota Kupang', 'Kota Kupang', 'Oebobo', -10.1654, 123.6061, SMA_ALL),
  s('smkn_1_kupang', 'SMKN 1 Kupang', 'SMK', 'NEGERI', 'Nusa Tenggara Timur', 'Kota Kupang', 'Kota Kupang', 'Kelapa Lima', -10.1562, 123.6119, ['Akuntansi & Keuangan Lembaga', 'Perhotelan', 'Teknik Jaringan Komputer & Telekomunikasi (TJKT)']),

  // Kalimantan (Barat, Tengah, Selatan, Timur, Utara)
  s('sman_1_pontianak', 'SMAN 1 Pontianak', 'SMA', 'NEGERI', 'Kalimantan Barat', 'Pontianak', 'Kota Pontianak', 'Pontianak Kota', -0.0324, 109.3358, SMA_ALL),
  s('smkn_1_pontianak', 'SMKN 1 Pontianak', 'SMK', 'NEGERI', 'Kalimantan Barat', 'Pontianak', 'Kota Pontianak', 'Pontianak Tenggara', -0.0512, 109.3491, ['Akuntansi & Keuangan Lembaga', 'Pemasaran', 'Teknik Komputer & Jaringan']),
  s('sman_1_palangkaraya', 'SMAN 1 Palangka Raya', 'SMA', 'NEGERI', 'Kalimantan Tengah', 'Palangka Raya', 'Kota Palangka Raya', 'Jekan Raya', -2.2089, 113.9165, SMA_ALL),
  s('sman_1_banjarmasin', 'SMAN 1 Banjarmasin', 'SMA', 'NEGERI', 'Kalimantan Selatan', 'Banjarmasin', 'Kota Banjarmasin', 'Banjarmasin Tengah', -3.3189, 114.5912, SMA_ALL),
  s('pp_darussalam_martapura', 'Pondok Pesantren Darussalam Martapura (MA)', 'PESANTREN', 'SWASTA', 'Kalimantan Selatan', 'Banjar', 'Kabupaten Banjar', 'Martapura', -3.4109, 114.8471, PESANTREN_STD),
  s('sman_1_balikpapan', 'SMAN 1 Balikpapan', 'SMA', 'NEGERI', 'Kalimantan Timur', 'Balikpapan', 'Kota Balikpapan', 'Balikpapan Kota', -1.2754, 116.8312, SMA_ALL),
  s('smkn_1_balikpapan', 'SMKN 1 Balikpapan', 'SMK', 'NEGERI', 'Kalimantan Timur', 'Balikpapan', 'Kota Balikpapan', 'Balikpapan Utara', -1.2395, 116.8421, ['Teknik Mesin', 'Teknik Otomotif', 'Teknik Elektronika', 'Teknik Geomatika']),
  s('sman_1_tarakan', 'SMAN 1 Tarakan', 'SMA', 'NEGERI', 'Kalimantan Utara', 'Tarakan', 'Kota Tarakan', 'Tarakan Tengah', 3.3125, 117.5914, SMA_ALL),

  // Sulawesi (Utara, Tengah, Selatan, Tenggara, Gorontalo, Barat)
  s('sman_1_manado', 'SMAN 1 Manado', 'SMA', 'NEGERI', 'Sulawesi Utara', 'Manado', 'Kota Manado', 'Sario', 1.4698, 124.8351, SMA_ALL),
  s('smkn_1_manado', 'SMKN 1 Manado', 'SMK', 'NEGERI', 'Sulawesi Utara', 'Manado', 'Kota Manado', 'Wenang', 1.4821, 124.8465, ['Akuntansi & Keuangan Lembaga', 'Perhotelan', 'Teknik Komputer & Jaringan']),
  s('sman_1_palu', 'SMAN 1 Palu', 'SMA', 'NEGERI', 'Sulawesi Tengah', 'Palu', 'Kota Palu', 'Palu Timur', -0.8965, 119.8824, SMA_ALL),
  s('sman_1_makassar', 'SMAN 1 Makassar', 'SMA', 'NEGERI', 'Sulawesi Selatan', 'Makassar', 'Kota Makassar', 'Bontoala', -5.1342, 119.4189, SMA_ALL),
  s('smkn_1_makassar', 'SMKN 1 Makassar', 'SMK', 'NEGERI', 'Sulawesi Selatan', 'Makassar', 'Kota Makassar', 'Makassar', -5.1489, 119.4235, ['Akuntansi & Keuangan Lembaga', 'Manajemen Perkantoran & Layanan Bisnis', 'Teknik Jaringan Komputer & Telekomunikasi (TJKT)']),
  s('pp_darud_dakwah_mangkoso', 'Pondok Pesantren DDI Mangkoso Barru (MA)', 'PESANTREN', 'SWASTA', 'Sulawesi Selatan', 'Barru', 'Kabupaten Barru', 'Soppeng Riaja', -4.2315, 119.6248, PESANTREN_STD),
  s('sman_1_kendari', 'SMAN 1 Kendari', 'SMA', 'NEGERI', 'Sulawesi Tenggara', 'Kendari', 'Kota Kendari', 'Kendari Barat', -3.9721, 122.5482, SMA_ALL),
  s('man_insan_cendekia_gorontalo', 'MAN Insan Cendekia Gorontalo', 'MA', 'NEGERI', 'Gorontalo', 'Bone Bolango', 'Kabupaten Bone Bolango', 'Tilongkabila', 0.5642, 123.1124, SMA_ALL),
  s('sman_1_mamuju', 'SMAN 1 Mamuju', 'SMA', 'NEGERI', 'Sulawesi Barat', 'Mamuju', 'Kabupaten Mamuju', 'Mamuju', -2.6775, 118.8882, SMA_ALL),

  // Maluku & Maluku Utara
  s('sman_1_ambon', 'SMAN 1 Ambon', 'SMA', 'NEGERI', 'Maluku', 'Ambon', 'Kota Ambon', 'Sirimau', -3.6942, 128.1815, SMA_ALL),
  s('smkn_1_ambon', 'SMKN 1 Ambon', 'SMK', 'NEGERI', 'Maluku', 'Ambon', 'Kota Ambon', 'Sirimau', -3.6989, 128.1864, ['Akuntansi & Keuangan Lembaga', 'Perhotelan', 'Teknik Komputer & Jaringan']),
  s('sman_1_ternate', 'SMAN 1 Kota Ternate', 'SMA', 'NEGERI', 'Maluku Utara', 'Ternate', 'Kota Ternate', 'Ternate Tengah', 0.7892, 127.3814, SMA_ALL),

  // Papua (6 Provinsi)
  s('sman_1_jayapura', 'SMAN 1 Jayapura', 'SMA', 'NEGERI', 'Papua', 'Jayapura', 'Kota Jayapura', 'Abepura', -2.6012, 140.6695, SMA_ALL),
  s('smkn_3_jayapura', 'SMKN 3 Teknologi dan Rekayasa Jayapura', 'SMK', 'NEGERI', 'Papua', 'Jayapura', 'Kota Jayapura', 'Abepura', -2.6124, 140.6542, ['Teknik Konstruksi dan Properti', 'Teknik Otomotif', 'Teknik Jaringan Komputer & Telekomunikasi (TJKT)']),
  s('sman_1_manokwari', 'SMAN 1 Manokwari', 'SMA', 'NEGERI', 'Papua Barat', 'Manokwari', 'Kabupaten Manokwari', 'Manokwari Barat', -0.8615, 134.0628, SMA_ALL),
  s('sman_1_merauke', 'SMAN 1 Merauke', 'SMA', 'NEGERI', 'Papua Selatan', 'Merauke', 'Kabupaten Merauke', 'Merauke', -8.4932, 140.4018, SMA_ALL),
  s('sman_1_nabire', 'SMAN 1 Nabire', 'SMA', 'NEGERI', 'Papua Tengah', 'Nabire', 'Kabupaten Nabire', 'Nabire', -3.3685, 135.4981, SMA_ALL),
  s('sman_1_wamena', 'SMAN 1 Wamena', 'SMA', 'NEGERI', 'Papua Pegunungan', 'Jayawijaya', 'Kabupaten Jayawijaya', 'Wamena', -4.0954, 138.9491, SMA_ALL),
  s('sman_1_sorong', 'SMAN 1 Kota Sorong', 'SMA', 'NEGERI', 'Papua Barat Daya', 'Sorong', 'Kota Sorong', 'Sorong', -0.8752, 131.2589, SMA_ALL),
  s('smkn_1_sorong', 'SMKN 1 Kota Sorong', 'SMK', 'NEGERI', 'Papua Barat Daya', 'Sorong', 'Kota Sorong', 'Sorong Timur', -0.8841, 131.2814, ['Akuntansi & Keuangan Lembaga', 'Perhotelan', 'Teknik Jaringan Komputer & Telekomunikasi (TJKT)']),
];
