import React, { useMemo, useState } from 'react';
import { School, SpmbScoreRange, UserRole } from '../types/sipena';
import { CABANG_DINAS_JABAR, INDONESIA_PROVINCES, INITIAL_SPMB_SCORE_RANGES, SPMB_JABAR_PORTAL_URL } from '../data/officialSeeds';
import { resolveSchoolProvince } from '../utils/calculations';
import { sanitizeId, saveSchool } from '../services/firestoreService';
import { downloadSchoolExcelTemplate, parseExcelFile } from '../services/exportService';
import { Building2, Download, Edit3, ExternalLink, Landmark, Plus, Search, Upload } from 'lucide-react';

interface SchoolDatabasePageProps {
  schools: School[];
  spmbScoreRanges?: SpmbScoreRange[];
  activeRole: UserRole;
}

export const SchoolDatabasePage: React.FC<SchoolDatabasePageProps> = ({
  schools,
  spmbScoreRanges = [],
  activeRole,
}) => {
  const [search, setSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState<'ALL' | 'SMA' | 'SMK' | 'MA' | 'PESANTREN'>('ALL');
  const [statusScope, setStatusScope] = useState<'ALL_SEPARATED' | 'NEGERI' | 'SWASTA'>('ALL_SEPARATED');
  const [provinceFilter, setProvinceFilter] = useState<string>('ALL');
  const [showModal, setShowModal] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    id: '',
    npsn: '',
    name: '',
    level: 'SMA' as School['level'],
    status: 'NEGERI' as School['status'],
    isMaung: false,
    province: 'Jawa Barat',
    cabangDinas: 'Wilayah X',
    regencyCity: 'Kabupaten Cirebon',
    district: '',
    rayonCodes: 'KAB_CIREBON_RAYON_BARAT',
    latitude: -6.705,
    longitude: 108.46,
    majors: 'Sains & Kesehatan (IPA); Sosial (IPS); Humaniora & Bahasa',
  });

  const canEdit = ['SUPER_ADMIN', 'ADMIN'].includes(activeRole);

  const effectiveScoreRanges = useMemo(() => {
    if (spmbScoreRanges.length > 15) return spmbScoreRanges;
    const byId = new Map<string, SpmbScoreRange>();
    for (const r of INITIAL_SPMB_SCORE_RANGES) byId.set(r.id, r);
    for (const r of spmbScoreRanges) byId.set(r.id, r);
    return Array.from(byId.values());
  }, [spmbScoreRanges]);

  const availableProvinces = useMemo(() => {
    const set = new Set<string>(['Jawa Barat']);
    schools.forEach((s) => set.add(resolveSchoolProvince(s)));
    return Array.from(set).sort((a, b) => {
      if (a === 'Jawa Barat') return -1;
      if (b === 'Jawa Barat') return 1;
      return a.localeCompare(b);
    });
  }, [schools]);

  const filtered = useMemo(() => {
    return schools.filter((s) => {
      if (levelFilter !== 'ALL' && s.level !== levelFilter) return false;
      if (provinceFilter !== 'ALL' && resolveSchoolProvince(s) !== provinceFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          s.name.toLowerCase().includes(q) ||
          s.regencyCity.toLowerCase().includes(q) ||
          resolveSchoolProvince(s).toLowerCase().includes(q) ||
          s.cabangDinas.toLowerCase().includes(q) ||
          s.majors.some((m) => m.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [schools, levelFilter, provinceFilter, search]);

  const negeriSchools = useMemo(() => filtered.filter((s) => s.status === 'NEGERI'), [filtered]);
  const swastaSchools = useMemo(() => filtered.filter((s) => s.status === 'SWASTA'), [filtered]);

  const openEditSchool = (s: School) => {
    setForm({
      id: s.id,
      npsn: s.npsn || '',
      name: s.name,
      level: s.level,
      status: s.status,
      isMaung: s.isMaung,
      province: resolveSchoolProvince(s),
      cabangDinas: s.cabangDinas,
      regencyCity: s.regencyCity,
      district: s.district || '',
      rayonCodes: (s.rayonCodes || []).join(', '),
      latitude: s.latitude,
      longitude: s.longitude,
      majors: (s.majors || []).join('; '),
    });
    setShowModal(true);
  };

  const handleSaveSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = form.id || sanitizeId(form.name);
    await saveSchool({
      id,
      npsn: form.npsn.trim(),
      name: form.name.trim(),
      level: form.level,
      status: form.status,
      isMaung: form.isMaung,
      province: form.province,
      cabangDinas: form.cabangDinas,
      regencyCity: form.regencyCity.trim(),
      district: form.district.trim(),
      rayonCodes: form.rayonCodes.split(',').map((x) => x.trim()).filter(Boolean),
      latitude: Number(form.latitude),
      longitude: Number(form.longitude),
      majors: form.majors.split(';').map((x) => x.trim()).filter(Boolean),
      isVerifiedOfficial: false,
      visibility: 'SCHOOL_PUBLIC',
    });
    setShowModal(false);
    setStatusMsg(`Sekolah "${form.name}" (${form.province} · ${form.status}) berhasil disimpan ke database.`);
  };

  const handleExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const rows = await parseExcelFile(file);
      let count = 0;
      for (const r of rows) {
        const name = String(r.Nama_Sekolah || r.name || '').trim();
        if (!name) continue;
        const levelRaw = String(r.Jenjang || 'SMA').toUpperCase();
        const level = (['SMA', 'SMK', 'MA', 'PESANTREN'].includes(levelRaw) ? levelRaw : 'SMA') as School['level'];
        await saveSchool({
          id: sanitizeId(name),
          name,
          level,
          status: String(r.Status || 'NEGERI').toUpperCase() === 'SWASTA' ? 'SWASTA' : 'NEGERI',
          isMaung: String(r.MAUNG || '').toUpperCase().startsWith('Y'),
          province: String(r.Provinsi || r.province || 'Jawa Barat').trim() || 'Jawa Barat',
          cabangDinas: String(r.Cabang_Dinas || 'Wilayah X'),
          regencyCity: String(r.Kab_Kota || 'Kabupaten Cirebon'),
          district: String(r.Kecamatan || ''),
          rayonCodes: String(r.Rayon || '').split(',').map((x) => x.trim()).filter(Boolean),
          latitude: Number(r.Latitude || -6.71),
          longitude: Number(r.Longitude || 108.48),
          majors: String(r.Jurusan || 'IPA; IPS').split(';').map((x) => x.trim()).filter(Boolean),
          isVerifiedOfficial: false,
          visibility: 'SCHOOL_PUBLIC',
        });
        count++;
      }
      setStatusMsg(`Berhasil mengimpor ${count} sekolah dari Excel.`);
    } catch (err: any) {
      setStatusMsg(`Gagal mengimpor sekolah: ${err?.message || 'Format salah'}`);
    }
    e.target.value = '';
  };

  const renderSeparatedSchoolTable = (
    title: string,
    subtitle: string,
    headerGradientClass: string,
    icon: React.ReactNode,
    rows: School[]
  ) => (
    <div className="bg-[#FFFDF7]/95 border-2 border-amber-300 rounded-xl overflow-hidden shadow-xs">
      <div className={`${headerGradientClass} px-5 py-3.5 text-amber-50 flex flex-wrap items-center justify-between gap-2`}>
        <div className="flex items-center gap-2.5">
          {icon}
          <div>
            <h2 className="text-base font-bold">{title}</h2>
            <p className="text-xs text-amber-100/90">{subtitle}</p>
          </div>
        </div>
        <span className="px-3 py-1 rounded-lg bg-black/25 text-xs font-mono font-bold">
          {rows.length} sekolah
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead className="bg-gradient-to-r from-amber-100 via-orange-50 to-emerald-50 border-b border-amber-300 text-xs text-[#4a0e17]">
            <tr>
              <th className="py-3 px-4 font-bold">Nama Sekolah</th>
              <th className="py-3 px-4 font-bold">Jenjang</th>
              <th className="py-3 px-4 font-bold">Provinsi &amp; Wilayah</th>
              <th className="py-3 px-4 font-bold">Peminatan / Program Keahlian</th>
              <th className="py-3 px-4 font-bold">Nilai SPMB Jabar 2026</th>
              <th className="py-3 px-4 font-bold text-right">Koordinat{canEdit ? ' & Aksi' : ''}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-amber-100 bg-white/90">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-6 text-center text-xs text-stone-600">
                  Tidak ada sekolah pada kategori ini yang cocok dengan filter pencarian.
                </td>
              </tr>
            ) : (
              rows.map((s) => {
                const matchedRanges = effectiveScoreRanges.filter(
                  (r) =>
                    r.schoolId === s.id ||
                    r.schoolName.trim().toLowerCase() === s.name.trim().toLowerCase()
                );
                return (
                  <tr key={s.id} className="hover:bg-amber-50/70 transition-colors">
                    <td className="py-3 px-4 font-semibold text-[#4a0e17]">
                      <div>
                        {s.name}
                        {s.isMaung && <span className="ml-2 text-xs font-bold text-[#065f46]">· MAUNG</span>}
                      </div>
                      {s.npsn && <div className="text-xs font-mono tabular-nums text-[#78350f]">NPSN: {s.npsn}</div>}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-[#7c1d24]">
                      {s.level === 'PESANTREN' ? 'Pondok Pesantren' : s.level} {s.status}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#4a0e17]">
                      <div className="font-semibold text-[#6b151b]">{resolveSchoolProvince(s)}</div>
                      <div>{s.regencyCity}</div>
                      <div className="text-[#78350f]">{s.cabangDinas}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#4a0e17] max-w-xs">{s.majors.join(', ')}</td>
                    <td className="py-3 px-4 text-xs text-[#4a0e17] min-w-[230px]">
                      {matchedRanges.length > 0 ? (
                        <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
                          {matchedRanges.map((mr) => (
                            <div key={mr.id} className="leading-tight border-b border-amber-100 last:border-b-0 pb-1 last:pb-0">
                              <span className="font-mono tabular-nums font-bold text-[#6b151b]">
                                {mr.lowestScore} – {mr.highestScore}
                                {mr.scoreUnit === 'JARAK_METER' ? ' m' : ''}
                              </span>{' '}
                              <span className="text-[11px] text-[#78350f]">
                                ({mr.pathway}{s.level === 'SMK' && mr.majorOrGroup ? ` · ${mr.majorOrGroup}` : ''})
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span className="text-[11px] text-stone-400">Belum diinput</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-[#78350f] whitespace-nowrap">
                      <div>
                        {s.latitude.toFixed(4)}, {s.longitude.toFixed(4)}
                      </div>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => openEditSchool(s)}
                          className="mt-1 inline-flex items-center gap-1 text-xs font-sans font-semibold text-[#7c1d24] hover:underline"
                        >
                          <Edit3 className="w-3 h-3" />
                          Edit
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-gradient-to-r from-[#5c111b] via-[#7c1d24] to-[#1e2952] text-amber-50 border-2 border-amber-400/70 p-5 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-amber-50">Database Sekolah Lanjutan Seluruh Indonesia ({schools.length} Sekolah)</h1>
          <p className="text-sm text-amber-100/90 mt-1">
            Mencakup seluruh 13 Cabang Dinas Jawa Barat &amp; seluruh 37 Provinsi lainnya di Indonesia (Negeri &amp; Swasta dipisahkan). Acuan SPMB Jabar 2026:{' '}
            <a
              href={SPMB_JABAR_PORTAL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 underline text-amber-200 font-semibold"
            >
              jabarprov.go.id/layanan/spmb2026
              <ExternalLink className="w-3 h-3" />
            </a>
          </p>
        </div>

        {canEdit && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={downloadSchoolExcelTemplate}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-amber-50 bg-white/15 border border-amber-300/60 rounded-lg hover:bg-white/25 whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              Template Excel
            </button>
            <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#065f46] to-[#047857] border border-emerald-400/60 rounded-lg hover:brightness-110 cursor-pointer whitespace-nowrap shrink-0">
              <Upload className="w-4 h-4" />
              Impor Sekolah Excel
              <input type="file" accept=".xlsx,.xls,.csv" onChange={handleExcelImport} className="hidden" />
            </label>
            <button
              type="button"
              onClick={() => {
                setForm({
                  id: '',
                  npsn: '',
                  name: '',
                  level: 'SMA',
                  status: 'NEGERI',
                  isMaung: false,
                  province: 'Jawa Barat',
                  cabangDinas: 'Wilayah X',
                  regencyCity: 'Kabupaten Cirebon',
                  district: '',
                  rayonCodes: 'KAB_CIREBON_RAYON_BARAT',
                  latitude: -6.705,
                  longitude: 108.46,
                  majors: 'Sains & Kesehatan (IPA); Sosial (IPS)',
                });
                setShowModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-[#4a0e17] bg-gradient-to-r from-amber-300 to-amber-400 rounded-lg hover:brightness-105 whitespace-nowrap shrink-0 shadow-xs"
            >
              <Plus className="w-4 h-4" />
              Tambah Sekolah
            </button>
          </div>
        )}
      </div>

      {statusMsg && (
        <div className="p-3 rounded-lg bg-emerald-50 border-2 border-emerald-300 text-xs font-medium text-emerald-900">{statusMsg}</div>
      )}

      <div className="bg-[#FFFDF7]/95 border-2 border-amber-300 rounded-xl p-4 flex flex-col xl:flex-row gap-3 justify-between shadow-xs">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-amber-700 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari sekolah, provinsi, kota/kabupaten, atau jurusan..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-amber-300 rounded-lg bg-white text-[#2d160c]"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={provinceFilter}
            onChange={(e) => setProvinceFilter(e.target.value)}
            className="px-3 py-2 text-xs font-semibold border border-amber-300 rounded-lg bg-white text-[#4a0e17]"
          >
            <option value="ALL">Semua Provinsi ({availableProvinces.length} Prov.)</option>
            {availableProvinces.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-amber-100/80 border border-amber-300 rounded-lg">
            {(
              [
                { key: 'ALL_SEPARATED', label: 'Negeri & Swasta (Terpisah)' },
                { key: 'NEGERI', label: `Negeri (${negeriSchools.length})` },
                { key: 'SWASTA', label: `Swasta (${swastaSchools.length})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setStatusScope(opt.key)}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors ${
                  statusScope === opt.key
                    ? 'bg-gradient-to-r from-[#065f46] to-[#047857] text-amber-50 shadow-xs'
                    : 'text-[#4a0e17] hover:bg-amber-200/60'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-amber-100/80 border border-amber-300 rounded-lg">
            {(['ALL', 'SMA', 'SMK', 'MA', 'PESANTREN'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setLevelFilter(lvl)}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors ${
                  levelFilter === lvl
                    ? 'bg-gradient-to-r from-[#6b151b] to-[#9a3412] text-amber-50 shadow-xs'
                    : 'text-[#4a0e17] hover:bg-amber-200/60'
                }`}
              >
                {lvl === 'ALL' ? 'Semua Jenjang' : lvl === 'PESANTREN' ? 'Pesantren' : lvl}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Seksi Sekolah Negeri (Dipisahkan) */}
      {(statusScope === 'ALL_SEPARATED' || statusScope === 'NEGERI') &&
        renderSeparatedSchoolTable(
          'Sekolah Negeri (SMA Negeri, SMK Negeri, MAN)',
          'Daftar khusus sekolah negeri — dipisahkan dari sekolah swasta sesuai aturan SPMB & PPDB daerah.',
          'bg-gradient-to-r from-[#6b151b] to-[#9a3412]',
          <Landmark className="w-5 h-5 text-amber-300 shrink-0" />,
          negeriSchools
        )}

      {/* Seksi Sekolah Swasta & Pondok Pesantren (Dipisahkan) */}
      {(statusScope === 'ALL_SEPARATED' || statusScope === 'SWASTA') &&
        renderSeparatedSchoolTable(
          'Sekolah Swasta & Pondok Pesantren',
          'Daftar khusus SMA/SMK/MA Swasta serta Pondok Pesantren terpadu seluruh Indonesia.',
          'bg-gradient-to-r from-[#065f46] to-[#1e2952]',
          <Building2 className="w-5 h-5 text-amber-300 shrink-0" />,
          swastaSchools
        )}

      {showModal && (
        <div className="fixed inset-0 z-50 bg-[#2d160c]/60 flex items-center justify-center p-4">
          <form onSubmit={handleSaveSchool} className="bg-[#FFFDF7] rounded-xl border-2 border-amber-400 w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="sunda-ornament-bar" />
            <div className="p-6 space-y-4">
              <h3 className="text-lg font-bold text-[#4a0e17]">Tambah / Edit Sekolah Tujuan</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Nama Sekolah</label>
                  <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Jenjang</label>
                  <select value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value as any })} className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white">
                    <option value="SMA">SMA</option>
                    <option value="SMK">SMK</option>
                    <option value="MA">MA</option>
                    <option value="PESANTREN">Pesantren</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Status</label>
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as any })} className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white">
                    <option value="NEGERI">Negeri</option>
                    <option value="SWASTA">Swasta</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Provinsi</label>
                  <select
                    value={form.province}
                    onChange={(e) => setForm({ ...form, province: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white"
                  >
                    {INDONESIA_PROVINCES.map((prov) => (
                      <option key={prov} value={prov}>
                        {prov}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Cabang Dinas</label>
                  <select value={form.cabangDinas} onChange={(e) => setForm({ ...form, cabangDinas: e.target.value })} className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white">
                    {CABANG_DINAS_JABAR.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} ({c.wilayah})
                      </option>
                    ))}
                    <option value="Luar Jabar">Luar Jawa Barat (Nasional)</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Kabupaten / Kota</label>
                  <input required value={form.regencyCity} onChange={(e) => setForm({ ...form, regencyCity: e.target.value })} className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Latitude</label>
                  <input type="number" step="0.0001" value={form.latitude} onChange={(e) => setForm({ ...form, latitude: Number(e.target.value) })} className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-amber-300 rounded-lg bg-white" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Longitude</label>
                  <input type="number" step="0.0001" value={form.longitude} onChange={(e) => setForm({ ...form, longitude: Number(e.target.value) })} className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-amber-300 rounded-lg bg-white" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Jurusan / Peminatan (pisahkan titik koma `;`)</label>
                  <input value={form.majors} onChange={(e) => setForm({ ...form, majors: e.target.value })} className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white" />
                </div>
                <label className="sm:col-span-2 flex items-center gap-2 text-xs font-semibold text-[#4a0e17] cursor-pointer">
                  <input type="checkbox" checked={form.isMaung} onChange={(e) => setForm({ ...form, isMaung: e.target.checked })} className="accent-[#6b151b]" />
                  Tandai sebagai Sekolah Manusia Unggul (MAUNG)
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-xs font-semibold text-[#4a0e17] bg-amber-50 border border-amber-300 rounded-lg hover:bg-amber-100">
                  Batal
                </button>
                <button type="submit" className="px-4 py-2 text-xs font-semibold text-amber-50 bg-gradient-to-r from-[#6b151b] to-[#9a3412] rounded-lg hover:brightness-110">
                  Simpan Sekolah
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
