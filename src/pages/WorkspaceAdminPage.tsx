import React, { useEffect, useState } from 'react';
import {
  AcademicRapor,
  AcademicTka,
  RiasecAttempt,
  School,
  SocialProfile,
  Student,
  StudentLocation,
  SyncLog,
  UserProfile,
  UserRole,
} from '../types/sipena';
import { CLASS_SECTIONS } from '../data/officialSeeds';
import { getCachedWorkspaceToken, signInWithGoogleWorkspace } from '../lib/firebase';
import {
  listUsersForSuperAdmin,
  logWorkspaceSync,
  syncAuthorizedUidsForUsers,
  updateUserRoleAndScope,
} from '../services/firestoreService';
import {
  listWorkspaceDriveFiles,
  syncToGoogleSheets,
  uploadFileToGoogleDrive,
} from '../services/workspaceService';
import { buildSheetsPayload, exportWorkbookXlsx } from '../services/exportService';
import {
  exportFullAppBackup,
  parseAndValidateBackupFile,
  restoreFullAppBackup,
  SipenaBackupArchiveV1,
} from '../services/migrationService';
import { BOOTSTRAPPED_SUPER_ADMIN_EMAIL } from '../lib/firebase';
import { ConfirmModal } from '../components/ConfirmModal';
import {
  CheckCircle2,
  DatabaseBackup,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FolderUp,
  Info,
  RefreshCw,
  ShieldCheck,
  Upload,
  Users,
} from 'lucide-react';

interface WorkspaceAdminPageProps {
  currentUser: UserProfile;
  activeRole: UserRole;
  students: Student[];
  rapors: AcademicRapor[];
  tkas: AcademicTka[];
  riasecAttempts: RiasecAttempt[];
  locations: StudentLocation[];
  socials: SocialProfile[];
  schools: School[];
  syncLogs: SyncLog[];
  defaultAcademicYear?: string;
}

export const WorkspaceAdminPage: React.FC<WorkspaceAdminPageProps> = ({
  currentUser,
  activeRole,
  students,
  rapors,
  tkas,
  riasecAttempts,
  locations,
  socials,
  schools,
  syncLogs,
  defaultAcademicYear = '2026/2027',
}) => {
  const [hasWorkspaceToken, setHasWorkspaceToken] = useState(Boolean(getCachedWorkspaceToken()));
  const [spreadsheetIdInput, setSpreadsheetIdInput] = useState('');
  const [sheetTitle, setSheetTitle] = useState(`Rekapitulasi SIPENA SMP ${defaultAcademicYear}`);
  const [lastSheetUrl, setLastSheetUrl] = useState<string | null>(null);
  const [confirmSheetsOpen, setConfirmSheetsOpen] = useState(false);

  const [driveClassSection, setDriveClassSection] = useState('9A');
  const [driveAcademicYear, setDriveAcademicYear] = useState(defaultAcademicYear);
  const [driveStudentFolder, setDriveStudentFolder] = useState('');
  const [pendingUploadFile, setPendingUploadFile] = useState<{
    name: string;
    mimeType: string;
    base64: string;
  } | null>(null);
  const [confirmDriveOpen, setConfirmDriveOpen] = useState(false);
  const [driveFiles, setDriveFiles] = useState<
    Array<{ id: string; name: string; mimeType: string; webViewLink?: string; createdTime?: string }>
  >([]);

  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [userDrafts, setUserDrafts] = useState<
    Record<
      string,
      {
        role: UserRole;
        assignedClasses: string;
        linkedStudentIds: string;
        whatsappNumber: string;
        isActive: boolean;
      }
    >
  >({});
  const [loadingAction, setLoadingAction] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [includeCounselingBackup, setIncludeCounselingBackup] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<{
    fileName: string;
    archive: SipenaBackupArchiveV1;
    summary: {
      exportedAt: string;
      sourceProjectId: string;
      exportedByEmail: string;
      totalDocs: number;
      counts: Record<string, number>;
    };
  } | null>(null);

  const isSuperAdmin = currentUser.role === 'SUPER_ADMIN';
  const isAdminOrSuper = currentUser.role === 'SUPER_ADMIN' || currentUser.role === 'ADMIN';
  const isBootstrappedSuperAdmin =
    currentUser.email.toLowerCase() === BOOTSTRAPPED_SUPER_ADMIN_EMAIL.toLowerCase();
  const canManageSync = ['SUPER_ADMIN', 'ADMIN', 'GURU_BK'].includes(activeRole);

  const refreshDriveFiles = async () => {
    if (!getCachedWorkspaceToken()) return;
    const files = await listWorkspaceDriveFiles();
    setDriveFiles(files);
  };

  const loadUsers = async () => {
    if (!isSuperAdmin) return;
    try {
      const list = await listUsersForSuperAdmin();
      setUsersList(list);
      const drafts: Record<
        string,
        {
          role: UserRole;
          assignedClasses: string;
          linkedStudentIds: string;
          whatsappNumber: string;
          isActive: boolean;
        }
      > = {};
      for (const u of list) {
        drafts[u.uid] = {
          role: u.role,
          assignedClasses: (u.assignedClasses || []).join(', '),
          linkedStudentIds: (u.linkedStudentIds || []).join(', '),
          whatsappNumber: u.whatsappNumber || '',
          isActive: u.isActive,
        };
      }
      setUserDrafts(drafts);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal memuat daftar pengguna RBAC.');
    }
  };

  useEffect(() => {
    if (hasWorkspaceToken) {
      refreshDriveFiles();
    }
    if (isSuperAdmin) {
      loadUsers();
    }
  }, [hasWorkspaceToken, isSuperAdmin]);

  const handleReconnectWorkspace = async () => {
    setErrorMsg(null);
    try {
      const res = await signInWithGoogleWorkspace();
      const connected = Boolean(res.workspaceToken);
      setHasWorkspaceToken(connected);
      if (connected) {
        setStatusMsg('Token Google Drive & Google Sheets aktif pada sesi ini.');
        await refreshDriveFiles();
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal menghubungkan izin Google Workspace.');
    }
  };

  const handleConfirmedSheetsSync = async () => {
    setLoadingAction(true);
    setErrorMsg(null);
    try {
      const rows = buildSheetsPayload({
        students,
        rapors,
        tkas,
        riasecAttempts,
        locations,
        socials,
        schools,
      });
      const result = await syncToGoogleSheets({
        spreadsheetId: spreadsheetIdInput.trim() || undefined,
        title: sheetTitle.trim() || 'Rekapitulasi SIPENA SMP',
        rows,
      });
      setSpreadsheetIdInput(result.spreadsheetId);
      setLastSheetUrl(result.spreadsheetUrl);
      await logWorkspaceSync({
        id: `sync_sheets_${Date.now()}`,
        targetType: 'GOOGLE_SHEETS',
        status: 'SUCCESS',
        detail: `Sinkron ${result.totalRows} baris ke ${result.syncedTabs.join(', ')} (${result.spreadsheetId})`,
        triggeredByUid: currentUser.uid,
      });
      setStatusMsg(`Sinkronisasi Google Sheets berhasil (${result.totalRows} baris diperbarui).`);
      setConfirmSheetsOpen(false);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal menyinkronkan Google Sheets.');
      await logWorkspaceSync({
        id: `sync_sheets_err_${Date.now()}`,
        targetType: 'GOOGLE_SHEETS',
        status: 'FAILED',
        detail: String(err?.message || 'Sheets sync failed').slice(0, 220),
        triggeredByUid: currentUser.uid,
      }).catch(() => undefined);
    } finally {
      setLoadingAction(false);
    }
  };

  const handleSelectDriveFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      setErrorMsg('Ukuran file maksimal 6 MB per unggahan.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      setPendingUploadFile({
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        base64,
      });
      setConfirmDriveOpen(true);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleConfirmedDriveUpload = async () => {
    if (!pendingUploadFile) return;
    setLoadingAction(true);
    setErrorMsg(null);
    try {
      const uploaded = await uploadFileToGoogleDrive({
        fileName: pendingUploadFile.name,
        mimeType: pendingUploadFile.mimeType,
        base64Content: pendingUploadFile.base64,
        academicYear: driveAcademicYear,
        classSection: driveClassSection,
        studentFolderName: driveStudentFolder.trim() || undefined,
      });
      await logWorkspaceSync({
        id: `sync_drive_${Date.now()}`,
        targetType: 'GOOGLE_DRIVE',
        status: 'SUCCESS',
        detail: `Unggah "${uploaded.fileName}" ke folder ${driveAcademicYear}/${driveClassSection}`,
        triggeredByUid: currentUser.uid,
      });
      setStatusMsg(`File "${uploaded.fileName}" berhasil disimpan di Google Drive.`);
      setConfirmDriveOpen(false);
      setPendingUploadFile(null);
      await refreshDriveFiles();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal mengunggah file ke Google Drive.');
    } finally {
      setLoadingAction(false);
    }
  };

  const handleSaveUserRbac = async (u: UserProfile) => {
    const draft = userDrafts[u.uid];
    if (!draft) return;
    setLoadingAction(true);
    setErrorMsg(null);
    try {
      const assignedClasses = draft.assignedClasses
        .split(',')
        .map((c) => c.trim().toUpperCase())
        .filter((c) => CLASS_SECTIONS.includes(c) || c.length >= 2);
      const linkedStudentIds = draft.linkedStudentIds
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const whatsappNumber = draft.whatsappNumber.trim();

      await updateUserRoleAndScope(
        u.uid,
        {
          role: draft.role,
          assignedClasses,
          linkedStudentIds,
          whatsappNumber,
          isActive: draft.isActive,
        },
        u.displayName
      );
      const updatedUsers = usersList.map((item) =>
        item.uid === u.uid
          ? {
              ...item,
              role: draft.role,
              assignedClasses,
              linkedStudentIds,
              whatsappNumber,
              isActive: draft.isActive,
            }
          : item
      );
      setUsersList(updatedUsers);
      const syncedDocs = await syncAuthorizedUidsForUsers(updatedUsers, students);
      setStatusMsg(
        `Peran & WhatsApp ${u.displayName} disimpan (${draft.role}). ${syncedDocs} dokumen siswa disinkronkan hak aksesnya.`
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal memperbarui peran pengguna.');
    } finally {
      setLoadingAction(false);
    }
  };

  const handleSyncAllStaffAccess = async () => {
    setLoadingAction(true);
    setErrorMsg(null);
    try {
      const syncedDocs = await syncAuthorizedUidsForUsers(usersList, students);
      setStatusMsg(`Sinkronisasi akses selesai: ${syncedDocs} dokumen siswa diperbarui sesuai peran.`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal menyinkronkan akses siswa.');
    } finally {
      setLoadingAction(false);
    }
  };

  const handleDownloadFullBackup = async () => {
    setLoadingAction(true);
    setErrorMsg(null);
    try {
      const result = await exportFullAppBackup({
        actorUid: currentUser.uid,
        actorEmail: currentUser.email,
        isBootstrappedSuperAdmin,
        includeCounseling: includeCounselingBackup,
      });

      const blob = new Blob([result.jsonString], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = result.fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      await logWorkspaceSync({
        id: `backup_exp_${Date.now()}`,
        targetType: 'FULL_BACKUP',
        status: 'SUCCESS',
        detail: `Ekspor cadangan penuh ${result.totalDocs} dokumen ke ${result.fileName}`,
        triggeredByUid: currentUser.uid,
      }).catch(() => undefined);

      setStatusMsg(
        `Cadangan lengkap berhasil diunduh (${result.fileName}) berisi ${result.totalDocs} data siswa, akademik, RIASEC, domisili, sekolah, dan aturan SPMB.`
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal mengekspor file cadangan aplikasi.');
    } finally {
      setLoadingAction(false);
    }
  };

  const handleSelectBackupFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    if (file.size > 15 * 1024 * 1024) {
      setErrorMsg('Ukuran file cadangan maksimal 15 MB.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result || '');
        const parsed = parseAndValidateBackupFile(text);
        setPendingRestore({
          fileName: file.name,
          archive: parsed.archive,
          summary: parsed.summary,
        });
      } catch (err: any) {
        setErrorMsg(err?.message || 'File cadangan tidak valid.');
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleConfirmRestoreBackup = async () => {
    if (!pendingRestore) return;
    setLoadingAction(true);
    setErrorMsg(null);
    try {
      const res = await restoreFullAppBackup({
        archive: pendingRestore.archive,
        targetUid: currentUser.uid,
        includeCounseling: includeCounselingBackup && Boolean(pendingRestore.archive.includeCounseling),
      });

      await logWorkspaceSync({
        id: `backup_res_${Date.now()}`,
        targetType: 'FULL_RESTORE',
        status: 'SUCCESS',
        detail: `Pulihkan ${res.restoredTotal} dokumen dari ${pendingRestore.fileName}`,
        triggeredByUid: currentUser.uid,
      }).catch(() => undefined);

      setStatusMsg(
        `Pemulihan selesai! ${res.restoredTotal} dokumen berhasil diterapkan ke akun/database ini tanpa harus membuat ulang.`
      );
      setPendingRestore(null);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal memulihkan data cadangan ke database.');
    } finally {
      setLoadingAction(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-gradient-to-r from-[#5c111b] via-[#1e2952] to-[#065f46] text-amber-50 border-2 border-amber-400/70 p-5 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-amber-50">Integrasi Google Workspace, Ekspor &amp; RBAC</h1>
          <p className="text-sm text-amber-100/90 mt-1">
            Sinkronisasi rekap ke Google Sheets, pengarsipan dokumen ke Google Drive, ekspor Excel, dan manajemen 7 peran pengguna beserta nomor WhatsApp staf.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              exportWorkbookXlsx({
                students,
                rapors,
                tkas,
                riasecAttempts,
                locations,
                socials,
              })
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#065f46] to-[#047857] border border-emerald-400/60 rounded-lg hover:brightness-110 whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Unduh Rekap Excel (.xlsx)
          </button>

          <button
            type="button"
            onClick={handleReconnectWorkspace}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#4a0e17] bg-gradient-to-r from-amber-300 to-amber-400 rounded-lg hover:brightness-105 whitespace-nowrap shrink-0 shadow-xs"
          >
            <RefreshCw className="w-4 h-4" />
            {hasWorkspaceToken ? 'Segarkan Izin Drive & Sheets' : 'Hubungkan Ulang Google Drive & Sheets'}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="p-3 rounded-lg bg-emerald-50 border-2 border-emerald-300 text-xs font-medium text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-3 rounded-lg bg-rose-50 border-2 border-rose-300 text-xs font-medium text-rose-900">{errorMsg}</div>
      )}

      {!hasWorkspaceToken && (
        <div className="p-4 rounded-xl bg-amber-100/90 border-2 border-amber-400 text-xs text-[#4a0e17] shadow-xs">
          Token Google Drive &amp; Google Sheets disimpan khusus di memori sementara demi keamanan. Jika Anda baru memuat ulang halaman, klik <strong>Hubungkan Ulang Google Drive &amp; Sheets</strong> di pojok kanan atas sebelum menyinkronkan atau mengunggah file.
        </div>
      )}

      {canManageSync && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-[#FFFDF7]/95 border-2 border-amber-300 rounded-xl overflow-hidden shadow-xs">
            <div className="h-1.5 bg-gradient-to-r from-[#065f46] via-emerald-500 to-amber-400" />
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileSpreadsheet className="w-5 h-5 text-[#047857]" />
                  <h2 className="text-base font-bold text-[#4a0e17]">Rekapitulasi ke Google Sheets</h2>
                </div>
                <span className="text-xs font-medium text-[#065f46]">4 Sheet · Tanpa Konseling Privat</span>
              </div>
              <p className="text-xs text-[#78350f] leading-relaxed">
                Mengirim ringkasan <strong>Profil Siswa</strong>, <strong>Akademik Rapor &amp; TKA</strong>, <strong>RIASEC Peminatan</strong>, dan <strong>Domisili &amp; Desil</strong>. Data konsultasi privat BK tidak pernah dikirim ke Google Sheets.
              </p>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Judul Workbook Baru (jika membuat baru)</label>
                  <input
                    value={sheetTitle}
                    onChange={(e) => setSheetTitle(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-amber-300 rounded-lg bg-white text-[#2d160c]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">ID Spreadsheet Tujuan (opsional)</label>
                  <input
                    value={spreadsheetIdInput}
                    onChange={(e) => setSpreadsheetIdInput(e.target.value)}
                    placeholder="Kosongkan untuk membuat Google Sheet baru otomatis"
                    className="w-full px-3 py-2 text-xs font-mono border border-amber-300 rounded-lg bg-white text-[#2d160c]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  disabled={!hasWorkspaceToken || loadingAction}
                  onClick={() => setConfirmSheetsOpen(true)}
                  className="px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#065f46] to-[#047857] rounded-lg hover:brightness-110 disabled:opacity-50 shadow-xs"
                >
                  Sinkronkan ke Google Sheets
                </button>

                {lastSheetUrl && (
                  <a
                    href={lastSheetUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#7c1d24] hover:underline"
                  >
                    Buka Google Sheet <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          </div>

          <div className="bg-[#FFFDF7]/95 border-2 border-amber-300 rounded-xl overflow-hidden shadow-xs">
            <div className="h-1.5 bg-gradient-to-r from-[#6b151b] via-[#1e2952] to-amber-500" />
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FolderUp className="w-5 h-5 text-[#7c1d24]" />
                  <h2 className="text-base font-bold text-[#4a0e17]">Arsip Dokumen Google Drive</h2>
                </div>
                <span className="text-xs font-medium text-[#7c1d24]">Folder Terstruktur Otomatis</span>
              </div>
              <p className="text-xs text-[#78350f] leading-relaxed">
                Unggah piagam lomba, KK/domisili, hasil tes IQ psikolog, atau PDF portofolio siswa langsung ke folder <span className="font-mono font-semibold text-[#4a0e17]">SIPENA_SMP/{driveAcademicYear}/{driveClassSection}</span>.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Tahun Ajaran</label>
                  <input
                    value={driveAcademicYear}
                    onChange={(e) => setDriveAcademicYear(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-amber-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Kelas</label>
                  <select
                    value={driveClassSection}
                    onChange={(e) => setDriveClassSection(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-amber-300 rounded-lg bg-white"
                  >
                    {CLASS_SECTIONS.map((cls) => (
                      <option key={cls} value={cls}>
                        {cls}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4a0e17] mb-1">Subfolder Siswa (opsional)</label>
                  <input
                    value={driveStudentFolder}
                    onChange={(e) => setDriveStudentFolder(e.target.value)}
                    placeholder="Contoh: 011489_Rafli"
                    className="w-full px-3 py-2 text-xs border border-amber-300 rounded-lg bg-white"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <label
                  className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg ${
                    hasWorkspaceToken
                      ? 'text-amber-50 bg-gradient-to-r from-[#6b151b] to-[#9a3412] hover:brightness-110 cursor-pointer shadow-xs'
                      : 'text-[#78350f] bg-amber-200/70 cursor-not-allowed'
                  }`}
                >
                  <FolderUp className="w-4 h-4" />
                  Pilih &amp; Unggah Dokumen (Maks 6 MB)
                  <input
                    type="file"
                    disabled={!hasWorkspaceToken || loadingAction}
                    onChange={handleSelectDriveFile}
                    className="hidden"
                  />
                </label>

                <button
                  type="button"
                  disabled={!hasWorkspaceToken}
                  onClick={refreshDriveFiles}
                  className="text-xs font-semibold text-[#7c1d24] hover:underline disabled:opacity-40"
                >
                  Muat Ulang Daftar
                </button>
              </div>

              {driveFiles.length > 0 && (
                <div className="border-t border-amber-200 pt-3 space-y-1.5 max-h-40 overflow-y-auto">
                  <div className="text-xs font-bold text-[#4a0e17]">Dokumen Terbaru di Drive SIPENA</div>
                  {driveFiles.map((f) => (
                    <div key={f.id} className="flex items-center justify-between text-xs py-1 border-b border-amber-100">
                      <span className="truncate text-[#4a0e17] pr-2">{f.name}</span>
                      {f.webViewLink && (
                        <a
                          href={f.webViewLink}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#7c1d24] font-semibold hover:underline shrink-0"
                        >
                          Buka
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {isAdminOrSuper && (
        <div className="bg-[#FFFDF7]/95 border-2 border-amber-400 rounded-xl overflow-hidden shadow-sm">
          <div className="h-1.5 bg-gradient-to-r from-[#7c1d24] via-amber-500 to-[#065f46]" />
          <div className="p-6 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <DatabaseBackup className="w-5 h-5 text-[#7c1d24] shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-base font-bold text-[#4a0e17]">
                    Penerbitan, Cadangan Lengkap &amp; Pindah Akun (1 Klik)
                  </h2>
                  <p className="text-xs text-[#78350f] mt-0.5">
                    Unduh seluruh data database SIPENA SMP (siswa, nilai rapor/TKA/piagam, tes RIASEC, peta domisili, desil, aturan SPMB, sekolah &amp; rentang nilai) dalam 1 file <span className="font-mono font-semibold">.json</span> agar siap diterapkan di akun Google baru tanpa input ulang.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={loadingAction}
                  onClick={handleDownloadFullBackup}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-amber-50 bg-gradient-to-r from-[#6b151b] to-[#9a3412] rounded-lg hover:brightness-110 disabled:opacity-50 shadow-xs"
                >
                  <Download className="w-4 h-4" />
                  Unduh Semua Data (.json)
                </button>

                <label className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-[#065f46] to-[#047857] rounded-lg hover:brightness-110 cursor-pointer shadow-xs">
                  <Upload className="w-4 h-4" />
                  Pulihkan dari File (.json)
                  <input
                    type="file"
                    accept=".json,application/json"
                    disabled={loadingAction}
                    onChange={handleSelectBackupFile}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-[#4a0e17] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeCounselingBackup}
                onChange={(e) => setIncludeCounselingBackup(e.target.checked)}
                className="accent-[#6b151b]"
              />
              <span>Sertakan daftar kasus konseling BK / Wali (opsional — kosongkan jika ingin hanya data non-privat)</span>
            </label>

            <div className="rounded-lg bg-amber-50/90 border border-amber-300 p-4 space-y-2 text-xs text-[#4a0e17]">
              <div className="flex items-center gap-1.5 font-bold text-[#7c1d24]">
                <Info className="w-4 h-4 shrink-0" />
                <span>Solusi Kendala Penerbitan (Publish) &amp; Cara Pindah ke Akun Lain</span>
              </div>
              <p className="text-[#78350f] leading-relaxed">
                Akun sekolah/dinas (seperti domain <span className="font-mono font-semibold">.belajar.id</span>) sering memiliki batasan kebijakan organisasi Google Cloud sehingga gagal menerbitkan URL publik Cloud Run. Jika terjadi kendala terbit di akun ini, pindahkan ke akun <span className="font-mono font-semibold">@gmail.com</span> pribadi dengan 4 langkah berikut:
              </p>
              <ol className="list-decimal list-inside space-y-1 text-[#4a0e17] leading-relaxed">
                <li>
                  Klik tombol <strong>Unduh Semua Data (.json)</strong> di atas (simpan juga file <strong>Unduh Rekap Excel (.xlsx)</strong> sebagai arsip sekolah).
                </li>
                <li>
                  Pada bilah atas Google AI Studio di akun ini, klik menu <strong>Download app</strong> (unduh ZIP proyek) atau salin proyek melalui akun <span className="font-mono">@gmail.com</span> baru Anda, lalu unggah/buka proyek tersebut di akun baru.
                </li>
                <li>
                  Di akun baru, setujui pembuatan <strong>Firebase (Database &amp; Login)</strong> saat diminta agar database baru otomatis aktif, lalu tekan <strong>Publish / Deploy</strong>.
                </li>
                <li>
                  Buka menu <strong>Drive, Sheets &amp; RBAC</strong> di akun baru, klik <strong>Pulihkan dari File (.json)</strong>, dan pilih file cadangan tadi — seluruh siswa, nilai, domisili, dan pengaturan SPMB langsung terisi utuh.
                </li>
              </ol>
              <p className="text-[11px] text-[#78350f] pt-1">
                Tip login akun baru: Anda tetap dapat login dengan email <span className="font-mono">{BOOTSTRAPPED_SUPER_ADMIN_EMAIL}</span> lalu menaikkan peran email Gmail baru menjadi <span className="font-mono font-semibold">SUPER_ADMIN</span> pada tabel RBAC di bawah, atau meminta AI di akun baru mengganti email Super Admin awal ke email Gmail baru Anda.
              </p>
            </div>
          </div>
        </div>
      )}

      {isSuperAdmin && (
        <div className="bg-[#FFFDF7]/95 border-2 border-amber-300 rounded-xl p-6 space-y-4 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#7c1d24]" />
              <div>
                <h2 className="text-base font-bold text-[#4a0e17]">Manajemen 7 Peran Pengguna &amp; WhatsApp (RBAC Super Admin)</h2>
                <p className="text-xs text-[#78350f]">
                  Tetapkan peran pengguna, nomor WhatsApp Guru BK / Wali Kelas / Guru Wali, kelas binaan (7A–9K), dan tautan ID siswa.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={loadingAction}
              onClick={handleSyncAllStaffAccess}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#4a0e17] bg-amber-50 border border-amber-300 rounded-lg hover:bg-amber-100 whitespace-nowrap shrink-0"
            >
              <Users className="w-3.5 h-3.5" />
              Sinkronkan Akses Staf ke Data Siswa
            </button>
          </div>

          <div className="overflow-x-auto rounded-lg border border-amber-200">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-gradient-to-r from-amber-100 via-orange-50 to-emerald-50 border-b border-amber-300 text-[#4a0e17]">
                  <th className="py-2.5 px-3 font-bold">Pengguna</th>
                  <th className="py-2.5 px-3 font-bold">Peran</th>
                  <th className="py-2.5 px-3 font-bold">No. WhatsApp</th>
                  <th className="py-2.5 px-3 font-bold">Kelas Binaan (koma)</th>
                  <th className="py-2.5 px-3 font-bold">ID Siswa Tertaut (koma)</th>
                  <th className="py-2.5 px-3 font-bold text-center">Aktif</th>
                  <th className="py-2.5 px-3 font-bold text-right">Simpan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-amber-100 bg-white/90">
                {usersList.map((u) => {
                  const d = userDrafts[u.uid] || {
                    role: u.role,
                    assignedClasses: '',
                    linkedStudentIds: '',
                    whatsappNumber: u.whatsappNumber || '',
                    isActive: u.isActive,
                  };
                  return (
                    <tr key={u.uid} className="hover:bg-amber-50/70">
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-[#4a0e17]">{u.displayName}</div>
                        <div className="text-[#78350f]">{u.email}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <select
                          value={d.role}
                          onChange={(e) =>
                            setUserDrafts((prev) => ({
                              ...prev,
                              [u.uid]: { ...d, role: e.target.value as UserRole },
                            }))
                          }
                          className="px-2 py-1.5 text-xs border border-amber-300 rounded bg-white text-[#2d160c]"
                        >
                          <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                          <option value="ADMIN">ADMIN</option>
                          <option value="GURU_BK">GURU_BK</option>
                          <option value="WALI_KELAS">WALI_KELAS</option>
                          <option value="GURU_WALI">GURU_WALI</option>
                          <option value="SISWA">SISWA</option>
                          <option value="ORANG_TUA">ORANG_TUA</option>
                        </select>
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          value={d.whatsappNumber}
                          onChange={(e) =>
                            setUserDrafts((prev) => ({
                              ...prev,
                              [u.uid]: { ...d, whatsappNumber: e.target.value },
                            }))
                          }
                          placeholder="0812xxxx"
                          className="w-32 px-2 py-1 text-xs font-mono border border-amber-300 rounded bg-white"
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          value={d.assignedClasses}
                          onChange={(e) =>
                            setUserDrafts((prev) => ({
                              ...prev,
                              [u.uid]: { ...d, assignedClasses: e.target.value },
                            }))
                          }
                          placeholder="9A, 9B"
                          className="w-28 px-2 py-1 text-xs border border-amber-300 rounded bg-white"
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          value={d.linkedStudentIds}
                          onChange={(e) =>
                            setUserDrafts((prev) => ({
                              ...prev,
                              [u.uid]: { ...d, linkedStudentIds: e.target.value },
                            }))
                          }
                          placeholder="stu_9a_rafli"
                          className="w-32 px-2 py-1 text-xs font-mono border border-amber-300 rounded bg-white"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={d.isActive}
                          onChange={(e) =>
                            setUserDrafts((prev) => ({
                              ...prev,
                              [u.uid]: { ...d, isActive: e.target.checked },
                            }))
                          }
                          className="accent-[#6b151b]"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          disabled={loadingAction}
                          onClick={() => handleSaveUserRbac(u)}
                          className="px-3 py-1 text-xs font-semibold text-amber-50 bg-gradient-to-r from-[#6b151b] to-[#9a3412] rounded hover:brightness-110"
                        >
                          Simpan
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="sunda-kawung-surface border-2 border-amber-300 rounded-xl p-6 space-y-3 shadow-xs">
        <h2 className="text-base font-bold text-[#4a0e17]">Riwayat Sinkronisasi Workspace</h2>
        {syncLogs.length === 0 ? (
          <p className="text-xs text-[#78350f]">Belum ada riwayat sinkronisasi pada sesi/akun ini.</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-amber-200">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-gradient-to-r from-amber-100 via-orange-50 to-emerald-50 border-b border-amber-300 text-[#4a0e17]">
                  <th className="py-2.5 px-3 font-bold">Layanan</th>
                  <th className="py-2.5 px-3 font-bold">Status</th>
                  <th className="py-2.5 px-3 font-bold">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-amber-100 bg-white/90">
                {syncLogs.slice(0, 12).map((log) => (
                  <tr key={log.id} className="hover:bg-amber-50/60">
                    <td className="py-2 px-3 font-semibold text-[#4a0e17]">{log.targetType}</td>
                    <td className={`py-2 px-3 font-bold ${log.status === 'SUCCESS' ? 'text-[#065f46]' : 'text-rose-700'}`}>
                      {log.status}
                    </td>
                    <td className="py-2 px-3 text-[#78350f]">{log.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmModal
        open={confirmSheetsOpen}
        title="Konfirmasi Sinkronisasi Google Sheets"
        description={`Sistem akan menulis rekap ${students.length} data siswa ke 4 lembar kerja Google Sheets (Profil_Siswa, Akademik_Rapor_TKA, RIASEC_Peminatan, Rekomendasi_Desil).`}
        details={[
          spreadsheetIdInput.trim()
            ? `Memperbarui Spreadsheet ID: ${spreadsheetIdInput.trim()}`
            : `Membuat workbook Google Sheets baru: "${sheetTitle}"`,
          'Catatan konseling privat Guru BK dikecualikan secara ketat.',
        ]}
        confirmLabel="Sinkronkan Sekarang"
        loading={loadingAction}
        onConfirm={handleConfirmedSheetsSync}
        onCancel={() => setConfirmSheetsOpen(false)}
      />

      <ConfirmModal
        open={confirmDriveOpen}
        title="Konfirmasi Unggah Dokumen ke Google Drive"
        description="Dokumen akan diunggah ke akun Google Drive Anda dalam folder terstruktur SIPENA SMP."
        details={[
          `Nama file: ${pendingUploadFile?.name || '-'}`,
          `Folder tujuan: SIPENA_SMP / ${driveAcademicYear} / ${driveClassSection}${driveStudentFolder ? ` / ${driveStudentFolder}` : ''}`,
        ]}
        confirmLabel="Unggah ke Drive"
        loading={loadingAction}
        onConfirm={handleConfirmedDriveUpload}
        onCancel={() => {
          setConfirmDriveOpen(false);
          setPendingUploadFile(null);
        }}
      />

      <ConfirmModal
        open={Boolean(pendingRestore)}
        title="Konfirmasi Pemulihan Data Cadangan (.json)"
        description={`Sistem akan menerapkan ${pendingRestore?.summary.totalDocs || 0} dokumen dari file "${pendingRestore?.fileName || ''}" ke database aktif pada akun ini.`}
        details={
          pendingRestore
            ? [
                `Asal proyek: ${pendingRestore.summary.sourceProjectId} (${pendingRestore.summary.exportedByEmail})`,
                `Tanggal ekspor: ${pendingRestore.summary.exportedAt.slice(0, 19).replace('T', ' ')}`,
                `Data siswa & profil: ${pendingRestore.summary.counts.students || 0} siswa, ${pendingRestore.summary.counts.academic_rapors || 0} rapor, ${pendingRestore.summary.counts.riasec_attempts || 0} RIASEC`,
                `Katalog & aturan: ${pendingRestore.summary.counts.schools || 0} sekolah, ${pendingRestore.summary.counts.spmb_score_ranges || 0} rentang nilai SPMB 2026`,
              ]
            : []
        }
        confirmLabel="Pulihkan Semua Data"
        loading={loadingAction}
        onConfirm={handleConfirmRestoreBackup}
        onCancel={() => setPendingRestore(null)}
      />
    </div>
  );
};
