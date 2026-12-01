import React, { useEffect, useMemo, useState } from 'react';
import { School, Student, StudentLocation } from '../types/sipena';
import { INDONESIA_PROVINCES } from '../data/officialSeeds';
import { detectRayonFromDistrict, haversineKm, resolveSchoolProvince, resolveStudentProvince } from '../utils/calculations';
import { saveStudentLocation } from '../services/firestoreService';
import { DomicileMap } from '../components/DomicileMap';
import { Crosshair, MapPin, Navigation, Save } from 'lucide-react';

interface DomicilePageProps {
  student: Student | null;
  location?: StudentLocation;
  schools: School[];
  currentUid: string;
}

const NYIMAS_GANDASARI_COORDS = {
  lat: -6.6437,
  lng: 108.4165,
  address: 'Jl. Nyimas Gandasari, Kec. Gegesik, Kabupaten Cirebon',
  district: 'Gegesik',
  regencyCity: 'Kabupaten Cirebon',
  province: 'Jawa Barat',
};

export const DomicilePage: React.FC<DomicilePageProps> = ({
  student,
  location,
  schools,
  currentUid,
}) => {
  const [lat, setLat] = useState<number>(NYIMAS_GANDASARI_COORDS.lat);
  const [lng, setLng] = useState<number>(NYIMAS_GANDASARI_COORDS.lng);
  const [addressText, setAddressText] = useState(NYIMAS_GANDASARI_COORDS.address);
  const [district, setDistrict] = useState(NYIMAS_GANDASARI_COORDS.district);
  const [regencyCity, setRegencyCity] = useState(NYIMAS_GANDASARI_COORDS.regencyCity);
  const [province, setProvince] = useState(NYIMAS_GANDASARI_COORDS.province);
  const [kkDurationMonths, setKkDurationMonths] = useState(24);
  const [hasCompleteAddress, setHasCompleteAddress] = useState(true);
  const [landmarkNote, setLandmarkNote] = useState('');
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [provinceScope, setProvinceScope] = useState<'DOMICILE' | 'ALL'>('DOMICILE');
  const [focusSchoolId, setFocusSchoolId] = useState<string>('sman_1_gegesik');

  useEffect(() => {
    if (location) {
      setLat(location.latitude);
      setLng(location.longitude);
      setAddressText(location.addressText);
      setDistrict(location.district);
      setRegencyCity(location.regencyCity);
      setProvince(resolveStudentProvince(student, location));
      setKkDurationMonths(location.kkDurationMonths);
      setHasCompleteAddress(location.hasCompleteAddress);
      setLandmarkNote(location.landmarkNote || '');
    } else if (student) {
      setDistrict(student.district);
      setRegencyCity(student.regencyCity);
      setProvince(resolveStudentProvince(student, null));
      setAddressText(`Kec. ${student.district}, ${student.regencyCity}`);
    }
  }, [student?.id, location]);

  const detectedRayon = detectRayonFromDistrict(regencyCity, district);

  const nearbySchools = useMemo(() => {
    const filtered =
      provinceScope === 'DOMICILE'
        ? schools.filter((sch) => resolveSchoolProvince(sch) === province)
        : schools;
    const pool = filtered.length > 0 ? filtered : schools;
    return pool
      .map((sch) => {
        const distanceKm = haversineKm(lat, lng, sch.latitude, sch.longitude);
        return {
          school: sch,
          distanceKm,
          distanceMeters: Math.round(distanceKm * 1000),
          inRayon: Boolean(detectedRayon && sch.rayonCodes.includes(detectedRayon)),
        };
      })
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [schools, provinceScope, province, lat, lng, detectedRayon]);

  const focusedSchool = useMemo(() => {
    return (
      schools.find((s) => s.id === focusSchoolId) ||
      nearbySchools[0]?.school ||
      null
    );
  }, [schools, focusSchoolId, nearbySchools]);

  if (!student) {
    return (
      <div className="sunda-kawung-surface border-2 border-amber-300 rounded-xl p-8 text-center text-sm text-[#4a0e17]">
        Pilih siswa terlebih dahulu untuk memetakan koordinat domisili dan jarak sekolah.
      </div>
    );
  }

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('Browser Anda tidak mendukung fitur GPS.');
      return;
    }
    setGpsStatus('Mengambil koordinat GPS perangkat...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(Number(pos.coords.latitude.toFixed(6)));
        setLng(Number(pos.coords.longitude.toFixed(6)));
        setGpsStatus(`GPS berhasil dikunci (akurasi ±${Math.round(pos.coords.accuracy)} m).`);
      },
      (err) => {
        setGpsStatus(`Gagal membaca GPS (${err.message}). Anda dapat mengeklik langsung pada peta.`);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSnapNyimasGandasari = () => {
    setLat(NYIMAS_GANDASARI_COORDS.lat);
    setLng(NYIMAS_GANDASARI_COORDS.lng);
    setDistrict(NYIMAS_GANDASARI_COORDS.district);
    setRegencyCity(NYIMAS_GANDASARI_COORDS.regencyCity);
    setProvince(NYIMAS_GANDASARI_COORDS.province);
    setAddressText(NYIMAS_GANDASARI_COORDS.address);
    setFocusSchoolId('sman_1_gegesik');
    setGpsStatus('Pin ditempatkan pada titik acuan Jl. Nyimas Gandasari, Kec. Gegesik (jarak garis lurus ke SMAN 1 Gegesik = 4,92 km). Klik "Simpan Titik Domisili" untuk menyimpan.');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const authUids = Array.from(new Set([...student.authorizedUids, currentUid]));
    await saveStudentLocation({
      studentId: student.id,
      latitude: Number(lat),
      longitude: Number(lng),
      addressText: addressText.trim() || `Kec. ${district}, ${regencyCity}`,
      district: district.trim(),
      regencyCity: regencyCity.trim(),
      province,
      kkDurationMonths: Number(kkDurationMonths),
      hasCompleteAddress,
      landmarkNote: landmarkNote.trim(),
      detectedRayonCode: detectedRayon || 'LUAR_RAYON_CIREBON',
      ownerUid: student.ownerUid,
      authorizedUids: authUids,
    });
    setSaveMsg(`Titik domisili & rayon (${detectedRayon || 'Manual'}) berhasil disimpan untuk ${student.name}.`);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-gradient-to-r from-[#065f46] via-[#047857] to-[#1e2952] text-amber-50 border-2 border-amber-400/70 p-5 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-amber-50">Pemetaan Domisili (GPS &amp; Pin Peta Manual)</h1>
          <p className="text-xs sm:text-sm text-emerald-100/90 mt-0.5">
            Deteksi rayon SPMB Jawa Barat 2026 &amp; jarak garis lurus udara akurat (km &amp; meter) ke SMA/SMK/MA serta Sekolah MAUNG.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleSnapNyimasGandasari}
            className="inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-amber-50 bg-white/15 border border-amber-300/60 rounded-lg hover:bg-white/25 whitespace-nowrap"
          >
            <Navigation className="w-3.5 h-3.5" />
            Titik Jl. Nyimas Gandasari (4,92 km)
          </button>
          <button
            type="button"
            onClick={handleUseGps}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-[#4a0e17] bg-gradient-to-r from-amber-300 to-amber-400 rounded-lg hover:brightness-105 whitespace-nowrap"
          >
            <Crosshair className="w-4 h-4" />
            Ambil Lokasi GPS Saat Ini
          </button>
        </div>
      </div>

      {gpsStatus && (
        <div className="p-3 rounded-lg bg-amber-100 border border-amber-400 text-xs font-medium text-[#4a0e17]">{gpsStatus}</div>
      )}
      {saveMsg && (
        <div className="p-3 rounded-lg bg-emerald-100 border border-emerald-400 text-xs font-medium text-emerald-950">{saveMsg}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-3">
          <div className="bg-[#FFFDF7]/95 border-2 border-amber-300 rounded-xl p-4 space-y-3 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-700">
              <span>Klik peta untuk pindahkan pin rumah, atau klik baris sekolah untuk melihat penggaris jarak udara.</span>
              <span className="font-mono font-semibold text-[#6b151b]">
                {lat.toFixed(6)}, {lng.toFixed(6)}
              </span>
            </div>
            <DomicileMap
              latitude={lat}
              longitude={lng}
              schools={schools.filter((s) => provinceScope === 'ALL' || resolveSchoolProvince(s) === province)}
              focusSchool={focusedSchool}
              onPickLocation={(newLat, newLng) => {
                setLat(newLat);
                setLng(newLng);
              }}
            />
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-stone-700 pt-1">
              <div className="flex flex-wrap gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-[#f59e0b] inline-block" /> Rumah Siswa
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-[#047857] inline-block" /> Sekolah MAUNG
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-[#d97706] inline-block" /> SMK
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-[#6b151b] inline-block" /> SMA / MA
                </span>
              </div>
              {focusedSchool && (
                <span className="font-semibold text-[#6b151b]">
                  Fokus Peta: {focusedSchool.name} (
                  {haversineKm(lat, lng, focusedSchool.latitude, focusedSchool.longitude).toFixed(2)} km)
                </span>
              )}
            </div>
          </div>
        </div>

        <form onSubmit={handleSave} className="lg:col-span-5 bg-[#FFFDF7]/95 border-2 border-amber-300 rounded-xl p-6 space-y-4 shadow-xs">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[#7c1d24]" />
            <h2 className="text-base font-bold text-[#4a0e17]">Verifikasi Alamat &amp; Kartu Keluarga (KK)</h2>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Latitude</label>
              <input
                type="number"
                step="0.000001"
                value={lat}
                onChange={(e) => setLat(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs font-mono border border-amber-300 rounded-lg bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Longitude</label>
              <input
                type="number"
                step="0.000001"
                value={lng}
                onChange={(e) => setLng(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs font-mono border border-amber-300 rounded-lg bg-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Provinsi Domisili (Kunci Wilayah Pilihan Sekolah)</label>
            <select
              value={province}
              onChange={(e) => setProvince(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white"
            >
              {INDONESIA_PROVINCES.map((prov) => (
                <option key={prov} value={prov}>
                  {prov}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Kecamatan</label>
              <input
                required
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Kabupaten / Kota</label>
              <input
                required
                value={regencyCity}
                onChange={(e) => setRegencyCity(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Alamat Lengkap Sesuai KK</label>
            <textarea
              rows={2}
              required
              value={addressText}
              onChange={(e) => setAddressText(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 items-center">
            <div>
              <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Usia KK (Bulan)</label>
              <input
                type="number"
                min={0}
                max={300}
                value={kkDurationMonths}
                onChange={(e) => setKkDurationMonths(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono border border-amber-300 rounded-lg bg-white"
              />
            </div>
            <div className="pt-4">
              <label className="inline-flex items-center gap-2 text-xs text-stone-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasCompleteAddress}
                  onChange={(e) => setHasCompleteAddress(e.target.checked)}
                />
                Alamat KK memuat nama jalan &amp; nomor rumah
              </label>
            </div>
          </div>

          {!hasCompleteAddress && (
            <div className="p-3 rounded-lg bg-amber-100/80 border border-amber-300 text-xs text-amber-950 space-y-2">
              <p>
                <strong>Ketentuan Juknis hal. 41:</strong> Alamat KK yang belum lengkap wajib melampirkan foto tampak depan rumah utuh &amp; catatan patokan lokasi di Google Drive.
              </p>
              <input
                type="text"
                value={landmarkNote}
                onChange={(e) => setLandmarkNote(e.target.value)}
                placeholder="Patokan rumah (contoh: 50m utara Balai Desa Gegesik)"
                className="w-full px-3 py-1.5 text-xs bg-white border border-amber-300 rounded-md"
              />
            </div>
          )}

          <div className="p-3 rounded-lg bg-amber-50/80 border border-amber-300 text-xs space-y-1">
            <div>
              Rayon Terdeteksi:{' '}
              <strong className="text-[#6b151b] font-mono">{detectedRayon || 'Luar Rayon Cirebon (Perlu Verifikasi Manual)'}</strong>
            </div>
            <div>
              Syarat Usia KK Domisili (&ge; 12 bulan):{' '}
              <strong className={kkDurationMonths >= 12 ? 'text-[#065f46]' : 'text-rose-700'}>
                {kkDurationMonths >= 12 ? 'Memenuhi (>= 12 bulan)' : 'Belum memenuhi (< 12 bulan)'}
              </strong>
            </div>
          </div>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-amber-50 bg-gradient-to-r from-[#6b151b] to-[#9a3412] rounded-lg hover:brightness-110"
          >
            <Save className="w-4 h-4" />
            Simpan Titik Domisili
          </button>
        </form>
      </div>

      <div className="bg-[#FFFDF7]/95 border-2 border-amber-300 rounded-xl p-6 space-y-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#4a0e17]">Jarak Sekolah Lanjutan Terdekat dari Titik Rumah</h2>
            <p className="text-xs text-[#78350f]">
              Klik salah satu sekolah untuk menampilkan garis ukur langsung pada peta interaktif di atas.
            </p>
          </div>
          <div className="inline-flex items-center gap-1 p-1 bg-amber-100/80 border border-amber-300 rounded-lg text-xs">
            <button
              type="button"
              onClick={() => setProvinceScope('DOMICILE')}
              className={`px-3 py-1 font-semibold rounded-md ${
                provinceScope === 'DOMICILE'
                  ? 'bg-gradient-to-r from-[#6b151b] to-[#9a3412] text-amber-50'
                  : 'text-[#4a0e17]'
              }`}
            >
              Provinsi {province}
            </button>
            <button
              type="button"
              onClick={() => setProvinceScope('ALL')}
              className={`px-3 py-1 font-semibold rounded-md ${
                provinceScope === 'ALL'
                  ? 'bg-gradient-to-r from-[#6b151b] to-[#9a3412] text-amber-50'
                  : 'text-[#4a0e17]'
              }`}
            >
              Seluruh Indonesia
            </button>
          </div>
        </div>
        <div className="overflow-x-auto rounded-lg border border-amber-200">
          <table className="w-full text-left border-collapse text-sm bg-white/90">
            <thead>
              <tr className="bg-gradient-to-r from-amber-100 via-orange-50 to-emerald-50 border-b border-amber-300 text-xs text-[#4a0e17]">
                <th className="py-2.5 px-3 font-bold">Nama Sekolah</th>
                <th className="py-2.5 px-3 font-bold">Jenjang</th>
                <th className="py-2.5 px-3 font-bold">Status Rayon</th>
                <th className="py-2.5 px-3 text-right font-bold">Jarak Garis Lurus (km / m)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-amber-100">
              {nearbySchools.slice(0, 18).map(({ school, distanceKm, distanceMeters, inRayon }) => {
                const isSelected = focusedSchool?.id === school.id;
                return (
                  <tr
                    key={school.id}
                    onClick={() => setFocusSchoolId(school.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-amber-100/90' : 'hover:bg-amber-50/70'
                    }`}
                  >
                    <td className="py-2.5 px-3 font-semibold text-[#2d160c]">
                      <div>
                        {school.name}
                        {school.isMaung && <span className="ml-2 text-xs font-bold text-[#065f46]">· Sekolah MAUNG</span>}
                      </div>
                      <div className="text-[11px] font-normal text-[#78350f]">
                        {school.regencyCity}, {resolveSchoolProvince(school)}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-xs text-stone-700">
                      {school.level === 'PESANTREN' ? 'Pondok Pesantren' : school.level} {school.status}
                    </td>
                    <td className="py-2.5 px-3 text-xs">
                      {inRayon ? (
                        <span className="text-[#065f46] font-semibold">Dalam Rayon</span>
                      ) : (
                        <span className="text-stone-600">Luar Rayon / Lintas</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      <div className="font-bold text-[#6b151b]">{distanceKm.toFixed(2)} km</div>
                      <div className="text-[11px] text-[#78350f]">({distanceMeters.toLocaleString('id-ID')} m)</div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
