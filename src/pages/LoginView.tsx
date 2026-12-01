import React from 'react';
import { BookOpen, Compass, MapPin, ShieldCheck } from 'lucide-react';
import heroSunda from '../assets/images/hero_sunda_kingdom_1796037845634.jpg';
import penjagaSunda from '../assets/images/penjaga_sunda_padjajaran_1796043655096.jpg';
import sundaCultureBg from '../assets/images/sunda_kingdom_culture_bg_1796120982930.jpg';

const MGBK_LOGO = '/assets/aistudio/images_cea09df0.jpg';
const KONSELING_LOGO = '/assets/aistudio/logo-konseling1_d18771b3.jpg';

interface LoginViewProps {
  onSignIn: () => void;
  loading: boolean;
  errorMsg: string | null;
}

export const LoginView: React.FC<LoginViewProps> = ({ onSignIn, loading, errorMsg }) => {
  return (
    <div className="min-h-screen flex flex-col relative">
      <div
        aria-hidden="true"
        className="fixed inset-0 -z-10 pointer-events-none"
      >
        <img
          src={sundaCultureBg}
          alt=""
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-[#fef8ec]/78 backdrop-blur-[1px]" />
      </div>
      <div className="sunda-ornament-bar" />
      <header className="sunda-header text-amber-50 border-b border-amber-400/50 px-6 py-3.5">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 shrink-0">
            <img
              src={MGBK_LOGO}
              alt="Logo MGBK"
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-full object-cover border-2 border-amber-300 bg-white shadow-sm shrink-0"
            />
            <span className="text-lg font-bold tracking-tight text-amber-200 whitespace-nowrap shrink-0">
              SIPENA SMP
            </span>
          </div>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-amber-100/90">
            <a href="#ringkasan" className="hover:text-amber-300 transition-colors whitespace-nowrap shrink-0">
              Ringkasan
            </a>
            <a href="#fitur" className="hover:text-amber-300 transition-colors whitespace-nowrap shrink-0">
              Modul Utama
            </a>
            <a href="#spmb" className="hover:text-amber-300 transition-colors whitespace-nowrap shrink-0">
              Acuan Seleksi
            </a>
          </nav>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onSignIn}
              disabled={loading}
              className="px-4 py-2 text-xs font-bold text-[#4a0e17] bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-300 rounded-lg hover:from-amber-200 hover:to-amber-300 transition-all shadow-sm whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              {loading ? 'Menghubungkan...' : 'Masuk Portal'}
            </button>
            <img
              src={KONSELING_LOGO}
              alt="Logo Bimbingan dan Konseling"
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-full object-cover border-2 border-amber-300 bg-white shadow-sm shrink-0"
            />
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-10 space-y-10">
        <section id="ringkasan" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 sunda-kawung-surface border-2 border-amber-300 rounded-2xl p-8 flex flex-col justify-between space-y-6 shadow-md">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={MGBK_LOGO}
                    alt="Logo MGBK"
                    referrerPolicy="no-referrer"
                    className="w-14 h-14 rounded-full object-cover border-2 border-amber-400 bg-white shadow-sm shrink-0"
                  />
                  <div className="text-xs font-semibold text-[#7c1d24]">
                    MGBK · SMPN 1 Gegesik · Pasundan &amp; Cirebon Raya
                  </div>
                </div>
                <img
                  src={KONSELING_LOGO}
                  alt="Logo Konseling"
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-full object-cover border-2 border-amber-400 bg-white shadow-sm shrink-0"
                />
              </div>

              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#4a0e17] leading-tight [text-wrap:balance]">
                Sistem Informasi Perencanaan Pendidikan dan Karier Siswa SMP
              </h1>

              <p className="text-base text-stone-700 leading-relaxed">
                Platform layanan bimbingan konseling 3 tahun (kelas 7–9) bernuansa budaya Sunda Pajajaran untuk memetakan
                nilai rapor, TKA, minat karier Holland RIASEC, domisili rayon, desil afirmasi, hingga rekomendasi SMA, SMK,
                MA, dan Sekolah MAUNG Jawa Barat.
              </p>
            </div>

            <div className="space-y-3 pt-2">
              {errorMsg && (
                <div className="p-3 rounded-lg bg-rose-100 border border-rose-300 text-xs text-rose-900">
                  {errorMsg}
                </div>
              )}

              <button
                type="button"
                onClick={onSignIn}
                disabled={loading}
                className="inline-flex items-center justify-center gap-3 px-6 py-3.5 bg-gradient-to-r from-[#6b151b] via-[#881b24] to-[#1e2952] border-2 border-amber-400 rounded-xl shadow-md hover:brightness-110 active:scale-[0.99] transition-all text-sm font-bold text-amber-100 disabled:opacity-60"
              >
                <svg className="w-5 h-5 bg-white rounded-full p-0.5" viewBox="0 0 48 48" aria-hidden="true">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                </svg>
                <span>{loading ? 'Sedang masuk...' : 'Masuk dengan Akun Google'}</span>
              </button>

              <p className="text-xs text-stone-600">
                Gunakan akun Google atau Belajar.id untuk mengakses dashboard sesuai peran serta menghubungkan arsip Google Drive dan rekapitulasi Google Sheets.
              </p>
            </div>
          </div>

          <div className="lg:col-span-6 relative rounded-2xl overflow-hidden border-2 border-amber-400 bg-[#4a0e17] min-h-[380px] shadow-md flex flex-col justify-between">
            <img
              src={heroSunda}
              alt="Pendopo Kerajaan Sunda di Tatar Pasundan"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#2d080d]/95 via-[#4a0e17]/45 to-[#2d080d]/30" />
            <div className="relative z-10 flex-1 flex items-center justify-center p-6 pt-8">
              <div className="rounded-full p-1.5 bg-gradient-to-br from-amber-300 via-amber-500 to-[#6b151b] shadow-2xl">
                <img
                  src={penjagaSunda}
                  alt="Penjaga Ilmu Kerajaan Sunda Padjajaran"
                  referrerPolicy="no-referrer"
                  className="w-52 h-52 sm:w-60 sm:h-60 rounded-full object-contain bg-[#FFFDF7] p-2"
                />
              </div>
            </div>
            <div className="relative z-10 p-6 pt-2 text-amber-50 space-y-1">
              <p className="text-xs font-bold text-amber-300">
                Penjaga Ilmu Padjajaran · Silih Asah · Silih Asih · Silih Asuh
              </p>
              <p className="text-lg font-bold text-white">
                Pendampingan Akademik, Minat Karier RIASEC, &amp; Pemetaan Rayon Domisili
              </p>
            </div>
          </div>
        </section>

        <section id="fitur" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-gradient-to-br from-[#6b151b] to-[#991b1b] text-amber-50 border border-amber-400/60 rounded-xl p-5 space-y-2 shadow-sm">
            <BookOpen className="w-5 h-5 text-amber-300" />
            <h3 className="text-sm font-bold text-white">Rapor 10 Mapel &amp; TKA</h3>
            <p className="text-xs text-amber-100/90 leading-relaxed">
              Perhitungan otomatis 10 mata pelajaran resmi sem 1–5, bobot SMK 5 mapel, TKA, serta pencatatan piagam &amp; OSIS.
            </p>
          </div>
          <div className="bg-gradient-to-br from-[#065f46] to-[#047857] text-emerald-50 border border-emerald-300/60 rounded-xl p-5 space-y-2 shadow-sm">
            <Compass className="w-5 h-5 text-amber-300" />
            <h3 className="text-sm font-bold text-white">Holland RIASEC 42 Butir</h3>
            <p className="text-xs text-emerald-100/95 leading-relaxed">
              Pemetaan minat ke IPA/IPS/Bahasa, 4 rumpun baru (Sains &amp; Kesehatan, Teknologi, Sosial, Humaniora), dan jurusan SMK.
            </p>
          </div>
          <div className="bg-gradient-to-br from-[#1e2952] to-[#1d4ed8] text-blue-50 border border-blue-300/50 rounded-xl p-5 space-y-2 shadow-sm">
            <MapPin className="w-5 h-5 text-amber-300" />
            <h3 className="text-sm font-bold text-white">GPS Domisili &amp; MAUNG</h3>
            <p className="text-xs text-blue-100/95 leading-relaxed">
              Deteksi rayon otomatis, jarak ke SMAN 1 Palimanan, SMAN 2 Kota Cirebon, SMKN 1 Mundu, dan sekolah sekitar.
            </p>
          </div>
          <div className="bg-gradient-to-br from-[#92400e] to-[#b45309] text-amber-50 border border-amber-300/70 rounded-xl p-5 space-y-2 shadow-sm">
            <ShieldCheck className="w-5 h-5 text-amber-200" />
            <h3 className="text-sm font-bold text-white">Privasi BK &amp; Persetujuan Ortu</h3>
            <p className="text-xs text-amber-100/95 leading-relaxed">
              Ruang konseling privat terisolasi UU PDP, pemantauan Desil DTSEN, persetujuan orang tua, serta ekspor PDF/Excel/Sheets.
            </p>
          </div>
        </section>

        <section id="spmb" className="bg-gradient-to-r from-[#FFFDF7] via-amber-50 to-emerald-50 border-2 border-amber-300 rounded-xl p-6 space-y-2 shadow-sm">
          <h2 className="text-base font-bold text-[#4a0e17]">Cakupan Aturan Seleksi &amp; Wilayah Tahap Pertama</h2>
          <p className="text-sm text-stone-700 leading-relaxed">
            Dikonfigurasi sesuai acuan <strong>SPMB Jawa Barat &amp; Sekolah Manusia Unggul (MAUNG)</strong> yang dapat diperbarui secara manual oleh Admin tiap tahun ajaran, dimulai dari wilayah Cirebon (Cabang Dinas Wilayah X) dan seluruh 13 Cabang Dinas Jawa Barat hingga seluruh Indonesia.
          </p>
        </section>
      </main>
    </div>
  );
};
