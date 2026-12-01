import {
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { sanitizeId } from './firestoreService';
import firebaseConfig from '../../firebase-applet-config.json';

export const BACKUP_FORMAT_VERSION = 'sipena-smp-backup-v1' as const;

export const PUBLIC_CATALOG_COLLECTIONS = [
  'schools',
  'riasec_questions',
  'admission_rules',
  'smk_weights',
  'piagam_scoring',
  'spmb_settings',
  'spmb_schedules',
  'spmb_score_ranges',
] as const;

export const STUDENT_BOUND_COLLECTIONS = [
  'students',
  'academic_rapors',
  'academic_tkas',
  'achievements',
  'riasec_attempts',
  'locations',
  'social_profiles',
  'recommendations',
  'parent_approvals',
] as const;

export type BackupCollectionName =
  | (typeof PUBLIC_CATALOG_COLLECTIONS)[number]
  | (typeof STUDENT_BOUND_COLLECTIONS)[number]
  | 'counseling_cases';

export interface SipenaBackupArchiveV1 {
  format: typeof BACKUP_FORMAT_VERSION;
  exportedAt: string;
  sourceProjectId: string;
  exportedByEmail: string;
  includeCounseling: boolean;
  counts: Record<string, number>;
  collections: Record<BackupCollectionName, Record<string, unknown>[]>;
}

const ALLOWED_FIELDS_BY_COLLECTION: Record<BackupCollectionName, string[]> = {
  students: [
    'id',
    'nisn',
    'name',
    'grade',
    'classSection',
    'academicYear',
    'birthDate',
    'gender',
    'province',
    'regencyCity',
    'district',
    'schoolOrigin',
    'careerGoal',
    'whatsappNumber',
    'parentWhatsapp',
    'ownerUid',
    'parentUid',
    'authorizedUids',
  ],
  academic_rapors: [
    'id',
    'studentId',
    'semester',
    'academicYear',
    'subjects',
    'totalScore',
    'averageScore',
    'leadershipPredicate',
    'ownerUid',
    'authorizedUids',
  ],
  academic_tkas: [
    'studentId',
    'hasTkaScore',
    'bahasaIndonesia',
    'matematika',
    'additionalSubjects',
    'averageTka',
    'ownerUid',
    'authorizedUids',
  ],
  achievements: [
    'id',
    'studentId',
    'category',
    'title',
    'level',
    'rank',
    'certificateYear',
    'isCuratedPuspresnas',
    'score',
    'driveFileUrl',
    'ownerUid',
    'authorizedUids',
  ],
  riasec_attempts: [
    'id',
    'studentId',
    'scores',
    'topCode',
    'ipaIpsBahasa',
    'fourClusters',
    'smkClusters',
    'ownerUid',
    'authorizedUids',
  ],
  locations: [
    'studentId',
    'latitude',
    'longitude',
    'addressText',
    'district',
    'regencyCity',
    'province',
    'kkDurationMonths',
    'hasCompleteAddress',
    'frontHousePhotoUrl',
    'landmarkNote',
    'detectedRayonCode',
    'ownerUid',
    'authorizedUids',
  ],
  social_profiles: [
    'studentId',
    'desilDtsen',
    'pkhStatus',
    'sembakoStatus',
    'pbiJkStatus',
    'kipPipStatus',
    'mbkType',
    'cibiIqScore',
    'cibiAssessmentMode',
    'notes',
    'ownerUid',
    'authorizedUids',
  ],
  recommendations: [
    'studentId',
    'academicYear',
    'targetChoices',
    'realistisChoices',
    'alternatifChoices',
    'geminiSummary',
    'ownerUid',
    'authorizedUids',
  ],
  parent_approvals: [
    'id',
    'studentId',
    'parentUid',
    'parentName',
    'plannedLevel',
    'studentProvince',
    'schoolChoices',
    'selectedSchools',
    'intendedUniversity',
    'intendedMajor',
    'status',
    'parentNotes',
    'authorizedUids',
  ],
  schools: [
    'id',
    'npsn',
    'name',
    'level',
    'status',
    'isMaung',
    'province',
    'cabangDinas',
    'regencyCity',
    'district',
    'rayonCodes',
    'latitude',
    'longitude',
    'majors',
    'isVerifiedOfficial',
    'visibility',
  ],
  riasec_questions: ['id', 'order', 'dimension', 'statement', 'sourceRef', 'isActive', 'visibility'],
  admission_rules: [
    'id',
    'academicYear',
    'province',
    'trackCode',
    'title',
    'sourceDocument',
    'quotas',
    'pathwayWeights',
    'minRaporAvg',
    'isActive',
    'visibility',
  ],
  smk_weights: [
    'id',
    'indexNo',
    'bidangKeahlian',
    'programKeahlian',
    'weights',
    'isRombelCapped',
    'isOfficialFromDeck',
    'visibility',
  ],
  piagam_scoring: ['id', 'category', 'level', 'rank', 'points', 'visibility'],
  spmb_settings: [
    'id',
    'academicYear',
    'referenceDocument',
    'maungReference',
    'timelineTitle',
    'timelineSourceLabel',
    'visibility',
  ],
  spmb_schedules: ['id', 'order', 'stage', 'dates', 'track', 'visibility'],
  spmb_score_ranges: [
    'id',
    'schoolId',
    'schoolName',
    'regencyCity',
    'cabangDinas',
    'level',
    'pathway',
    'majorOrGroup',
    'academicYear',
    'lowestScore',
    'highestScore',
    'scoreUnit',
    'quota',
    'sourceUrl',
    'isVerifiedPortal',
    'notes',
    'visibility',
  ],
  counseling_cases: [
    'id',
    'studentId',
    'studentName',
    'classSection',
    'channel',
    'topic',
    'urgency',
    'status',
    'parentVisible',
    'studentUid',
    'bkUid',
    'authorizedUids',
  ],
};

function toPlainJsonValue(value: unknown): unknown {
  if (value === null || value === undefined) return undefined;
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  if (Array.isArray(value)) {
    return value.map((item) => toPlainJsonValue(item)).filter((item) => item !== undefined);
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const converted = toPlainJsonValue(v);
      if (converted !== undefined) {
        out[k] = converted;
      }
    }
    return out;
  }
  return value;
}

function pickAllowedFields(
  raw: Record<string, unknown>,
  colName: BackupCollectionName
): Record<string, unknown> {
  const allowed = new Set(ALLOWED_FIELDS_BY_COLLECTION[colName]);
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(raw)) {
    if (allowed.has(key) && val !== undefined && val !== null) {
      out[key] = val;
    }
  }
  return out;
}

export async function exportFullAppBackup(params: {
  actorUid: string;
  actorEmail: string;
  isBootstrappedSuperAdmin: boolean;
  includeCounseling: boolean;
}): Promise<{ archive: SipenaBackupArchiveV1; jsonString: string; fileName: string; totalDocs: number }> {
  try {
    const collectionsData: Record<BackupCollectionName, Record<string, unknown>[]> = {
      students: [],
      academic_rapors: [],
      academic_tkas: [],
      achievements: [],
      riasec_attempts: [],
      locations: [],
      social_profiles: [],
      recommendations: [],
      parent_approvals: [],
      schools: [],
      riasec_questions: [],
      admission_rules: [],
      smk_weights: [],
      piagam_scoring: [],
      spmb_settings: [],
      spmb_schedules: [],
      spmb_score_ranges: [],
      counseling_cases: [],
    };

    const counts: Record<string, number> = {};

    await Promise.all(
      PUBLIC_CATALOG_COLLECTIONS.map(async (colName) => {
        const snap = await getDocs(
          query(collection(db, colName), where('visibility', '==', 'SCHOOL_PUBLIC'))
        );
        const docs = snap.docs.map((d) => ({
          id: d.id,
          ...(toPlainJsonValue(d.data()) as Record<string, unknown>),
        }));
        collectionsData[colName] = docs;
        counts[colName] = docs.length;
      })
    );

    const privateTargets: BackupCollectionName[] = params.includeCounseling
      ? [...STUDENT_BOUND_COLLECTIONS, 'counseling_cases']
      : [...STUDENT_BOUND_COLLECTIONS];

    await Promise.all(
      privateTargets.map(async (colName) => {
        const q = params.isBootstrappedSuperAdmin
          ? collection(db, colName)
          : query(collection(db, colName), where('authorizedUids', 'array-contains', params.actorUid));
        const snap = await getDocs(q);
        const docs = snap.docs.map((d) => {
          const plain = toPlainJsonValue(d.data()) as Record<string, unknown>;
          return {
            ...plain,
            __docId: d.id,
          };
        });
        collectionsData[colName] = docs;
        counts[colName] = docs.length;
      })
    );

    if (!params.includeCounseling) {
      counts.counseling_cases = 0;
    }

    const totalDocs = Object.values(counts).reduce((acc, n) => acc + n, 0);
    const archive: SipenaBackupArchiveV1 = {
      format: BACKUP_FORMAT_VERSION,
      exportedAt: new Date().toISOString(),
      sourceProjectId: (firebaseConfig as { projectId?: string }).projectId || 'sipena-smp',
      exportedByEmail: params.actorEmail,
      includeCounseling: params.includeCounseling,
      counts,
      collections: collectionsData,
    };

    const dateTag = new Date().toISOString().slice(0, 10);
    return {
      archive,
      jsonString: JSON.stringify(archive, null, 2),
      fileName: `SIPENA_SMP_Backup_Lengkap_${dateTag}.json`,
      totalDocs,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'full_backup_export');
  }
}

export function parseAndValidateBackupFile(rawText: string): {
  archive: SipenaBackupArchiveV1;
  summary: {
    exportedAt: string;
    sourceProjectId: string;
    exportedByEmail: string;
    totalDocs: number;
    counts: Record<string, number>;
  };
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('File bukan format JSON yang valid.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Struktur file cadangan tidak valid.');
  }

  const candidate = parsed as Partial<SipenaBackupArchiveV1>;
  if (candidate.format !== BACKUP_FORMAT_VERSION || !candidate.collections || typeof candidate.collections !== 'object') {
    throw new Error('Format cadangan tidak dikenali. Gunakan file .json hasil ekspor SIPENA SMP.');
  }

  const allCollectionNames: BackupCollectionName[] = [
    ...PUBLIC_CATALOG_COLLECTIONS,
    ...STUDENT_BOUND_COLLECTIONS,
    'counseling_cases',
  ];

  const counts: Record<string, number> = {};
  let totalDocs = 0;
  for (const name of allCollectionNames) {
    const arr = (candidate.collections as Record<string, unknown>)[name];
    const len = Array.isArray(arr) ? arr.length : 0;
    counts[name] = len;
    totalDocs += len;
  }

  if (totalDocs === 0) {
    throw new Error('File cadangan valid, namun tidak berisi dokumen untuk dipulihkan.');
  }

  return {
    archive: candidate as SipenaBackupArchiveV1,
    summary: {
      exportedAt: String(candidate.exportedAt || '-'),
      sourceProjectId: String(candidate.sourceProjectId || '-'),
      exportedByEmail: String(candidate.exportedByEmail || '-'),
      totalDocs,
      counts,
    },
  };
}

export async function restoreFullAppBackup(params: {
  archive: SipenaBackupArchiveV1;
  targetUid: string;
  includeCounseling: boolean;
}): Promise<{ restoredTotal: number; counts: Record<string, number> }> {
  const { archive, targetUid, includeCounseling } = params;
  const restoredCounts: Record<string, number> = {};
  let restoredTotal = 0;

  try {
    const allTargets: BackupCollectionName[] = [
      ...PUBLIC_CATALOG_COLLECTIONS,
      ...STUDENT_BOUND_COLLECTIONS,
      ...(includeCounseling ? (['counseling_cases'] as const) : []),
    ];

    const pendingWrites: Array<{ colName: BackupCollectionName; docId: string; payload: Record<string, unknown> }> = [];

    for (const colName of allTargets) {
      const items = archive.collections[colName];
      if (!Array.isArray(items) || items.length === 0) {
        restoredCounts[colName] = 0;
        continue;
      }

      // Inspect existing doc IDs on target DB so updates preserve immutable createdAt / ownerUid rules
      const existingSnap = await getDocs(collection(db, colName));
      const existingMap = new Map(existingSnap.docs.map((d) => [d.id, d.data()]));

      let countForCol = 0;
      for (const rawItem of items) {
        if (!rawItem || typeof rawItem !== 'object') continue;
        const itemObj = rawItem as Record<string, unknown>;
        const rawDocId = String(itemObj.__docId || itemObj.id || itemObj.studentId || '').trim();
        if (!rawDocId) continue;
        const docId = sanitizeId(rawDocId);

        const sanitized = pickAllowedFields(itemObj, colName);
        const existing = existingMap.get(docId);

        if ((PUBLIC_CATALOG_COLLECTIONS as readonly string[]).includes(colName)) {
          sanitized.visibility = 'SCHOOL_PUBLIC';
          sanitized.updatedAt = serverTimestamp();
          if (colName === 'schools') {
            sanitized.id = docId;
            sanitized.createdAt = existing?.createdAt || serverTimestamp();
          } else if (
            colName === 'riasec_questions' ||
            colName === 'admission_rules' ||
            colName === 'smk_weights' ||
            colName === 'piagam_scoring' ||
            colName === 'spmb_settings' ||
            colName === 'spmb_schedules' ||
            colName === 'spmb_score_ranges'
          ) {
            sanitized.id = docId;
          }
        } else if (colName === 'counseling_cases') {
          sanitized.id = docId;
          sanitized.studentUid = existing?.studentUid || targetUid;
          sanitized.channel = sanitized.channel || 'GURU_BK';
          sanitized.authorizedUids = Array.from(
            new Set([...(Array.isArray(existing?.authorizedUids) ? existing.authorizedUids : []), targetUid])
          ).slice(0, 20);
          sanitized.createdAt = existing?.createdAt || serverTimestamp();
          sanitized.updatedAt = serverTimestamp();
        } else if (colName === 'parent_approvals') {
          sanitized.id = docId;
          sanitized.parentUid = existing?.parentUid || targetUid;
          sanitized.authorizedUids = Array.from(
            new Set([...(Array.isArray(existing?.authorizedUids) ? existing.authorizedUids : []), targetUid])
          ).slice(0, 12);
          sanitized.createdAt = existing?.createdAt || serverTimestamp();
          sanitized.updatedAt = serverTimestamp();
        } else {
          // Student-bound collections with ownerUid & authorizedUids
          const ownerUid = existing?.ownerUid || targetUid;
          sanitized.ownerUid = ownerUid;
          sanitized.authorizedUids = Array.from(
            new Set([
              ...(Array.isArray(existing?.authorizedUids) ? existing.authorizedUids : []),
              ownerUid,
              targetUid,
            ])
          ).slice(0, 16);
          if (colName === 'students' || colName === 'academic_rapors' || colName === 'achievements' || colName === 'riasec_attempts') {
            sanitized.id = docId;
          } else {
            sanitized.studentId = docId;
          }
          sanitized.createdAt = existing?.createdAt || serverTimestamp();
          sanitized.updatedAt = serverTimestamp();
        }

        pendingWrites.push({ colName, docId, payload: sanitized });
        countForCol++;
      }

      restoredCounts[colName] = countForCol;
      restoredTotal += countForCol;
    }

    // Write in safe batches of <= 200 operations per commit
    for (let i = 0; i < pendingWrites.length; i += 200) {
      const batch = writeBatch(db);
      for (const op of pendingWrites.slice(i, i + 200)) {
        batch.set(doc(db, op.colName, op.docId), op.payload);
      }
      await batch.commit();
    }

    return { restoredTotal, counts: restoredCounts };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'full_backup_restore');
  }
}
