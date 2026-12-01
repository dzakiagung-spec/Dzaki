import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  RiasecAttempt,
  RiasecDimension,
  RiasecQuestion,
  RiasecScores,
  Student,
  UserRole,
} from '../types/sipena';
import { INITIAL_RIASEC_QUESTIONS, RIASEC_LABELS } from '../data/officialSeeds';
import { mapRiasecToTracks } from '../utils/calculations';
import {
  deleteRiasecQuestion,
  saveRiasecAttempt,
  saveRiasecQuestion,
  seedDefaultRiasecQuestions,
} from '../services/firestoreService';
import { RiasecRadarChart } from '../components/Charts';
import {
  AlertCircle,
  CheckCircle2,
  Compass,
  Database,
  Edit3,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
} from 'lucide-react';

interface RiasecPageProps {
  student: Student | null;
  questions: RiasecQuestion[];
  latestAttempt?: RiasecAttempt;
  activeRole: UserRole;
  currentUid: string;
}

const DIMENSIONS: RiasecDimension[] = ['R', 'I', 'A', 'S', 'E', 'C'];
const DEFAULT_SOURCE_REF = 'Adaptasi Holland RIASEC & O*NET Interest Profiler (42 Butir SMP)';

export const RiasecPage: React.FC<RiasecPageProps> = ({
  student,
  questions,
  latestAttempt,
  activeRole,
  currentUid,
}) => {
  const canEditBank = ['SUPER_ADMIN', 'ADMIN', 'GURU_BK'].includes(activeRole);
  const isUsingFallback = questions.length === 0;

  const bankQuestions = useMemo(() => {
    const source: RiasecQuestion[] = questions.length > 0 ? questions : INITIAL_RIASEC_QUESTIONS;
    return [...source].sort((a, b) => a.order - b.order);
  }, [questions]);

  const activeQuestions = useMemo(
    () => bankQuestions.filter((q) => q.isActive),
    [bankQuestions]
  );

  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [mode, setMode] = useState<'TEST' | 'BANK'>('TEST');
  const [dimFilter, setDimFilter] = useState<'ALL' | RiasecDimension>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingQ, setEditingQ] = useState<(Omit<RiasecQuestion, 'updatedAt'> & { isNew?: boolean }) | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const autoSeedAttemptedRef = useRef(false);

  useEffect(() => {
    if (!canEditBank || questions.length > 0 || autoSeedAttemptedRef.current) return;
    autoSeedAttemptedRef.current = true;
    setBusyAction(true);
    seedDefaultRiasecQuestions(false)
      .then(() => {
        setErrorMsg(null);
      })
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : 'Gagal menyinkronkan 42 butir RIASEC ke database.';
        setErrorMsg(`Bank instrumen tampil dari template lokal; sinkronisasi database gagal: ${msg}`);
      })
      .finally(() => {
        setBusyAction(false);
      });
  }, [canEditBank, questions.length]);

  const filteredBankQuestions = useMemo(() => {
    const qLower = searchQuery.trim().toLowerCase();
    return bankQuestions.filter((q) => {
      if (dimFilter !== 'ALL' && q.dimension !== dimFilter) return false;
      if (!qLower) return true;
      return (
        q.statement.toLowerCase().includes(qLower) ||
        q.sourceRef.toLowerCase().includes(qLower) ||
        String(q.order).includes(qLower) ||
        q.dimension.toLowerCase().includes(qLower)
      );
    });
  }, [bankQuestions, dimFilter, searchQuery]);

  const countByDimension = useMemo(() => {
    const counts: Record<RiasecDimension, number> = { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 };
    for (const q of bankQuestions) {
      if (counts[q.dimension] !== undefined) counts[q.dimension]++;
    }
    return counts;
  }, [bankQuestions]);

  const answeredCount = activeQuestions.filter((q) => Boolean(answers[q.id])).length;

  const handleQuickFill = (val: number) => {
    const next: Record<string, number> = {};
    for (const q of activeQuestions) next[q.id] = val;
    setAnswers(next);
  };

  const handleSubmitTest = async () => {
    if (!student) return;
    setBusyAction(true);
    setErrorMsg(null);
    try {
      const scores: RiasecScores = { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 };
      for (const q of activeQuestions) {
        scores[q.dimension] += Number(answers[q.id] || 3);
      }
      const mapped = mapRiasecToTracks(scores);
      const authUids = Array.from(new Set([...student.authorizedUids, currentUid]));

      await saveRiasecAttempt({
        id: `${student.id}_riasec`,
        studentId: student.id,
        scores,
        topCode: mapped.topCode,
        ipaIpsBahasa: mapped.ipaIpsBahasa,
        fourClusters: mapped.fourClusters,
        smkClusters: mapped.smkClusters,
        ownerUid: student.ownerUid,
        authorizedUids: authUids,
      });
      setStatusMsg(`Hasil tes Holland RIASEC (${mapped.topCode}) berhasil disimpan untuk ${student.name}.`);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan hasil tes RIASEC.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleOpenCreateModal = () => {
    const maxOrder = bankQuestions.reduce((m, item) => Math.max(m, item.order), 0);
    const chosenDim: RiasecDimension = dimFilter === 'ALL' ? 'R' : dimFilter;
    const newId = `${chosenDim.toLowerCase()}_${Date.now().toString().slice(-6)}`;
    setEditingQ({
      id: newId,
      order: Math.min(200, maxOrder + 1),
      dimension: chosenDim,
      statement: '',
      sourceRef: DEFAULT_SOURCE_REF,
      isActive: true,
      visibility: 'SCHOOL_PUBLIC',
      isNew: true,
    });
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingQ) return;
    if (editingQ.statement.trim().length < 3) {
      setErrorMsg('Pernyataan minimal 3 karakter.');
      return;
    }

    setBusyAction(true);
    setErrorMsg(null);
    try {
      if (isUsingFallback) {
        await seedDefaultRiasecQuestions(false);
      }
      await saveRiasecQuestion({
        id: editingQ.id,
        order: editingQ.order,
        dimension: editingQ.dimension,
        statement: editingQ.statement.trim(),
        sourceRef: editingQ.sourceRef.trim() || DEFAULT_SOURCE_REF,
        isActive: editingQ.isActive,
        visibility: 'SCHOOL_PUBLIC',
      });
      const savedOrder = editingQ.order;
      const wasNew = Boolean(editingQ.isNew);
      setEditingQ(null);
      setStatusMsg(
        wasNew
          ? `Butir pernyataan baru #${savedOrder} berhasil ditambahkan ke bank RIASEC.`
          : `Butir pernyataan #${savedOrder} berhasil diperbarui.`
      );
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan butir RIASEC.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleToggleActive = async (q: RiasecQuestion) => {
    setBusyAction(true);
    setErrorMsg(null);
    try {
      if (isUsingFallback) {
        await seedDefaultRiasecQuestions(false);
      }
      await saveRiasecQuestion({
        id: q.id,
        order: q.order,
        dimension: q.dimension,
        statement: q.statement,
        sourceRef: q.sourceRef,
        isActive: !q.isActive,
        visibility: 'SCHOOL_PUBLIC',
      });
      setStatusMsg(`Butir #${q.order} ${!q.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengubah status butir.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleDeleteQuestion = async (q: RiasecQuestion) => {
    setBusyAction(true);
    setErrorMsg(null);
    try {
      if (isUsingFallback) {
        await seedDefaultRiasecQuestions(false);
      }
      await deleteRiasecQuestion(q.id);
      setConfirmDeleteId(null);
      setStatusMsg(`Butir #${q.order} berhasil dihapus dari bank instrumen.`);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus butir RIASEC.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleSeedOrResetBank = async (replaceAll: boolean) => {
    setBusyAction(true);
    setErrorMsg(null);
    try {
      const count = await seedDefaultRiasecQuestions(replaceAll);
      setConfirmResetOpen(false);
      setStatusMsg(
        replaceAll
          ? `Bank instrumen berhasil direset ke ${count} butir standar Holland RIASEC.`
          : `${count} butir standar Holland RIASEC berhasil dimuat ke database.`
      );
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat 42 butir standar RIASEC.');
    } finally {
      setBusyAction(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-gradient-to-r from-[#1e2952] via-[#5c111b] to-[#92400e] text-amber-50 border-2 border-amber-400/70 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-amber-50">
            Tes Minat Karier Holland RIASEC ({activeQuestions.length} Butir Aktif)
          </h1>
          <p className="text-xs sm:text-sm text-amber-100/90 mt-0.5">
            7 pernyataan per dimensi (R, I, A, S, E, C) skala Likert 1–5 · Pemetaan IPA/IPS/Bahasa, 4 Rumpun Kurikulum Baru, dan SMK.
          </p>
        </div>

        {canEditBank && (
          <div className="flex items-center gap-1 p-1 bg-amber-950/60 border border-amber-400/50 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setMode('TEST')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                mode === 'TEST' ? 'bg-amber-300 text-[#4a0e17] shadow-xs' : 'text-amber-100 hover:text-white'
              }`}
            >
              Pengerjaan &amp; Hasil
            </button>
            <button
              type="button"
              onClick={() => setMode('BANK')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                mode === 'BANK' ? 'bg-amber-300 text-[#4a0e17] shadow-xs' : 'text-amber-100 hover:text-white'
              }`}
            >
              Kelola {bankQuestions.length} Butir
            </button>
          </div>
        )}
      </div>

      {statusMsg && (
        <div className="p-3 rounded-lg bg-emerald-100 border border-emerald-400 text-xs font-medium text-emerald-950 flex items-center justify-between gap-3">
          <span>{statusMsg}</span>
          <button type="button" onClick={() => setStatusMsg(null)} className="font-semibold underline shrink-0">
            Tutup
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-lg bg-rose-100 border border-rose-400 text-xs font-medium text-rose-950 flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {errorMsg}
          </span>
          <button type="button" onClick={() => setErrorMsg(null)} className="font-semibold underline shrink-0">
            Tutup
          </button>
        </div>
      )}

      {mode === 'BANK' && canEditBank ? (
        <div className="bg-[#FFFDF7]/95 border-2 border-amber-300 rounded-xl p-6 space-y-5 shadow-xs">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-4 border-b border-amber-200">
            <div>
              <h2 className="text-base font-bold text-[#4a0e17]">
                Bank Instrumen RIASEC (Dapat Diedit Admin / Guru BK)
              </h2>
              <p className="text-xs text-stone-600 mt-0.5">
                Total <strong>{bankQuestions.length} butir</strong> ({activeQuestions.length} aktif) ·{' '}
                {isUsingFallback ? (
                  <span className="text-amber-800 font-semibold">
                    Menampilkan template standar 42 butir (siap disinkronkan ke database)
                  </span>
                ) : (
                  <span className="text-emerald-800 font-semibold">Tersinkron dengan database sekolah</span>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isUsingFallback && (
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => handleSeedOrResetBank(false)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#065f46] to-[#047857] rounded-lg hover:brightness-110 disabled:opacity-50"
                >
                  <Database className="w-3.5 h-3.5" />
                  Simpan 42 Butir ke Database
                </button>
              )}
              <button
                type="button"
                disabled={busyAction}
                onClick={handleOpenCreateModal}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-amber-50 bg-gradient-to-r from-[#6b151b] to-[#9a3412] rounded-lg hover:brightness-110 disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Butir Baru
              </button>
              <button
                type="button"
                disabled={busyAction}
                onClick={() => setConfirmResetOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#4a0e17] bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded-lg disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset 42 Butir Standar
              </button>
            </div>
          </div>

          {confirmResetOpen && (
            <div className="p-4 rounded-lg bg-amber-50 border-2 border-amber-400 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="text-xs text-[#4a0e17]">
                <strong>Konfirmasi Reset Bank Instrumen:</strong> Semua butir akan dikembalikan ke 42 pernyataan standar Holland RIASEC SMP (7 per dimensi). Lanjutkan?
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmResetOpen(false)}
                  className="px-3 py-1.5 text-xs font-medium text-[#4a0e17] bg-white border border-amber-300 rounded-md"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => handleSeedOrResetBank(true)}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-[#7c1d24] rounded-md hover:brightness-110 disabled:opacity-50"
                >
                  Ya, Reset 42 Butir
                </button>
              </div>
            </div>
          )}

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setDimFilter('ALL')}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-md border transition-colors ${
                  dimFilter === 'ALL'
                    ? 'bg-[#6b151b] text-amber-50 border-[#6b151b]'
                    : 'bg-white text-[#4a0e17] border-amber-300 hover:bg-amber-50'
                }`}
              >
                Semua ({bankQuestions.length})
              </button>
              {DIMENSIONS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDimFilter(d)}
                  className={`px-2.5 py-1.5 text-xs font-semibold rounded-md border transition-colors ${
                    dimFilter === d
                      ? 'bg-[#6b151b] text-amber-50 border-[#6b151b]'
                      : 'bg-white text-[#4a0e17] border-amber-300 hover:bg-amber-50'
                  }`}
                >
                  {d} · {RIASEC_LABELS[d].name} ({countByDimension[d]})
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-64">
              <Search className="w-3.5 h-3.5 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nomor atau pernyataan..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-amber-300 rounded-lg bg-white text-[#2d160c]"
              />
            </div>
          </div>

          <div className="divide-y divide-amber-100 border border-amber-200 rounded-lg bg-white overflow-hidden">
            {filteredBankQuestions.length === 0 ? (
              <div className="py-10 text-center text-xs text-stone-600">
                Tidak ada butir pernyataan yang cocok dengan filter pencarian.
              </div>
            ) : (
              filteredBankQuestions.map((q) => (
                <div
                  key={q.id}
                  className={`p-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${
                    !q.isActive ? 'bg-stone-50/80 opacity-75' : ''
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-stone-600">
                      <span className="font-mono font-bold px-2 py-0.5 rounded bg-[#1e2952] text-amber-100">
                        #{q.order}
                      </span>
                      <span className="font-bold text-[#6b151b]">
                        Dimensi {q.dimension} ({RIASEC_LABELS[q.dimension].name})
                      </span>
                      <span
                        className={`font-semibold px-1.5 py-0.5 rounded text-[11px] ${
                          q.isActive
                            ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                            : 'bg-stone-200 text-stone-700 border border-stone-300'
                        }`}
                      >
                        {q.isActive ? 'Aktif' : 'Nonaktif'}
                      </span>
                      <span className="text-stone-500 truncate">{q.sourceRef}</span>
                    </div>
                    <div className="text-sm text-[#2d160c] font-medium">{q.statement}</div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() => handleToggleActive(q)}
                      className="px-2.5 py-1 text-xs font-medium text-[#4a0e17] bg-white hover:bg-amber-50 border border-amber-300 rounded-md"
                    >
                      {q.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() => setEditingQ({ ...q, isNew: false })}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#6b151b] bg-amber-100 hover:bg-amber-200 rounded-md"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Ubah
                    </button>
                    {confirmDeleteId === q.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() => handleDeleteQuestion(q)}
                          className="px-2 py-1 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded-md"
                        >
                          Hapus?
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 text-xs font-medium text-stone-700 bg-stone-100 rounded-md"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() => setConfirmDeleteId(q.id)}
                        title="Hapus butir"
                        className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-4">
            <div className="sunda-kawung-surface border-2 border-amber-300 rounded-xl p-6 space-y-4 shadow-xs">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#4a0e17]">
                  Profil RIASEC {student ? `— ${student.name}` : ''}
                </h2>
                <span className="font-mono font-bold text-lg text-[#6b151b]">
                  {latestAttempt?.topCode || '-'}
                </span>
              </div>

              {latestAttempt ? (
                <>
                  <RiasecRadarChart scores={latestAttempt.scores} />
                  <div className="space-y-2.5 pt-2 border-t border-amber-200 text-xs">
                    <div>
                      <span className="text-stone-600">Pemetaan Klasik (IPA/IPS/Bahasa):</span>{' '}
                      <strong className="text-[#4a0e17]">{latestAttempt.ipaIpsBahasa}</strong>
                    </div>
                    <div>
                      <span className="text-stone-600">Rumpun Kurikulum Baru (2 Teratas):</span>{' '}
                      <strong className="text-[#065f46]">{latestAttempt.fourClusters.join(' · ')}</strong>
                    </div>
                    <div>
                      <span className="text-stone-600">Rumpun SMK Direkomendasikan:</span>{' '}
                      <strong className="text-[#1e2952]">{latestAttempt.smkClusters.join(' · ')}</strong>
                    </div>
                  </div>
                </>
              ) : (
                <div className="py-10 text-center text-sm text-stone-600 border border-dashed border-amber-300 rounded-lg bg-amber-50/50">
                  Siswa belum memiliki hasil tes RIASEC. Silakan isi kuesioner di sebelah kanan.
                </div>
              )}
            </div>

            <div className="bg-[#FFFDF7]/95 border-2 border-amber-300 rounded-xl p-5 space-y-2 shadow-xs">
              <h3 className="text-sm font-bold text-[#4a0e17]">Penjelasan 6 Dimensi Holland</h3>
              <div className="space-y-2 text-xs text-stone-700">
                {DIMENSIONS.map((k) => (
                  <div key={k}>
                    <strong className="text-[#6b151b]">
                      {k} — {RIASEC_LABELS[k].name} ({RIASEC_LABELS[k].indo}):
                    </strong>{' '}
                    {RIASEC_LABELS[k].summary}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-[#FFFDF7]/95 border-2 border-amber-300 rounded-xl p-6 space-y-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-amber-200">
              <div className="flex items-center gap-2">
                <Compass className="w-5 h-5 text-[#7c1d24]" />
                <div>
                  <h2 className="text-base font-bold text-[#4a0e17]">Kuesioner Minat Karier</h2>
                  <p className="text-xs text-stone-600">
                    Terjawab {answeredCount} dari {activeQuestions.length} butir (1 = Sangat Tidak Sesuai, 5 = Sangat Sesuai)
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleQuickFill(3)}
                  className="px-2.5 py-1.5 text-xs font-medium text-[#4a0e17] bg-amber-50 border border-amber-300 rounded-md hover:bg-amber-100"
                >
                  Isi Netral (3)
                </button>
                <button
                  type="button"
                  disabled={!student || busyAction || activeQuestions.length === 0}
                  onClick={handleSubmitTest}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#065f46] to-[#047857] rounded-lg hover:brightness-110 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Hitung &amp; Simpan Hasil
                </button>
              </div>
            </div>

            {!student ? (
              <p className="text-sm text-stone-600 py-8 text-center">
                Pilih siswa terlebih dahulu untuk mengisi dan menyimpan tes RIASEC.
              </p>
            ) : (
              <div className="space-y-4 max-h-[640px] overflow-y-auto pr-2">
                {activeQuestions.map((q) => {
                  const val = answers[q.id] || 0;
                  return (
                    <div key={q.id} className="p-3.5 rounded-lg bg-amber-50/40 border border-amber-200 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm text-[#2d160c] font-medium">
                          {q.order}. {q.statement}
                        </p>
                        <span className="text-xs font-mono font-bold text-[#7c1d24] shrink-0">{q.dimension}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {[1, 2, 3, 4, 5].map((score) => (
                          <button
                            key={score}
                            type="button"
                            onClick={() => setAnswers({ ...answers, [q.id]: score })}
                            className={`flex-1 py-1.5 text-xs font-mono font-bold rounded-md border transition-colors ${
                              val === score
                                ? 'bg-gradient-to-r from-[#6b151b] to-[#9a3412] text-amber-50 border-[#6b151b]'
                                : 'bg-white text-[#4a0e17] border-amber-300 hover:bg-amber-100'
                            }`}
                          >
                            {score}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {editingQ && (
        <div className="fixed inset-0 z-50 bg-[#2d160c]/60 flex items-center justify-center p-4">
          <form onSubmit={handleSaveQuestion} className="bg-[#FFFDF7] rounded-xl border-2 border-amber-400 w-full max-w-lg overflow-hidden shadow-xl">
            <div className="sunda-ornament-bar" />
            <div className="p-6 space-y-4">
              <h3 className="text-base font-bold text-[#4a0e17]">
                {editingQ.isNew ? 'Tambah Butir Instrumen RIASEC' : `Edit Butir RIASEC #${editingQ.order}`}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Nomor Urut (1–200)</label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    required
                    value={editingQ.order}
                    onChange={(e) => setEditingQ({ ...editingQ, order: Number(e.target.value) || 1 })}
                    className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Dimensi</label>
                  <select
                    value={editingQ.dimension}
                    onChange={(e) => setEditingQ({ ...editingQ, dimension: e.target.value as RiasecDimension })}
                    className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white"
                  >
                    {DIMENSIONS.map((k) => (
                      <option key={k} value={k}>
                        {k} — {RIASEC_LABELS[k].name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-[#4a0e17]">Pernyataan</label>
                  <span className="text-[11px] text-stone-500">{editingQ.statement.length}/300</span>
                </div>
                <textarea
                  rows={3}
                  required
                  minLength={3}
                  maxLength={300}
                  value={editingQ.statement}
                  onChange={(e) => setEditingQ({ ...editingQ, statement: e.target.value })}
                  placeholder="Tuliskan pernyataan minat atau aktivitas siswa SMP..."
                  className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Referensi Sumber</label>
                <input
                  required
                  minLength={2}
                  maxLength={120}
                  value={editingQ.sourceRef}
                  onChange={(e) => setEditingQ({ ...editingQ, sourceRef: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-[#4a0e17] cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingQ.isActive}
                  onChange={(e) => setEditingQ({ ...editingQ, isActive: e.target.checked })}
                  className="rounded border-amber-400"
                />
                Tampilkan butir ini dalam kuesioner aktif siswa
              </label>

              <div className="flex justify-end gap-2 pt-2 border-t border-amber-200">
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => setEditingQ(null)}
                  className="px-4 py-2 text-xs font-medium text-[#4a0e17] bg-amber-50 border border-amber-300 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busyAction}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-amber-50 bg-gradient-to-r from-[#6b151b] to-[#9a3412] rounded-lg disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  {busyAction ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
