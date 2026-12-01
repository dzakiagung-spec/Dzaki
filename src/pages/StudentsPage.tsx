import React, { useMemo, useState } from 'react';
import { Student, UserRole } from '../types/sipena';
import { CLASS_SECTIONS, INDONESIA_PROVINCES } from '../data/officialSeeds';
import { deleteStudentRecord, sanitizeId, saveStudent } from '../services/firestoreService';
import { downloadStudentExcelTemplate, parseExcelFile } from '../services/exportService';
import { buildWhatsAppUrl, formatWhatsappDisplay } from '../utils/whatsapp';
import { ConfirmModal } from '../components/ConfirmModal';
import { Download, MessageCircle, Plus, Search, Trash2, Upload, UserCheck } from 'lucide-react';

interface StudentsPageProps {
  students: Student[];
  selectedStudentId: string;
  onSelectStudent: (id: string) => void;
  activeRole: UserRole;
  currentUid: string;
  assignedClasses: string[];
  defaultAcademicYear?: string;
}

export const StudentsPage: React.FC<StudentsPageProps> = ({
  students,
  selectedStudentId,
  onSelectStudent,
  activeRole,
  currentUid,
  assignedClasses,
  defaultAcademicYear = '2026/2027',
}) => {
  const [search, setSearch] = useState('');
  const [gradeFilter, setGradeFilter] = useState<'ALL' | 7 | 8 | 9>('ALL');
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [showForm, setShowForm] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    nisn: '',
    name: '',
    grade: 9 as 7 | 8 | 9,
    classSection: '9A',
    academicYear: defaultAcademicYear,
    birthDate: '2011-05-01',
    gender: 'L' as 'L' | 'P',
    province: 'Jawa Barat',
    regencyCity: 'Kabupaten Cirebon',
    district: 'Gegesik',
    schoolOrigin: 'SMPN 1 Gegesik',
    careerGoal: '',
    whatsappNumber: '',
    parentWhatsapp: '',
  });

  const canManageStudents = ['SUPER_ADMIN', 'ADMIN', 'GURU_BK', 'WALI_KELAS'].includes(activeRole);
  const canDelete = ['SUPER_ADMIN', 'ADMIN'].includes(activeRole);

  const visibleStudents = useMemo(() => {
    return students.filter((s) => {
      if ((activeRole === 'WALI_KELAS' || activeRole === 'GURU_WALI') && assignedClasses.length > 0) {
        if (!assignedClasses.includes(s.classSection)) return false;
      }
      if (gradeFilter !== 'ALL' && s.grade !== gradeFilter) return false;
      if (classFilter !== 'ALL' && s.classSection !== classFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          s.name.toLowerCase().includes(q) ||
          s.nisn.toLowerCase().includes(q) ||
          s.classSection.toLowerCase().includes(q) ||
          s.district.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [students, activeRole, assignedClasses, gradeFilter, classFilter, search]);

  const openCreate = () => {
    setEditingStudent(null);
    setForm({
      nisn: '',
      name: '',
      grade: 9,
      classSection: '9A',
      academicYear: defaultAcademicYear,
      birthDate: '2011-05-01',
      gender: 'L',
      province: 'Jawa Barat',
      regencyCity: 'Kabupaten Cirebon',
      district: 'Gegesik',
      schoolOrigin: 'SMPN 1 Gegesik',
      careerGoal: '',
      whatsappNumber: '',
      parentWhatsapp: '',
    });
    setShowForm(true);
  };

  const openEdit = (s: Student) => {
    setEditingStudent(s);
    setForm({
      nisn: s.nisn,
      name: s.name,
      grade: s.grade,
      classSection: s.classSection,
      academicYear: s.academicYear,
      birthDate: s.birthDate,
      gender: s.gender,
      province: s.province || 'Jawa Barat',
      regencyCity: s.regencyCity,
      district: s.district,
      schoolOrigin: s.schoolOrigin,
      careerGoal: s.careerGoal || '',
      whatsappNumber: s.whatsappNumber || '',
      parentWhatsapp: s.parentWhatsapp || '',
    });
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = editingStudent ? editingStudent.id : sanitizeId(`stu_${form.classSection}_${form.nisn}`);
    const authorizedUids = editingStudent
      ? Array.from(new Set([...editingStudent.authorizedUids, currentUid]))
      : [currentUid];

    await saveStudent(
      {
        id,
        nisn: form.nisn.trim(),
        name: form.name.trim(),
        grade: Number(form.classSection.charAt(0)) as 7 | 8 | 9,
        classSection: form.classSection,
        academicYear: form.academicYear,
        birthDate: form.birthDate,
        gender: form.gender,
        province: form.province,
        regencyCity: form.regencyCity.trim(),
        district: form.district.trim(),
        schoolOrigin: form.schoolOrigin.trim(),
        careerGoal: form.careerGoal.trim(),
        whatsappNumber: form.whatsappNumber.trim(),
        parentWhatsapp: form.parentWhatsapp.trim(),
        ownerUid: editingStudent ? editingStudent.ownerUid : currentUid,
        ...(editingStudent?.parentUid ? { parentUid: editingStudent.parentUid } : {}),
        authorizedUids,
      },
      !editingStudent
    );
    setShowForm(false);
    setStatusMsg(`Data siswa ${form.name} berhasil disimpan.`);
    onSelectStudent(id);
  };

  const handleExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const rows = await parseExcelFile(file);
      let imported = 0;
      for (const row of rows) {
        const nisn = String(row.NISN || row.nisn || '').trim();
        const name = String(row.Nama || row.Nama_Lengkap || row.name || '').trim();
        const classSection = String(row.Kelas || row.classSection || '9A').trim().toUpperCase();
        if (!nisn || !name || !CLASS_SECTIONS.includes(classSection)) continue;

        const id = sanitizeId(`stu_${classSection}_${nisn}`);
        await saveStudent(
          {
            id,
            nisn,
            name,
            grade: Number(classSection.charAt(0)) as 7 | 8 | 9,
            classSection,
            academicYear: String(row.Tahun_Ajaran || defaultAcademicYear),
            birthDate: String(row.Tanggal_Lahir || '2011-01-01'),
            gender: String(row.Jenis_Kelamin || 'L').toUpperCase().startsWith('P') ? 'P' : 'L',
            province: String(row.Provinsi || row.province || 'Jawa Barat').trim() || 'Jawa Barat',
            regencyCity: String(row.Kab_Kota || 'Kabupaten Cirebon'),
            district: String(row.Kecamatan || 'Gegesik'),
            schoolOrigin: String(row.Asal_Sekolah || 'SMPN 1 Gegesik'),
            careerGoal: String(row.Cita_Cita || ''),
            whatsappNumber: String(row.WhatsApp_Siswa || row.whatsappNumber || '').trim(),
            parentWhatsapp: String(row.WhatsApp_Ortu || row.parentWhatsapp || '').trim(),
            ownerUid: currentUid,
            authorizedUids: [currentUid],
          },
          true
        );
        imported++;
      }
      setStatusMsg(`Berhasil mengimpor ${imported} data siswa dari Excel.`);
    } catch (err: any) {
      setStatusMsg(`Gagal mengimpor Excel: ${err?.message || 'Format tidak valid'}`);
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-gradient-to-r from-[#5c111b] via-[#7c1d24] to-[#92400e] text-amber-50 border-2 border-amber-400/70 p-5 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-amber-50">Manajemen Data Siswa (Kelas 7A–9K)</h1>
          <p className="text-xs sm:text-sm text-amber-100/90 mt-0.5">
            Kelola profil siswa, kontak WhatsApp siswa/orang tua, pilih siswa aktif, atau impor massal melalui Excel (.xlsx).
          </p>
        </div>

        {canManageStudents && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={downloadStudentExcelTemplate}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#4a0e17] bg-amber-50 border border-amber-300 rounded-lg hover:bg-amber-100 whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              Unduh Template Excel
            </button>
            <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#065f46] to-[#047857] border border-emerald-300/60 rounded-lg hover:brightness-110 cursor-pointer whitespace-nowrap shrink-0">
              <Upload className="w-4 h-4" />
              Impor Excel
              <input type="file" accept=".xlsx,.xls,.csv" onChange={handleExcelImport} className="hidden" />
            </label>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-[#4a0e17] bg-gradient-to-r from-amber-300 to-amber-400 rounded-lg hover:brightness-105 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Tambah Siswa
            </button>
          </div>
        )}
      </div>

      {statusMsg && (
        <div className="p-3 rounded-lg bg-emerald-100 border border-emerald-400 text-xs font-medium text-emerald-950 flex items-center justify-between">
          <span>{statusMsg}</span>
          <button type="button" onClick={() => setStatusMsg(null)} className="font-semibold underline">
            Tutup
          </button>
        </div>
      )}

      <div className="bg-[#FFFDF7]/95 border-2 border-amber-300 rounded-xl p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between shadow-xs">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#7c1d24] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama siswa, NISN, kelas, atau kecamatan..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-amber-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-amber-100/80 border border-amber-300 rounded-lg">
            {(['ALL', 7, 8, 9] as const).map((g) => (
              <button
                key={String(g)}
                type="button"
                onClick={() => setGradeFilter(g)}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  gradeFilter === g
                    ? 'bg-gradient-to-r from-[#6b151b] to-[#9a3412] text-amber-50 shadow-xs'
                    : 'text-[#5c111b] hover:text-[#4a0e17]'
                }`}
              >
                {g === 'ALL' ? 'Semua Tingkat' : `Kelas ${g}`}
              </button>
            ))}
          </div>

          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="px-3 py-2 text-xs font-semibold border border-amber-300 rounded-lg bg-white text-[#4a0e17]"
          >
            <option value="ALL">Semua Rombel (7A–9K)</option>
            {CLASS_SECTIONS.map((cls) => (
              <option key={cls} value={cls}>
                Kelas {cls}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="bg-[#FFFDF7]/95 border-2 border-amber-300 rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead className="bg-gradient-to-r from-amber-100 via-orange-50 to-emerald-50 border-b border-amber-300 text-xs text-[#4a0e17]">
              <tr>
                <th className="py-3 px-4 font-bold">NISN</th>
                <th className="py-3 px-4 font-bold">Nama Lengkap</th>
                <th className="py-3 px-4 font-bold">Kelas</th>
                <th className="py-3 px-4 font-bold">Domisili</th>
                <th className="py-3 px-4 font-bold">WhatsApp Siswa / Ortu</th>
                <th className="py-3 px-4 font-bold">Cita-Cita Karier</th>
                <th className="py-3 px-4 font-bold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-amber-100 bg-white/85">
              {visibleStudents.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-sm text-stone-600">
                    Belum ada data siswa yang sesuai filter.
                  </td>
                </tr>
              ) : (
                visibleStudents.map((s) => {
                  const isActive = s.id === selectedStudentId;
                  const waStudentUrl = buildWhatsAppUrl(
                    s.whatsappNumber,
                    `Halo ${s.name} (${s.classSection}), kami dari tim pendamping SIPENA SMP ingin berkoordinasi mengenai rencana sekolah lanjutan Anda.`
                  );
                  const waParentUrl = buildWhatsAppUrl(
                    s.parentWhatsapp,
                    `Assalamu'alaikum Bapak/Ibu Orang Tua/Wali dari ${s.name} (${s.classSection}), kami dari SIPENA SMP ingin menyampaikan informasi pendampingan sekolah lanjutan.`
                  );
                  return (
                    <tr key={s.id} className={isActive ? 'bg-amber-100/60' : 'hover:bg-amber-50/70'}>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-stone-700">{s.nisn}</td>
                      <td className="py-3 px-4 font-semibold text-[#2d160c]">
                        <div>{s.name}</div>
                        <div className="text-xs font-normal text-stone-600">
                          {s.gender === 'L' ? 'Laki-laki' : 'Perempuan'} · Lahir {s.birthDate}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-[#6b151b]">{s.classSection}</td>
                      <td className="py-3 px-4 text-xs text-stone-700">
                        <div>Kec. {s.district}, {s.regencyCity}</div>
                        <div className="font-semibold text-[#7c1d24]">{s.province || 'Jawa Barat'}</div>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <div className="flex flex-col gap-1">
                          {waStudentUrl ? (
                            <a
                              href={waStudentUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[#065f46] font-semibold hover:underline"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              Siswa: {formatWhatsappDisplay(s.whatsappNumber)}
                            </a>
                          ) : (
                            <span className="text-stone-400">WA Siswa: belum diisi</span>
                          )}
                          {waParentUrl ? (
                            <a
                              href={waParentUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[#1e2952] font-semibold hover:underline"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              Ortu: {formatWhatsappDisplay(s.parentWhatsapp)}
                            </a>
                          ) : (
                            <span className="text-stone-400">WA Ortu: belum diisi</span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-stone-700 max-w-xs truncate">{s.careerGoal || '-'}</td>
                      <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onSelectStudent(s.id)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md ${
                            isActive
                              ? 'bg-gradient-to-r from-[#065f46] to-[#047857] text-white'
                              : 'bg-amber-100 text-[#4a0e17] hover:bg-amber-200'
                          }`}
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          {isActive ? 'Aktif' : 'Pilih'}
                        </button>
                        {canManageStudents && (
                          <button
                            type="button"
                            onClick={() => openEdit(s)}
                            className="px-2.5 py-1 text-xs font-semibold text-[#7c1d24] hover:underline"
                          >
                            Edit
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(s)}
                            className="p-1 text-rose-700 hover:text-rose-900 inline-flex items-center"
                            aria-label={`Hapus ${s.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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

      {showForm && (
        <div className="fixed inset-0 z-50 bg-[#2d160c]/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="bg-[#FFFDF7] border-2 border-amber-400 rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-xl"
          >
            <div className="sunda-ornament-bar" />
            <div className="p-6 space-y-4">
              <h3 className="text-lg font-bold text-[#4a0e17]">
                {editingStudent ? 'Edit Data Siswa' : 'Tambah Siswa Baru'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">NISN</label>
                  <input
                    required
                    value={form.nisn}
                    onChange={(e) => setForm({ ...form, nisn: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Kelas (7A–9K)</label>
                  <select
                    value={form.classSection}
                    onChange={(e) => setForm({ ...form, classSection: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white"
                  >
                    {CLASS_SECTIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Nama Lengkap</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Tanggal Lahir</label>
                  <input
                    type="date"
                    required
                    value={form.birthDate}
                    onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Jenis Kelamin</label>
                  <select
                    value={form.gender}
                    onChange={(e) => setForm({ ...form, gender: e.target.value as 'L' | 'P' })}
                    className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white"
                  >
                    <option value="L">Laki-laki</option>
                    <option value="P">Perempuan</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Provinsi Domisili (Kunci Wilayah Pilihan Sekolah)</label>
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
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Kecamatan</label>
                  <input
                    required
                    value={form.district}
                    onChange={(e) => setForm({ ...form, district: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Kabupaten / Kota</label>
                  <input
                    required
                    value={form.regencyCity}
                    onChange={(e) => setForm({ ...form, regencyCity: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">No. WhatsApp Siswa</label>
                  <input
                    value={form.whatsappNumber}
                    onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
                    placeholder="0812xxxx / 62812xxxx"
                    className="w-full px-3 py-2 text-sm font-mono border border-amber-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">No. WhatsApp Orang Tua / Wali</label>
                  <input
                    value={form.parentWhatsapp}
                    onChange={(e) => setForm({ ...form, parentWhatsapp: e.target.value })}
                    placeholder="0813xxxx / 62813xxxx"
                    className="w-full px-3 py-2 text-sm font-mono border border-amber-300 rounded-lg bg-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Cita-Cita / Rencana Karier</label>
                  <input
                    value={form.careerGoal}
                    onChange={(e) => setForm({ ...form, careerGoal: e.target.value })}
                    placeholder="Contoh: Teknik Informatika / SMAN 1 Palimanan"
                    className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-4 py-2 text-sm font-medium text-[#4a0e17] bg-amber-50 border border-amber-300 rounded-lg hover:bg-amber-100"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-amber-50 bg-gradient-to-r from-[#6b151b] to-[#9a3412] rounded-lg hover:brightness-110"
                >
                  Simpan Siswa
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Data Siswa?"
        description={`Anda akan menghapus data induk "${deleteTarget?.name || ''}" (${deleteTarget?.classSection || ''}) dari daftar aktif.`}
        confirmLabel="Hapus Siswa"
        tone="danger"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteStudentRecord(deleteTarget.id);
            setStatusMsg(`Data siswa ${deleteTarget.name} dihapus.`);
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};
