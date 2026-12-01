import React, { useEffect, useState } from 'react';
import { SocialProfile, SpmbSettings, Student } from '../types/sipena';
import { evaluateSocialEligibility } from '../utils/calculations';
import { saveSocialProfile } from '../services/firestoreService';
import { AlertTriangle, CheckCircle2, HeartHandshake, Save } from 'lucide-react';

interface DesilPageProps {
  student: Student | null;
  social?: SocialProfile;
  currentUid: string;
  spmbSettings?: SpmbSettings;
}

export const DesilPage: React.FC<DesilPageProps> = ({ student, social, currentUid, spmbSettings }) => {
  const [desilDtsen, setDesilDtsen] = useState(0);
  const [pkhStatus, setPkhStatus] = useState(false);
  const [sembakoStatus, setSembakoStatus] = useState(false);
  const [pbiJkStatus, setPbiJkStatus] = useState(false);
  const [kipPipStatus, setKipPipStatus] = useState(false);
  const [mbkType, setMbkType] = useState<'NONE' | 'DISABILITAS' | 'CIBI'>('NONE');
  const [cibiIqScore, setCibiIqScore] = useState(0);
  const [cibiAssessmentMode, setCibiAssessmentMode] = useState<'NONE' | 'OFFLINE_PSYCHOLOGIST' | 'ONLINE'>('NONE');
  const [notes, setNotes] = useState('');
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  useEffect(() => {
    if (social) {
      setDesilDtsen(social.desilDtsen);
      setPkhStatus(social.pkhStatus);
      setSembakoStatus(social.sembakoStatus);
      setPbiJkStatus(social.pbiJkStatus);
      setKipPipStatus(social.kipPipStatus);
      setMbkType(social.mbkType);
      setCibiIqScore(social.cibiIqScore || 0);
      setCibiAssessmentMode(social.cibiAssessmentMode || 'NONE');
      setNotes(social.notes || '');
    } else {
      setDesilDtsen(0);
      setPkhStatus(false);
      setSembakoStatus(false);
      setPbiJkStatus(false);
      setKipPipStatus(false);
      setMbkType('NONE');
      setCibiIqScore(0);
      setCibiAssessmentMode('NONE');
      setNotes('');
    }
  }, [student?.id, social]);

  if (!student) {
    return (
      <div className="sunda-kawung-surface border-2 border-amber-300 rounded-xl p-8 text-center text-sm text-[#4a0e17]">
        Pilih siswa terlebih dahulu untuk melihat dan memperbarui data Desil DTSEN serta bantuan pendidikan.
      </div>
    );
  }

  const evalResult = evaluateSocialEligibility({
    studentId: student.id,
    desilDtsen,
    pkhStatus,
    sembakoStatus,
    pbiJkStatus,
    kipPipStatus,
    mbkType,
    cibiIqScore,
    cibiAssessmentMode,
    ownerUid: student.ownerUid,
    authorizedUids: student.authorizedUids,
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const authUids = Array.from(new Set([...student.authorizedUids, currentUid]));
    await saveSocialProfile({
      studentId: student.id,
      desilDtsen: Number(desilDtsen),
      pkhStatus,
      sembakoStatus,
      pbiJkStatus,
      kipPipStatus,
      mbkType,
      cibiIqScore: Number(cibiIqScore),
      cibiAssessmentMode,
      notes: notes.trim(),
      ownerUid: student.ownerUid,
      authorizedUids: authUids,
    });
    setSaveMsg(`Profil Desil DTSEN & Afirmasi untuk ${student.name} berhasil disimpan.`);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-gradient-to-r from-[#92400e] via-[#6b151b] to-[#065f46] text-amber-50 border-2 border-amber-400/70 p-5 shadow-sm">
        <h1 className="text-xl sm:text-2xl font-bold text-amber-50">Informasi Desil DTSEN, Bantuan Pendidikan &amp; Afirmasi</h1>
        <p className="text-xs sm:text-sm text-amber-100/90 mt-0.5">
          Siswa: <strong className="text-amber-200">{student.name}</strong> ({student.classSection}) · Mengacu {spmbSettings?.referenceDocument || 'Kepgub Jabar 420/Kep.207-Disdik/2026'} (Kuota Afirmasi 30%: KETM min. 20% + MBK).
        </p>
      </div>

      {saveMsg && (
        <div className="p-3 rounded-lg bg-emerald-100 border border-emerald-400 text-xs font-medium text-emerald-950">{saveMsg}</div>
      )}

      <div className="p-4 rounded-xl bg-gradient-to-r from-amber-100 via-orange-50 to-amber-100 border-2 border-amber-400 flex items-start gap-3 text-xs text-amber-950 shadow-xs">
        <AlertTriangle className="w-5 h-5 text-[#7c1d24] shrink-0 mt-0.5" />
        <div className="space-y-1">
          <div className="font-bold text-[#4a0e17]">Ketentuan Resmi Verifikasi Afirmasi SPMB Jabar 2026</div>
          <p>
            <strong>SKTM (Surat Keterangan Tidak Mampu) TIDAK BERLAKU.</strong> Jalur KETM wajib menggunakan data terintegrasi DTSEN: PKH &amp; Sembako (<strong>Desil 1–4</strong>), PBI-JK &amp; Kemensos Atensi (<strong>Desil 1–5</strong>), atau KIP/PIP terverifikasi pada Dapodik &amp; <code>pip.kemdikdasmen.go.id</code> (NISN + NIK). Desil 1 diprioritaskan untuk <strong>Penempatan Langsung hingga 25% kuota sekolah</strong>.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleSave} className="lg:col-span-7 bg-[#FFFDF7]/95 border-2 border-amber-300 rounded-xl p-6 space-y-5 shadow-xs">
          <div className="flex items-center gap-2">
            <HeartHandshake className="w-5 h-5 text-[#7c1d24]" />
            <h2 className="text-base font-bold text-[#4a0e17]">Status Desil DTSEN &amp; Bantuan Sosial</h2>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4a0e17] mb-1">
              Peringkat Desil DTSEN (0 = Belum Terdaftar, 1 = Sangat Rentan s/d 10)
            </label>
            <select
              value={desilDtsen}
              onChange={(e) => setDesilDtsen(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white"
            >
              <option value={0}>0 — Belum / Tidak Terdaftar di DTSEN</option>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((d) => (
                <option key={d} value={d}>
                  Desil {d}{' '}
                  {d === 1
                    ? '(Prioritas Penempatan Langsung KETM)'
                    : d <= 4
                      ? '(Memenuhi PKH / Sembako / KETM)'
                      : d === 5
                        ? '(Memenuhi PBI-JK / Atensi / KETM)'
                        : '(Reguler Non-KETM)'}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="flex items-center gap-2.5 p-3 rounded-lg bg-amber-50/50 border border-amber-200 cursor-pointer">
              <input type="checkbox" checked={pkhStatus} onChange={(e) => setPkhStatus(e.target.checked)} />
              <span>Peserta Program Keluarga Harapan (PKH)</span>
            </label>
            <label className="flex items-center gap-2.5 p-3 rounded-lg bg-amber-50/50 border border-amber-200 cursor-pointer">
              <input type="checkbox" checked={sembakoStatus} onChange={(e) => setSembakoStatus(e.target.checked)} />
              <span>Penerima Bantuan Pangan / Sembako</span>
            </label>
            <label className="flex items-center gap-2.5 p-3 rounded-lg bg-amber-50/50 border border-amber-200 cursor-pointer">
              <input type="checkbox" checked={pbiJkStatus} onChange={(e) => setPbiJkStatus(e.target.checked)} />
              <span>Peserta PBI-JK / BPJS PBI</span>
            </label>
            <label className="flex items-center gap-2.5 p-3 rounded-lg bg-amber-50/50 border border-amber-200 cursor-pointer">
              <input type="checkbox" checked={kipPipStatus} onChange={(e) => setKipPipStatus(e.target.checked)} />
              <span>Penerima KIP / PIP (Dapodik &amp; Kemendikdasmen)</span>
            </label>
          </div>

          <div className="border-t border-amber-200 pt-4 space-y-3">
            <h3 className="text-sm font-bold text-[#4a0e17]">Murid Berkebutuhan Khusus (MBK: Disabilitas / CIBI)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Kategori MBK</label>
                <select
                  value={mbkType}
                  onChange={(e) => setMbkType(e.target.value as 'NONE' | 'DISABILITAS' | 'CIBI')}
                  className="w-full px-3 py-2 text-xs border border-amber-300 rounded-lg bg-white"
                >
                  <option value="NONE">Bukan MBK</option>
                  <option value="DISABILITAS">Penyandang Disabilitas</option>
                  <option value="CIBI">Cerdas Istimewa Bakat Istimewa (CIBI)</option>
                </select>
              </div>
              {mbkType === 'CIBI' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Skor IQ (Skala Wechsler)</label>
                    <input
                      type="number"
                      min={0}
                      max={200}
                      value={cibiIqScore}
                      onChange={(e) => setCibiIqScore(Number(e.target.value))}
                      className="w-full px-3 py-2 text-xs font-mono border border-amber-300 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Metode Diagnosis Psikolog</label>
                    <select
                      value={cibiAssessmentMode}
                      onChange={(e) => setCibiAssessmentMode(e.target.value as any)}
                      className="w-full px-3 py-2 text-xs border border-amber-300 rounded-lg bg-white"
                    >
                      <option value="NONE">Belum Ada</option>
                      <option value="OFFLINE_PSYCHOLOGIST">Luring Psikolog HIMPSI / PT Terakreditasi (Sah)</option>
                      <option value="ONLINE">Tes Daring / Online (Tidak Berlaku)</option>
                    </select>
                  </div>
                </>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Catatan Verifikasi &amp; Bantuan Pendidikan</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white"
            />
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-amber-50 bg-gradient-to-r from-[#6b151b] to-[#9a3412] rounded-lg hover:brightness-110"
          >
            <Save className="w-4 h-4" />
            Simpan Profil Sosial &amp; Desil
          </button>
        </form>

        <div className="lg:col-span-5 space-y-4">
          <div className="sunda-kawung-surface border-2 border-amber-300 rounded-xl p-6 space-y-4 shadow-xs">
            <h2 className="text-base font-bold text-[#4a0e17]">Hasil Analisis Kelayakan Jalur Afirmasi</h2>
            <div className="space-y-2.5">
              {evalResult.labels.map((lbl, idx) => (
                <div key={idx} className="flex items-start gap-2 text-sm text-[#2d160c]">
                  <CheckCircle2 className="w-4 h-4 text-[#065f46] shrink-0 mt-0.5" />
                  <span>{lbl}</span>
                </div>
              ))}
              {evalResult.warnings.map((w, idx) => (
                <div key={idx} className="flex items-start gap-2 text-xs text-rose-900 bg-rose-100/80 border border-rose-300 p-3 rounded-lg">
                  <AlertTriangle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
                  <span>{w}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-gradient-to-br from-[#065f46] to-[#047857] text-emerald-50 border border-emerald-300/60 rounded-xl p-6 space-y-2.5 text-xs shadow-xs">
            <h3 className="text-sm font-bold text-amber-200">Panduan Bantuan Pendidikan Lanjutan</h3>
            <p>• <strong className="text-white">PIP / KIP Sekolah Menengah:</strong> Siswa penerima PIP SMP (Desil 1–4 atau terdaftar DTKS/DTSEN) dapat melanjutkan pengusulan PIP di SMA/SMK/MA tujuan melalui Dapodik.</p>
            <p>• <strong className="text-white">Pembebasan Biaya &amp; Seragam Jabar:</strong> Jalur KETM pada SMA/SMK Negeri memprioritaskan bebas pungutan komite serta bantuan perlengkapan daerah sesuai kebijakan Pemprov Jabar.</p>
            <p>• <strong className="text-white">KIP-Kuliah (Rencana Jangka Panjang):</strong> Data Desil 1–4 dan prestasi akademik dari SIPENA menjadi bekal persiapan KIP-Kuliah setelah lulus SMA/SMK/MA.</p>
          </div>
        </div>
      </div>
    </div>
  );
};
