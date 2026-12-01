import { auth, getCachedWorkspaceToken } from '../lib/firebase';

async function getFirebaseIdToken(): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Silakan masuk terlebih dahulu dengan akun Google.');
  }
  return user.getIdToken();
}

export async function fetchAiRecommendationSummary(payload: {
  studentProfile: {
    name: string;
    classSection: string;
    district: string;
    regencyCity: string;
    careerGoal?: string;
  };
  academicSummary: {
    semesterCount: number;
    overallAverage: number;
    hasTkaScore: boolean;
    averageTka: number | null;
    bestLeadership: string;
  };
  riasecSummary: string;
  socialEligibility: string[];
  topRecommendations: Array<{
    schoolName: string;
    tier: string;
    recommendedPathway: string;
    eligibilityScore: number | null;
    distanceKm: number | null;
  }>;
}): Promise<{ summary: string; generatedAt: string }> {
  const idToken = await getFirebaseIdToken();
  const res = await fetch('/api/ai/recommendation-summary', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Gagal meminta ringkasan analisis AI.');
  }
  return data;
}

export async function syncToGoogleSheets(params: {
  spreadsheetId?: string;
  title?: string;
  rows: Record<string, (string | number | boolean)[][]>;
}): Promise<{
  spreadsheetId: string;
  spreadsheetUrl: string;
  syncedTabs: string[];
  totalRows: number;
}> {
  const idToken = await getFirebaseIdToken();
  const workspaceToken = getCachedWorkspaceToken();
  if (!workspaceToken) {
    throw new Error('Izin akses Google Sheets belum aktif pada sesi ini. Silakan klik "Hubungkan Ulang Google Drive & Sheets".');
  }

  const res = await fetch('/api/workspace/sheets-sync', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
      'X-Workspace-Token': workspaceToken,
    },
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Sinkronisasi ke Google Sheets gagal.');
  }
  return data;
}

export async function uploadFileToGoogleDrive(params: {
  fileName: string;
  mimeType: string;
  base64Content: string;
  academicYear: string;
  classSection: string;
  studentFolderName?: string;
}): Promise<{
  fileId: string;
  fileName: string;
  webViewLink: string;
  folderId: string;
}> {
  const idToken = await getFirebaseIdToken();
  const workspaceToken = getCachedWorkspaceToken();
  if (!workspaceToken) {
    throw new Error('Izin akses Google Drive belum aktif pada sesi ini. Silakan klik "Hubungkan Ulang Google Drive & Sheets".');
  }

  const res = await fetch('/api/workspace/drive-upload', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
      'X-Workspace-Token': workspaceToken,
    },
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Gagal mengunggah file ke Google Drive.');
  }
  return data;
}

export async function listWorkspaceDriveFiles(): Promise<
  Array<{ id: string; name: string; mimeType: string; webViewLink?: string; createdTime?: string }>
> {
  const idToken = await getFirebaseIdToken();
  const workspaceToken = getCachedWorkspaceToken();
  if (!workspaceToken) {
    return [];
  }
  const res = await fetch('/api/workspace/drive-files', {
    headers: {
      Authorization: `Bearer ${idToken}`,
      'X-Workspace-Token': workspaceToken,
    },
  });
  if (!res.ok) return [];
  const data = await res.json();
  return data.files || [];
}
