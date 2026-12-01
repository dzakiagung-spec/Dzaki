import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import type { DecodedIdToken } from 'firebase-admin/auth';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
let firebaseConfig: { projectId?: string } = {
  projectId: process.env.GOOGLE_CLOUD_PROJECT || '',
};
try {
  if (fs.existsSync(firebaseConfigPath)) {
    firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8'));
  }
} catch (cfgErr) {
  console.warn('Warning reading firebase-applet-config.json:', cfgErr);
}

let adminAuth: ReturnType<typeof getAuth> | null = null;
try {
  const adminApp = getApps().length
    ? getApp()
    : initializeApp(firebaseConfig.projectId ? { projectId: firebaseConfig.projectId } : undefined);
  adminAuth = getAuth(adminApp);
} catch (adminErr) {
  console.warn('Firebase Admin SDK initialization deferred:', adminErr);
}

function getAiClient(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface AuthenticatedRequest extends Request {
  user?: DecodedIdToken;
}

async function verifyFirebaseAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!adminAuth) {
    res.status(503).json({ error: 'Konfigurasi Firebase Auth server belum siap.' });
    return;
  }
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Autentikasi diperlukan. Silakan masuk terlebih dahulu.' });
    return;
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    res.status(401).json({ error: 'Token autentikasi kosong.' });
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    if (!decoded.email_verified) {
      res.status(403).json({ error: 'Email akun Google belum terverifikasi.' });
      return;
    }
    req.user = decoded;
    next();
  } catch (err) {
    console.error('Firebase token verification failed:', err);
    res.status(401).json({ error: 'Sesi login tidak valid atau kedaluwarsa.' });
  }
}

function getWorkspaceBearer(req: Request): string | null {
  const token = req.headers['x-workspace-token'];
  if (typeof token === 'string' && token.trim().length > 10) {
    return token.trim();
  }
  return null;
}

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '10mb' }));

const distPath = path.resolve(__dirname, 'dist');
const distIndexPath = path.resolve(distPath, 'index.html');

function shouldUseProductionStatic(): boolean {
  if (process.env.NODE_ENV === 'production' || Boolean(process.env.K_SERVICE)) {
    return true;
  }
  const isDevRunner =
    process.env.npm_lifecycle_event === 'dev' ||
    process.env.NODE_ENV === 'development' ||
    process.execArgv.some((arg) => arg.includes('tsx'));
  return !isDevRunner && fs.existsSync(distIndexPath);
}

app.get(['/api/health', '/healthz', '/_ah/health'], (_req: Request, res: Response) => {
  res.status(200).json({
    ok: true,
    service: 'SIPENA SMP',
    mode: shouldUseProductionStatic() ? 'production-dist' : 'vite-dev',
    distReady: fs.existsSync(distIndexPath),
    timestamp: new Date().toISOString(),
  });
});

// AI Grounded Guidance Summary (Strictly excludes private counseling cases/messages)
app.post('/api/ai/recommendation-summary', verifyFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({ error: 'GEMINI_API_KEY belum tersedia di konfigurasi server.' });
      return;
    }

    const { studentProfile, academicSummary, riasecSummary, socialEligibility, topRecommendations } = req.body ?? {};
    if (!studentProfile || !academicSummary) {
      res.status(400).json({ error: 'Data profil siswa dan ringkasan akademik wajib dikirim.' });
      return;
    }

    const sanitizedPayload = {
      nama: String(studentProfile.name || '').slice(0, 80),
      kelas: String(studentProfile.classSection || '').slice(0, 10),
      domisili: `${String(studentProfile.district || '').slice(0, 60)}, ${String(studentProfile.regencyCity || '').slice(0, 60)}`,
      citaCita: String(studentProfile.careerGoal || 'Belum ditentukan').slice(0, 120),
      akademik: academicSummary,
      minatRiasec: riasecSummary || 'Belum mengerjakan tes RIASEC',
      afirmasiDesil: socialEligibility || 'Reguler / Non-Afirmasi',
      rekomendasiSekolah: Array.isArray(topRecommendations) ? topRecommendations.slice(0, 8) : [],
    };

    const prompt = `Anda adalah asisten perencana pendidikan SMP di Jawa Barat untuk aplikasi SIPENA SMP.
Susun ringkasan analisis perencanaan pendidikan & karier yang objektif, hangat, jelas, dan berbasis data resmi SPMB Jawa Barat 2026 untuk siswa berikut:

${JSON.stringify(sanitizedPayload, null, 2)}

ATURAN KETAT:
1. Jangan mengarang nilai, jarak, kuota, atau aturan yang tidak ada pada data di atas.
2. Jika nilai TKA belum tersedia (hasTkaScore: false), jelaskan secara eksplisit bahwa jalur SMA Prestasi Rapor/Akademik & SMA MAUNG memerlukan nilai TKA, sedangkan jalur Domisili, Afirmasi, serta SMK Prestasi Rapor tetap dapat dianalisis tanpa TKA.
3. Jelaskan kaitan kode Holland RIASEC (jika sudah ada) dengan peminatan SMA (IPA/IPS/Bahasa serta rumpun Sains & Kesehatan, Teknologi & Rekayasa, Sosial, Humaniora) dan program keahlian SMK.
4. Berikan 3 langkah tindak lanjut konkret untuk siswa, orang tua, dan Guru BK dalam bahasa Indonesia yang ringkas (maksimal 250 kata).`;

    const ai = getAiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    res.json({
      summary: response.text || 'Ringkasan tidak tersedia.',
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('Gemini recommendation summary error:', err);
    res.status(500).json({ error: 'Gagal menghasilkan ringkasan analisis AI. Coba beberapa saat lagi.' });
  }
});

// Google Sheets Recapitulation Sync (One-way Firestore -> Google Sheets)
app.post('/api/workspace/sheets-sync', verifyFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const workspaceToken = getWorkspaceBearer(req);
    if (!workspaceToken) {
      res.status(401).json({ error: 'Token Google Workspace belum tersedia. Silakan login ulang dengan izin Drive & Sheets.' });
      return;
    }

    const { spreadsheetId, title, rows } = req.body ?? {};
    if (!rows || typeof rows !== 'object') {
      res.status(400).json({ error: 'Payload baris rekapitulasi tidak valid.' });
      return;
    }

    const headers = {
      Authorization: `Bearer ${workspaceToken}`,
      'Content-Type': 'application/json',
    };

    let targetSpreadsheetId = typeof spreadsheetId === 'string' && spreadsheetId.trim() ? spreadsheetId.trim() : '';
    let spreadsheetUrl = '';
    let existingSheetTitles: string[] = [];

    if (!targetSpreadsheetId) {
      const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          properties: {
            title: String(title || `Rekapitulasi SIPENA SMP ${new Date().toISOString().slice(0, 10)}`),
          },
          sheets: [
            { properties: { title: 'Profil_Siswa' } },
            { properties: { title: 'Akademik_Rapor_TKA' } },
            { properties: { title: 'RIASEC_Peminatan' } },
            { properties: { title: 'Rekomendasi_Desil' } },
          ],
        }),
      });
      if (!createRes.ok) {
        const errData = await createRes.json().catch(() => ({}));
        res.status(createRes.status).json({ error: errData?.error?.message || 'Gagal membuat Google Spreadsheet baru.' });
        return;
      }
      const created = await createRes.json();
      targetSpreadsheetId = created.spreadsheetId;
      spreadsheetUrl = created.spreadsheetUrl;
      existingSheetTitles = (created.sheets || []).map((s: any) => s.properties?.title).filter(Boolean);
    } else {
      const metaRes = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(targetSpreadsheetId)}?fields=spreadsheetUrl,sheets.properties.title`, {
        headers: { Authorization: `Bearer ${workspaceToken}` },
      });
      if (!metaRes.ok) {
        const errData = await metaRes.json().catch(() => ({}));
        res.status(metaRes.status).json({ error: errData?.error?.message || 'Spreadsheet ID tidak dapat diakses.' });
        return;
      }
      const meta = await metaRes.json();
      spreadsheetUrl = meta.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${targetSpreadsheetId}`;
      existingSheetTitles = (meta.sheets || []).map((s: any) => s.properties?.title).filter(Boolean);
    }

    const tabOrder = ['Profil_Siswa', 'Akademik_Rapor_TKA', 'RIASEC_Peminatan', 'Rekomendasi_Desil'];
    const missingTabs = tabOrder.filter((tab) => !existingSheetTitles.includes(tab));

    if (missingTabs.length > 0) {
      await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(targetSpreadsheetId)}:batchUpdate`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          requests: missingTabs.map((tab) => ({ addSheet: { properties: { title: tab } } })),
        }),
      });
    }

    const valueRanges = tabOrder
      .filter((tab) => Array.isArray(rows[tab]))
      .map((tab) => ({
        range: `${tab}!A1`,
        values: rows[tab],
      }));

    if (valueRanges.length > 0) {
      const clearRes = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(targetSpreadsheetId)}/values:batchClear`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ranges: valueRanges.map((v) => `${v.range.split('!')[0]}!A1:Z5000`),
        }),
      });
      if (!clearRes.ok) {
        console.warn('Warning clearing sheet ranges before sync');
      }

      const updateRes = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(targetSpreadsheetId)}/values:batchUpdate`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          valueInputOption: 'USER_ENTERED',
          data: valueRanges,
        }),
      });
      if (!updateRes.ok) {
        const errData = await updateRes.json().catch(() => ({}));
        res.status(updateRes.status).json({ error: errData?.error?.message || 'Gagal menulis data ke Google Sheets.' });
        return;
      }
    }

    res.json({
      spreadsheetId: targetSpreadsheetId,
      spreadsheetUrl,
      syncedTabs: valueRanges.map((v) => v.range.split('!')[0]),
      totalRows: valueRanges.reduce((acc, v) => acc + Math.max(0, (v.values?.length || 1) - 1), 0),
    });
  } catch (err) {
    console.error('Google Sheets sync error:', err);
    res.status(500).json({ error: 'Terjadi kesalahan saat menyinkronkan ke Google Sheets.' });
  }
});

// Helper: Find or create a folder in Google Drive
async function findOrCreateDriveFolder(token: string, name: string, parentId?: string): Promise<string> {
  const safeName = name.replace(/'/g, "\\'");
  const qParts = [
    `mimeType = 'application/vnd.google-apps.folder'`,
    `name = '${safeName}'`,
    `trashed = false`,
  ];
  if (parentId) {
    qParts.push(`'${parentId}' in parents`);
  }
  const searchUrl = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(qParts.join(' and '))}&fields=files(id,name)&pageSize=5`;
  const searchRes = await fetch(searchUrl, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (searchRes.ok) {
    const searchData = await searchRes.json();
    if (Array.isArray(searchData.files) && searchData.files.length > 0) {
      return searchData.files[0].id;
    }
  }

  const createRes = await fetch('https://www.googleapis.com/drive/v3/files?fields=id,name', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name,
      mimeType: 'application/vnd.google-apps.folder',
      ...(parentId ? { parents: [parentId] } : {}),
    }),
  });
  if (!createRes.ok) {
    const errText = await createRes.text();
    throw new Error(`Gagal membuat folder Drive "${name}": ${errText}`);
  }
  const created = await createRes.json();
  return created.id;
}

// Google Drive Upload (Structured Hierarchy: SIPENA SMP / Tahun Ajaran / Kelas / Siswa)
app.post('/api/workspace/drive-upload', verifyFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const workspaceToken = getWorkspaceBearer(req);
    if (!workspaceToken) {
      res.status(401).json({ error: 'Token Google Drive belum tersedia. Silakan login ulang dengan izin Drive & Sheets.' });
      return;
    }

    const { fileName, mimeType, base64Content, academicYear, classSection, studentFolderName } = req.body ?? {};
    if (!fileName || !base64Content) {
      res.status(400).json({ error: 'Nama file dan konten wajib disertakan.' });
      return;
    }

    const rootFolderId = await findOrCreateDriveFolder(workspaceToken, 'SIPENA_SMP_Arsip');
    const yearFolderId = await findOrCreateDriveFolder(workspaceToken, String(academicYear || '2026-2027'), rootFolderId);
    const classFolderId = await findOrCreateDriveFolder(workspaceToken, String(classSection || 'Umum'), yearFolderId);
    const targetFolderId = studentFolderName
      ? await findOrCreateDriveFolder(workspaceToken, String(studentFolderName), classFolderId)
      : classFolderId;

    const cleanBase64 = String(base64Content).includes(',')
      ? String(base64Content).split(',')[1]
      : String(base64Content);
    const fileBuffer = Buffer.from(cleanBase64, 'base64');

    const boundary = `sipena_boundary_${Date.now()}`;
    const metadataPart = JSON.stringify({
      name: String(fileName).slice(0, 160),
      parents: [targetFolderId],
    });

    const preamble = Buffer.from(
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadataPart}\r\n--${boundary}\r\nContent-Type: ${mimeType || 'application/octet-stream'}\r\n\r\n`,
      'utf-8'
    );
    const closing = Buffer.from(`\r\n--${boundary}--`, 'utf-8');
    const multipartBody = Buffer.concat([preamble, fileBuffer, closing]);

    const uploadRes = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${workspaceToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    });

    if (!uploadRes.ok) {
      const errData = await uploadRes.json().catch(() => ({}));
      res.status(uploadRes.status).json({ error: errData?.error?.message || 'Gagal mengunggah file ke Google Drive.' });
      return;
    }

    const uploaded = await uploadRes.json();
    res.json({
      fileId: uploaded.id,
      fileName: uploaded.name,
      webViewLink: uploaded.webViewLink || `https://drive.google.com/file/d/${uploaded.id}/view`,
      folderId: targetFolderId,
    });
  } catch (err: any) {
    console.error('Google Drive upload error:', err);
    res.status(500).json({ error: err?.message || 'Terjadi kesalahan saat mengunggah ke Google Drive.' });
  }
});

// List app-created Google Drive files
app.get('/api/workspace/drive-files', verifyFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const workspaceToken = getWorkspaceBearer(req);
    if (!workspaceToken) {
      res.status(401).json({ error: 'Token Google Drive belum tersedia.' });
      return;
    }
    const listRes = await fetch(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent('trashed = false')}&fields=files(id,name,mimeType,webViewLink,createdTime,size)&orderBy=createdTime desc&pageSize=30`,
      {
        headers: { Authorization: `Bearer ${workspaceToken}` },
      }
    );
    if (!listRes.ok) {
      const errData = await listRes.json().catch(() => ({}));
      res.status(listRes.status).json({ error: errData?.error?.message || 'Gagal membaca daftar file Google Drive.' });
      return;
    }
    const data = await listRes.json();
    res.json({ files: data.files || [] });
  } catch (err) {
    console.error('Drive list error:', err);
    res.status(500).json({ error: 'Gagal memuat file Google Drive.' });
  }
});

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;
  const prodStatic = shouldUseProductionStatic();

  if (!prodStatic) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath, { maxAge: '1h' }));
    app.get('*', (_req, res) => {
      if (fs.existsSync(distIndexPath)) {
        res.sendFile(distIndexPath);
      } else {
        res.status(503).send('SIPENA SMP build artifact (dist/index.html) belum tersedia.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `SIPENA SMP server running on http://0.0.0.0:${PORT} (${prodStatic ? 'production-static' : 'vite-dev'})`
    );
  });
}

startServer();
