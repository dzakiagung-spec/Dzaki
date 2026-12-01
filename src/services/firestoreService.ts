import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import {
  BOOTSTRAPPED_SUPER_ADMIN_EMAIL,
  OperationType,
  db,
  handleFirestoreError,
} from '../lib/firebase';
import {
  AcademicRapor,
  AcademicTka,
  Achievement,
  AdmissionRule,
  ConsultationNotification,
  CounselingCase,
  CounselingChannel,
  CounselingMessage,
  ParentApproval,
  PiagamScoringConfig,
  RecommendationRecord,
  RiasecAttempt,
  RiasecQuestion,
  School,
  SmkWeightConfig,
  SocialProfile,
  SpmbScheduleItem,
  SpmbScoreRange,
  SpmbSettings,
  StaffContact,
  Student,
  StudentLocation,
  SyncLog,
  UserProfile,
  UserRole,
} from '../types/sipena';
import {
  INITIAL_ADMISSION_RULES,
  INITIAL_PIAGAM_SCORING,
  INITIAL_RIASEC_QUESTIONS,
  INITIAL_SCHOOLS,
  INITIAL_SMK_WEIGHTS,
  INITIAL_SPMB_SCORE_RANGES,
  SPMB_2026_TIMELINE,
  SPMB_JABAR_PORTAL_URL,
} from '../data/officialSeeds';
import { computeSemesterRaporTotals, detectRayonFromDistrict } from '../utils/calculations';

export const DEFAULT_SPMB_SETTINGS: Omit<SpmbSettings, 'updatedAt'> = {
  id: 'active',
  academicYear: '2026/2027',
  referenceDocument: 'Kepgub Jabar 420/Kep.207-Disdik/2026 & Sekolah MAUNG',
  maungReference: 'Kepgub 421/Kep.210-Disdik/2026',
  timelineTitle: 'Jadwal Resmi SPMB & Sekolah MAUNG Jabar',
  timelineSourceLabel: 'Input Manual Admin / Materi Juklak',
  visibility: 'SCHOOL_PUBLIC',
};

export function sanitizeId(raw: string): string {
  return raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 120) || `id_${Date.now()}`;
}

const STAFF_ROLES: UserRole[] = ['SUPER_ADMIN', 'ADMIN', 'GURU_BK', 'WALI_KELAS', 'GURU_WALI'];

export async function upsertStaffContact(contact: Omit<StaffContact, 'updatedAt'>): Promise<void> {
  if (!STAFF_ROLES.includes(contact.role)) return;
  const path = `staff_contacts/${contact.uid}`;
  try {
    const payload: Record<string, unknown> = {
      uid: contact.uid,
      displayName: (contact.displayName || 'Staf Sekolah').trim().slice(0, 120),
      role: contact.role,
      assignedClasses: Array.isArray(contact.assignedClasses) ? contact.assignedClasses.slice(0, 35) : [],
      visibility: 'SCHOOL_PUBLIC',
      updatedAt: serverTimestamp(),
    };
    if (contact.whatsappNumber && contact.whatsappNumber.trim()) {
      payload.whatsappNumber = contact.whatsappNumber.trim().slice(0, 24);
    }
    await setDoc(doc(db, 'staff_contacts', contact.uid), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const bootstrapRef = doc(db, 'system_config', 'bootstrap');
    const [snap, bootSnap] = await Promise.all([
      getDoc(ref),
      getDoc(bootstrapRef).catch(() => null),
    ]);

    const isHardcodedSuperAdmin =
      user.email?.toLowerCase() === BOOTSTRAPPED_SUPER_ADMIN_EMAIL.toLowerCase() &&
      user.emailVerified;

    let isClaimedOwner =
      Boolean(bootSnap?.exists()) && bootSnap?.data()?.ownerUid === user.uid;

    // On a brand-new empty Firestore database (fresh account migration), first verified user claims Super Admin automatically
    if (!isHardcodedSuperAdmin && !isClaimedOwner && user.emailVerified && bootSnap && !bootSnap.exists()) {
      try {
        await setDoc(bootstrapRef, {
          ownerUid: user.uid,
          ownerEmail: (user.email || `${user.uid}@sipena.local`).slice(0, 200),
          claimedAt: serverTimestamp(),
        });
        isClaimedOwner = true;
      } catch {
        // Expected on an already-initialized database (spmb_settings/active already exists)
        isClaimedOwner = false;
      }
    }

    const isSuperAdminAccount = isHardcodedSuperAdmin || isClaimedOwner;

    if (snap.exists()) {
      let existing = snap.data() as UserProfile;
      if (isSuperAdminAccount && existing.role !== 'SUPER_ADMIN') {
        await updateDoc(ref, {
          role: 'SUPER_ADMIN',
          updatedAt: serverTimestamp(),
        });
        existing = { ...existing, role: 'SUPER_ADMIN' };
      }
      if (STAFF_ROLES.includes(existing.role) && existing.isActive) {
        await upsertStaffContact({
          uid: existing.uid,
          displayName: existing.displayName,
          role: existing.role,
          assignedClasses: existing.assignedClasses || [],
          whatsappNumber: existing.whatsappNumber,
          visibility: 'SCHOOL_PUBLIC',
        });
      }
      return existing;
    }

    const newProfile: UserProfile = {
      uid: user.uid,
      email: (user.email || `${user.uid}@sipena.local`).slice(0, 200),
      displayName: (user.displayName || user.email?.split('@')[0] || 'Pengguna SIPENA').slice(0, 120),
      role: isSuperAdminAccount ? 'SUPER_ADMIN' : 'SISWA',
      assignedClasses: [],
      linkedStudentIds: [],
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, newProfile);
    if (STAFF_ROLES.includes(newProfile.role)) {
      await upsertStaffContact({
        uid: newProfile.uid,
        displayName: newProfile.displayName,
        role: newProfile.role,
        assignedClasses: [],
        visibility: 'SCHOOL_PUBLIC',
      });
    }
    return newProfile;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function seedOfficialCatalogsIfEmpty(): Promise<{ seeded: boolean; counts: Record<string, number> }> {
  const counts: Record<string, number> = {
    schools: 0,
    admission_rules: 0,
    smk_weights: 0,
    piagam_scoring: 0,
    riasec_questions: 0,
    spmb_score_ranges: 0,
  };

  try {
    const [schoolsSnap, rulesSnap, smkSnap, piagamSnap, riasecSnap, spmbRangesSnap] = await Promise.all([
      getDocs(query(collection(db, 'schools'), where('visibility', '==', 'SCHOOL_PUBLIC'))),
      getDocs(query(collection(db, 'admission_rules'), where('visibility', '==', 'SCHOOL_PUBLIC'))),
      getDocs(query(collection(db, 'smk_weights'), where('visibility', '==', 'SCHOOL_PUBLIC'))),
      getDocs(query(collection(db, 'piagam_scoring'), where('visibility', '==', 'SCHOOL_PUBLIC'))),
      getDocs(query(collection(db, 'riasec_questions'), where('visibility', '==', 'SCHOOL_PUBLIC'))),
      getDocs(query(collection(db, 'spmb_score_ranges'), where('visibility', '==', 'SCHOOL_PUBLIC'))),
    ]);

    let seededAny = false;

    const existingSchoolMap = new Map(schoolsSnap.docs.map((d) => [d.id, d.data() as Partial<School>]));
    const COORDINATE_PATCH_IDS = new Set(['sman_1_gegesik', 'sman_1_arjawinangun']);
    const schoolsToWrite = INITIAL_SCHOOLS.filter((s) => {
      const prev = existingSchoolMap.get(s.id);
      if (!prev) return true;
      if (
        COORDINATE_PATCH_IDS.has(s.id) &&
        (Math.abs((prev.latitude ?? 0) - s.latitude) > 0.002 || Math.abs((prev.longitude ?? 0) - s.longitude) > 0.002)
      ) {
        return true;
      }
      return false;
    });
    if (schoolsToWrite.length > 0) {
      seededAny = true;
      for (let i = 0; i < schoolsToWrite.length; i += 300) {
        const batch = writeBatch(db);
        for (const s of schoolsToWrite.slice(i, i + 300)) {
          const prev = existingSchoolMap.get(s.id);
          batch.set(doc(db, 'schools', s.id), {
            ...s,
            createdAt: prev?.createdAt || serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          counts.schools++;
        }
        await batch.commit();
      }
    }

    if (rulesSnap.empty) {
      seededAny = true;
      const batch = writeBatch(db);
      for (const r of INITIAL_ADMISSION_RULES) {
        batch.set(doc(db, 'admission_rules', r.id), {
          ...r,
          updatedAt: serverTimestamp(),
        });
        counts.admission_rules++;
      }
      await batch.commit();
    }

    const existingSmkIds = new Set(smkSnap.docs.map((d) => d.id));
    const missingSmk = INITIAL_SMK_WEIGHTS.filter((w) => !existingSmkIds.has(w.id));
    if (missingSmk.length > 0) {
      seededAny = true;
      for (let i = 0; i < missingSmk.length; i += 300) {
        const batch = writeBatch(db);
        for (const w of missingSmk.slice(i, i + 300)) {
          batch.set(doc(db, 'smk_weights', w.id), {
            ...w,
            updatedAt: serverTimestamp(),
          });
          counts.smk_weights++;
        }
        await batch.commit();
      }
    }

    if (piagamSnap.empty) {
      seededAny = true;
      const batch = writeBatch(db);
      for (const p of INITIAL_PIAGAM_SCORING) {
        batch.set(doc(db, 'piagam_scoring', p.id), {
          ...p,
          updatedAt: serverTimestamp(),
        });
        counts.piagam_scoring++;
      }
      await batch.commit();
    }

    if (riasecSnap.empty) {
      seededAny = true;
      const batch = writeBatch(db);
      for (const q of INITIAL_RIASEC_QUESTIONS) {
        batch.set(doc(db, 'riasec_questions', q.id), {
          ...q,
          updatedAt: serverTimestamp(),
        });
        counts.riasec_questions++;
      }
      await batch.commit();
    }

    const LEGACY_PLACEHOLDERS = new Set([
      'Nautika Kapal Penangkap Ikan & TJKT',
      'PPLG / Akuntansi & Keuangan Lembaga',
      'PPLG / TJKT / Teknik Otomotif',
      'Prestasi Nilai Rapor / MAUNG',
    ]);
    const existingRangeMap = new Map(spmbRangesSnap.docs.map((d) => [d.id, d.data() as Partial<SpmbScoreRange>]));
    const missingRanges = INITIAL_SPMB_SCORE_RANGES.filter((r) => {
      const prev = existingRangeMap.get(r.id);
      if (!prev) return true;
      return LEGACY_PLACEHOLDERS.has(prev.majorOrGroup || '') || LEGACY_PLACEHOLDERS.has(prev.pathway || '');
    });
    if (missingRanges.length > 0) {
      seededAny = true;
      for (let i = 0; i < missingRanges.length; i += 350) {
        const batch = writeBatch(db);
        const slice = missingRanges.slice(i, i + 350);
        for (const r of slice) {
          batch.set(doc(db, 'spmb_score_ranges', r.id), {
            ...r,
            updatedAt: serverTimestamp(),
          });
          counts.spmb_score_ranges++;
        }
        await batch.commit();
      }
    }

    const settingsSnap = await getDoc(doc(db, 'spmb_settings', 'active'));
    if (!settingsSnap.exists()) {
      seededAny = true;
      const batch = writeBatch(db);
      batch.set(doc(db, 'spmb_settings', 'active'), {
        ...DEFAULT_SPMB_SETTINGS,
        updatedAt: serverTimestamp(),
      });
      const existingSchedules = await getDocs(
        query(collection(db, 'spmb_schedules'), where('visibility', '==', 'SCHOOL_PUBLIC'))
      );
      if (existingSchedules.empty) {
        SPMB_2026_TIMELINE.forEach((item, idx) => {
          const sid = `sched_${String(idx + 1).padStart(2, '0')}`;
          batch.set(doc(db, 'spmb_schedules', sid), {
            id: sid,
            order: idx + 1,
            stage: item.stage,
            dates: item.dates,
            track: item.track,
            visibility: 'SCHOOL_PUBLIC',
            updatedAt: serverTimestamp(),
          });
        });
      }
      await batch.commit();
    }

    return { seeded: seededAny, counts };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'catalogs_seed');
  }
}

export async function seedSampleStudentsForSchool(actorUid: string): Promise<number> {
  try {
    const existingSnap = await getDocs(
      query(collection(db, 'students'), where('authorizedUids', 'array-contains', actorUid))
    );
    if (!existingSnap.empty) return 0;

    const samples: Array<{
      id: string;
      nisn: string;
      name: string;
      grade: 7 | 8 | 9;
      classSection: string;
      birthDate: string;
      gender: 'L' | 'P';
      district: string;
      careerGoal: string;
      desil: number;
      hasTka: boolean;
      bindoTka: number;
      matTka: number;
      baseRapor: number;
      lat: number;
      lng: number;
      riasecTop: string;
      riasecScores: { R: number; I: number; A: number; S: number; E: number; C: number };
    }> = [
      {
        id: 'stu_9a_rafli',
        nisn: '0114892011',
        name: 'Muhammad Rafli Pratama',
        grade: 9,
        classSection: '9A',
        birthDate: '2011-05-14',
        gender: 'L',
        district: 'Gegesik',
        careerGoal: 'Teknik Informatika / SMAN 1 Palimanan (MAUNG)',
        desil: 6,
        hasTka: true,
        bindoTka: 88,
        matTka: 92,
        baseRapor: 88,
        lat: -6.6437,
        lng: 108.4165,
        riasecTop: 'IRC',
        riasecScores: { R: 28, I: 33, A: 16, S: 20, E: 21, C: 26 },
      },
      {
        id: 'stu_9c_siti',
        nisn: '0114892045',
        name: 'Siti Nurhaliza Putri',
        grade: 9,
        classSection: '9C',
        birthDate: '2011-08-22',
        gender: 'P',
        district: 'Gegesik',
        careerGoal: 'Kedokteran / Kesehatan Masyarakat',
        desil: 1,
        hasTka: false,
        bindoTka: 0,
        matTka: 0,
        baseRapor: 84,
        lat: -6.6292,
        lng: 108.4015,
        riasecTop: 'ISA',
        riasecScores: { R: 17, I: 31, A: 24, S: 30, E: 19, C: 22 },
      },
      {
        id: 'stu_9f_bagas',
        nisn: '0114892089',
        name: 'Bagas Aditya Nugroho',
        grade: 9,
        classSection: '9F',
        birthDate: '2011-02-09',
        gender: 'L',
        district: 'Arjawinangun',
        careerGoal: 'Teknik Mesin & Kelautan SMKN 1 Mundu',
        desil: 3,
        hasTka: false,
        bindoTka: 0,
        matTka: 0,
        baseRapor: 81,
        lat: -6.6512,
        lng: 108.4128,
        riasecTop: 'RIE',
        riasecScores: { R: 34, I: 27, A: 14, S: 18, E: 23, C: 20 },
      },
      {
        id: 'stu_8b_nadia',
        nisn: '0125981034',
        name: 'Nadia Azzahra',
        grade: 8,
        classSection: '8B',
        birthDate: '2012-10-03',
        gender: 'P',
        district: 'Susukan',
        careerGoal: 'Desain Komunikasi Visual & Bahasa',
        desil: 7,
        hasTka: false,
        bindoTka: 0,
        matTka: 0,
        baseRapor: 86,
        lat: -6.6498,
        lng: 108.3662,
        riasecTop: 'ASE',
        riasecScores: { R: 15, I: 21, A: 33, S: 29, E: 25, C: 18 },
      },
      {
        id: 'stu_7a_dimas',
        nisn: '0136712008',
        name: 'Dimas Saputra Wijaya',
        grade: 7,
        classSection: '7A',
        birthDate: '2013-07-19',
        gender: 'L',
        district: 'Kaliwedi',
        careerGoal: 'Akuntansi & Manajemen Bisnis',
        desil: 4,
        hasTka: false,
        bindoTka: 0,
        matTka: 0,
        baseRapor: 83,
        lat: -6.6184,
        lng: 108.3811,
        riasecTop: 'CES',
        riasecScores: { R: 19, I: 22, A: 17, S: 25, E: 28, C: 32 },
      },
    ];

    const batch = writeBatch(db);
    for (const s of samples) {
      const authUids = [actorUid];
      const studentDoc: Student = {
        id: s.id,
        nisn: s.nisn,
        name: s.name,
        grade: s.grade,
        classSection: s.classSection,
        academicYear: '2026/2027',
        birthDate: s.birthDate,
        gender: s.gender,
        province: 'Jawa Barat',
        regencyCity: 'Kabupaten Cirebon',
        district: s.district,
        schoolOrigin: 'SMPN 1 Gegesik',
        careerGoal: s.careerGoal,
        ownerUid: actorUid,
        authorizedUids: authUids,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      batch.set(doc(db, 'students', s.id), studentDoc);

      const maxSem = s.grade === 9 ? 5 : s.grade === 8 ? 3 : 1;
      for (let sem = 1; sem <= maxSem; sem++) {
        const offset = sem - 1;
        const subjects = {
          pai: Math.min(98, s.baseRapor + 1),
          ppkn: Math.min(98, s.baseRapor),
          bindo: Math.min(98, s.baseRapor + offset),
          mat: Math.min(98, s.baseRapor + (s.riasecTop.includes('I') ? 3 : 0)),
          ipa: Math.min(98, s.baseRapor + (s.riasecTop.includes('I') ? 2 : 0)),
          ips: Math.min(98, s.baseRapor + (s.riasecTop.includes('E') || s.riasecTop.includes('S') ? 2 : 0)),
          bing: Math.min(98, s.baseRapor + 1),
          pjok: Math.min(98, s.baseRapor + 2),
          informatika: Math.min(98, s.baseRapor + 2),
          seniPrakarya: Math.min(98, s.baseRapor + 1),
        };
        const { totalScore, averageScore } = computeSemesterRaporTotals(subjects);
        const recId = `${s.id}_sem${sem}`;
        batch.set(doc(db, 'academic_rapors', recId), {
          id: recId,
          studentId: s.id,
          semester: sem as 1 | 2 | 3 | 4 | 5,
          academicYear: '2026/2027',
          subjects,
          totalScore,
          averageScore,
          leadershipPredicate: s.id === 'stu_9a_rafli' ? 'SANGAT_BAIK' : 'BAIK',
          ownerUid: actorUid,
          authorizedUids: authUids,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const avgTka = s.hasTka ? Number(((s.bindoTka + s.matTka) / 2).toFixed(2)) : 0;
      batch.set(doc(db, 'academic_tkas', s.id), {
        studentId: s.id,
        hasTkaScore: s.hasTka,
        bahasaIndonesia: s.bindoTka,
        matematika: s.matTka,
        additionalSubjects: [],
        averageTka: avgTka,
        ownerUid: actorUid,
        authorizedUids: authUids,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const rayon = detectRayonFromDistrict('Kabupaten Cirebon', s.district) || 'KAB_CIREBON_RAYON_BARAT';
      batch.set(doc(db, 'locations', s.id), {
        studentId: s.id,
        latitude: s.lat,
        longitude: s.lng,
        addressText: `Desa ${s.district}, Kec. ${s.district}, Kab. Cirebon`,
        district: s.district,
        regencyCity: 'Kabupaten Cirebon',
        province: 'Jawa Barat',
        kkDurationMonths: 36,
        hasCompleteAddress: true,
        detectedRayonCode: rayon,
        ownerUid: actorUid,
        authorizedUids: authUids,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'social_profiles', s.id), {
        studentId: s.id,
        desilDtsen: s.desil,
        pkhStatus: s.desil <= 3,
        sembakoStatus: s.desil <= 4,
        pbiJkStatus: s.desil <= 5,
        kipPipStatus: s.desil <= 4,
        mbkType: 'NONE',
        cibiIqScore: 0,
        cibiAssessmentMode: 'NONE',
        notes: s.desil <= 5 ? 'Data terverifikasi DTSEN' : 'Jalur Reguler',
        ownerUid: actorUid,
        authorizedUids: authUids,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'riasec_attempts', `${s.id}_riasec`), {
        id: `${s.id}_riasec`,
        studentId: s.id,
        scores: s.riasecScores,
        topCode: s.riasecTop,
        ipaIpsBahasa: s.riasecTop.startsWith('I') || s.riasecTop.startsWith('R') ? 'IPA' : s.riasecTop.startsWith('A') ? 'Bahasa & Humaniora' : 'IPS',
        fourClusters: s.riasecTop.startsWith('I')
          ? ['Sains & Kesehatan', 'Teknologi & Rekayasa']
          : s.riasecTop.startsWith('R')
            ? ['Teknologi & Rekayasa', 'Sains & Kesehatan']
            : s.riasecTop.startsWith('A')
              ? ['Humaniora', 'Sosial']
              : ['Sosial', 'Humaniora'],
        smkClusters: s.riasecTop.startsWith('R')
          ? ['Teknologi Manufaktur, Konstruksi & Kemaritiman', 'Teknologi Informasi (PPLG / TJKT)']
          : ['Bisnis, Akuntansi & Manajemen Perkantoran', 'Teknologi Informasi (PPLG / TJKT)'],
        ownerUid: actorUid,
        authorizedUids: authUids,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return samples.length;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'students_seed');
  }
}

export function subscribePublicCatalog<T>(
  collectionName: string,
  onData: (items: T[]) => void
) {
  const q = query(collection(db, collectionName), where('visibility', '==', 'SCHOOL_PUBLIC'));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ ...(d.data() as T), id: d.id })));
    },
    (err) => handleFirestoreError(err, OperationType.LIST, collectionName)
  );
}

export function subscribeAuthorizedCollection<T>(
  collectionName: string,
  uid: string,
  isBootstrappedSuperAdmin: boolean,
  onData: (items: T[]) => void
) {
  const colRef = collection(db, collectionName);
  const q = isBootstrappedSuperAdmin
    ? query(colRef)
    : query(colRef, where('authorizedUids', 'array-contains', uid));

  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ ...(d.data() as T), id: d.id })));
    },
    (err) => handleFirestoreError(err, OperationType.LIST, collectionName)
  );
}

export function subscribeCaseMessages(
  caseId: string,
  uid: string,
  isBootstrappedSuperAdmin: boolean,
  onData: (items: CounselingMessage[]) => void
) {
  const path = `counseling_cases/${caseId}/messages`;
  const colRef = collection(db, path);
  const q = isBootstrappedSuperAdmin
    ? query(colRef, orderBy('createdAt', 'asc'))
    : query(colRef, where('authorizedUids', 'array-contains', uid));

  return onSnapshot(
    q,
    (snap) => {
      const msgs = snap.docs.map((d) => d.data() as CounselingMessage);
      msgs.sort((a, b) => {
        const ta = a.createdAt?.toMillis?.() || 0;
        const tb = b.createdAt?.toMillis?.() || 0;
        return ta - tb;
      });
      onData(msgs);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function saveStudent(student: Omit<Student, 'createdAt' | 'updatedAt'>, isNew: boolean): Promise<void> {
  const id = sanitizeId(student.id);
  const path = `students/${id}`;
  try {
    const ref = doc(db, 'students', id);
    if (isNew) {
      await setDoc(ref, {
        ...student,
        id,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existing = await getDoc(ref);
      const createdAt = existing.exists() ? existing.data().createdAt : serverTimestamp();
      await setDoc(ref, {
        ...student,
        id,
        createdAt,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteStudentRecord(studentId: string): Promise<void> {
  const path = `students/${studentId}`;
  try {
    await deleteDoc(doc(db, 'students', studentId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveAcademicRapor(rapor: Omit<AcademicRapor, 'createdAt' | 'updatedAt'>): Promise<void> {
  const id = sanitizeId(rapor.id);
  const path = `academic_rapors/${id}`;
  try {
    const ref = doc(db, 'academic_rapors', id);
    const snap = await getDoc(ref);
    const createdAt = snap.exists() ? snap.data().createdAt : serverTimestamp();
    await setDoc(ref, {
      ...rapor,
      id,
      createdAt,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveAcademicTka(tka: Omit<AcademicTka, 'createdAt' | 'updatedAt'>): Promise<void> {
  const id = sanitizeId(tka.studentId);
  const path = `academic_tkas/${id}`;
  try {
    const ref = doc(db, 'academic_tkas', id);
    const snap = await getDoc(ref);
    const createdAt = snap.exists() ? snap.data().createdAt : serverTimestamp();
    await setDoc(ref, {
      ...tka,
      studentId: id,
      createdAt,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveAchievement(ach: Omit<Achievement, 'createdAt' | 'updatedAt'>): Promise<void> {
  const id = sanitizeId(ach.id);
  const path = `achievements/${id}`;
  try {
    const ref = doc(db, 'achievements', id);
    const snap = await getDoc(ref);
    const createdAt = snap.exists() ? snap.data().createdAt : serverTimestamp();
    await setDoc(ref, {
      ...ach,
      id,
      createdAt,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveRiasecAttempt(attempt: Omit<RiasecAttempt, 'createdAt' | 'updatedAt'>): Promise<void> {
  const id = sanitizeId(attempt.id);
  const path = `riasec_attempts/${id}`;
  try {
    const ref = doc(db, 'riasec_attempts', id);
    const snap = await getDoc(ref);
    const createdAt = snap.exists() ? snap.data().createdAt : serverTimestamp();
    await setDoc(ref, {
      ...attempt,
      id,
      createdAt,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveRiasecQuestion(q: Omit<RiasecQuestion, 'updatedAt'>): Promise<void> {
  const id = sanitizeId(q.id).slice(0, 64);
  const path = `riasec_questions/${id}`;
  try {
    await setDoc(doc(db, 'riasec_questions', id), {
      id,
      order: Math.max(1, Math.min(200, Math.round(Number(q.order) || 1))),
      dimension: q.dimension,
      statement: q.statement.trim().slice(0, 300),
      sourceRef: (q.sourceRef.trim() || 'Adaptasi Holland RIASEC').slice(0, 120),
      isActive: Boolean(q.isActive),
      visibility: 'SCHOOL_PUBLIC',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteRiasecQuestion(questionId: string): Promise<void> {
  const id = sanitizeId(questionId).slice(0, 64);
  const path = `riasec_questions/${id}`;
  try {
    await deleteDoc(doc(db, 'riasec_questions', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function seedDefaultRiasecQuestions(replaceAll = false): Promise<number> {
  try {
    const existingSnap = await getDocs(
      query(collection(db, 'riasec_questions'), where('visibility', '==', 'SCHOOL_PUBLIC'))
    );
    const existingIds = new Set(existingSnap.docs.map((d) => d.id));
    const batch = writeBatch(db);
    let writeCount = 0;

    if (replaceAll) {
      const defaultIds = new Set(INITIAL_RIASEC_QUESTIONS.map((q) => q.id));
      for (const d of existingSnap.docs) {
        if (!defaultIds.has(d.id)) {
          batch.delete(d.ref);
          writeCount++;
        }
      }
    }

    for (const q of INITIAL_RIASEC_QUESTIONS) {
      if (replaceAll || !existingIds.has(q.id)) {
        batch.set(doc(db, 'riasec_questions', q.id), {
          ...q,
          updatedAt: serverTimestamp(),
        });
        writeCount++;
      }
    }

    if (writeCount > 0) {
      await batch.commit();
    }
    return INITIAL_RIASEC_QUESTIONS.length;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'riasec_questions_seed');
  }
}

export async function saveStudentLocation(loc: Omit<StudentLocation, 'createdAt' | 'updatedAt'>): Promise<void> {
  const id = sanitizeId(loc.studentId);
  const path = `locations/${id}`;
  try {
    const ref = doc(db, 'locations', id);
    const snap = await getDoc(ref);
    const createdAt = snap.exists() ? snap.data().createdAt : serverTimestamp();
    await setDoc(ref, {
      ...loc,
      studentId: id,
      createdAt,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveSocialProfile(profile: Omit<SocialProfile, 'createdAt' | 'updatedAt'>): Promise<void> {
  const id = sanitizeId(profile.studentId);
  const path = `social_profiles/${id}`;
  try {
    const ref = doc(db, 'social_profiles', id);
    const snap = await getDoc(ref);
    const createdAt = snap.exists() ? snap.data().createdAt : serverTimestamp();
    await setDoc(ref, {
      ...profile,
      studentId: id,
      createdAt,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveSchool(school: Omit<School, 'createdAt' | 'updatedAt'>): Promise<void> {
  const id = sanitizeId(school.id);
  const path = `schools/${id}`;
  try {
    const ref = doc(db, 'schools', id);
    const snap = await getDoc(ref);
    const createdAt = snap.exists() ? snap.data().createdAt : serverTimestamp();
    await setDoc(ref, {
      ...school,
      id,
      province: (school.province || 'Jawa Barat').trim().slice(0, 80),
      visibility: 'SCHOOL_PUBLIC',
      createdAt,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveAdmissionRule(rule: Omit<AdmissionRule, 'updatedAt'>): Promise<void> {
  const id = sanitizeId(rule.id);
  const path = `admission_rules/${id}`;
  try {
    await setDoc(doc(db, 'admission_rules', id), {
      ...rule,
      id,
      visibility: 'SCHOOL_PUBLIC',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveSmkWeight(weight: Omit<SmkWeightConfig, 'updatedAt'>): Promise<void> {
  const id = sanitizeId(weight.id);
  const path = `smk_weights/${id}`;
  try {
    await setDoc(doc(db, 'smk_weights', id), {
      ...weight,
      id,
      visibility: 'SCHOOL_PUBLIC',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function savePiagamScoring(item: Omit<PiagamScoringConfig, 'updatedAt'>): Promise<void> {
  const id = sanitizeId(item.id);
  const path = `piagam_scoring/${id}`;
  try {
    await setDoc(doc(db, 'piagam_scoring', id), {
      ...item,
      id,
      visibility: 'SCHOOL_PUBLIC',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveSpmbSettings(
  settings: Omit<SpmbSettings, 'updatedAt'>
): Promise<void> {
  const id = sanitizeId(settings.id || 'active');
  const path = `spmb_settings/${id}`;
  try {
    await setDoc(doc(db, 'spmb_settings', id), {
      id,
      academicYear: settings.academicYear.trim().slice(0, 32),
      referenceDocument: settings.referenceDocument.trim().slice(0, 240),
      maungReference: settings.maungReference.trim().slice(0, 240),
      timelineTitle: settings.timelineTitle.trim().slice(0, 160),
      timelineSourceLabel: settings.timelineSourceLabel.trim().slice(0, 120),
      visibility: 'SCHOOL_PUBLIC',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveSpmbScheduleItem(
  item: Omit<SpmbScheduleItem, 'updatedAt'>
): Promise<void> {
  const id = sanitizeId(item.id);
  const path = `spmb_schedules/${id}`;
  try {
    await setDoc(doc(db, 'spmb_schedules', id), {
      id,
      order: Math.max(0, Math.min(500, Number(item.order) || 1)),
      stage: item.stage.trim().slice(0, 160),
      dates: item.dates.trim().slice(0, 120),
      track: item.track.trim().slice(0, 80),
      visibility: 'SCHOOL_PUBLIC',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteSpmbScheduleItem(scheduleId: string): Promise<void> {
  const id = sanitizeId(scheduleId);
  const path = `spmb_schedules/${id}`;
  try {
    await deleteDoc(doc(db, 'spmb_schedules', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function resetSpmbScheduleToDefault(): Promise<void> {
  try {
    const existing = await getDocs(
      query(collection(db, 'spmb_schedules'), where('visibility', '==', 'SCHOOL_PUBLIC'))
    );
    const batch = writeBatch(db);
    for (const d of existing.docs) {
      batch.delete(d.ref);
    }
    SPMB_2026_TIMELINE.forEach((item, idx) => {
      const sid = `sched_${String(idx + 1).padStart(2, '0')}`;
      batch.set(doc(db, 'spmb_schedules', sid), {
        id: sid,
        order: idx + 1,
        stage: item.stage,
        dates: item.dates,
        track: item.track,
        visibility: 'SCHOOL_PUBLIC',
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'spmb_schedules_reset');
  }
}

export async function saveSpmbScoreRange(item: Omit<SpmbScoreRange, 'updatedAt'>): Promise<void> {
  const id = sanitizeId(item.id);
  const path = `spmb_score_ranges/${id}`;
  const rawLowest = Number(item.lowestScore);
  const rawHighest = Number(item.highestScore);
  const lowestScore = Number.isFinite(rawLowest) ? Math.max(0, Math.min(10000, Number(rawLowest.toFixed(2)))) : 0;
  const highestScore = Number.isFinite(rawHighest)
    ? Math.max(lowestScore, Math.min(10000, Number(rawHighest.toFixed(2))))
    : lowestScore;
  const scoreUnit: SpmbScoreRange['scoreUnit'] =
    item.scoreUnit === 'SKOR_AKHIR' || item.scoreUnit === 'JARAK_METER' ? item.scoreUnit : 'RERATA_NILAI';
  const payload: Record<string, any> = {
    id,
    schoolId: sanitizeId(item.schoolId || item.schoolName),
    schoolName: (item.schoolName || 'Sekolah').trim().slice(0, 160),
    regencyCity: (item.regencyCity || 'Kabupaten Cirebon').trim().slice(0, 100),
    cabangDinas: (item.cabangDinas || 'Wilayah X').trim().slice(0, 40),
    level: ['SMA', 'SMK', 'MA', 'PESANTREN'].includes(item.level) ? item.level : 'SMA',
    pathway: (item.pathway || 'Prestasi Nilai Rapor').trim().slice(0, 120),
    majorOrGroup: (item.majorOrGroup || 'Umum').trim().slice(0, 140),
    academicYear: (item.academicYear || '2026/2027').trim().slice(0, 16),
    lowestScore,
    highestScore,
    scoreUnit,
    quota: Math.max(0, Math.min(5000, Math.round(Number(item.quota) || 0))),
    sourceUrl: (item.sourceUrl?.trim() || SPMB_JABAR_PORTAL_URL).slice(0, 240),
    isVerifiedPortal: Boolean(item.isVerifiedPortal),
    visibility: 'SCHOOL_PUBLIC',
    updatedAt: serverTimestamp(),
  };
  if (item.notes && item.notes.trim()) {
    payload.notes = item.notes.trim().slice(0, 300);
  }
  try {
    await setDoc(doc(db, 'spmb_score_ranges', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteSpmbScoreRange(rangeId: string): Promise<void> {
  const id = sanitizeId(rangeId);
  const path = `spmb_score_ranges/${id}`;
  try {
    await deleteDoc(doc(db, 'spmb_score_ranges', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function seedDefaultSpmbScoreRanges(replaceAll = false): Promise<number> {
  try {
    const existingSnap = await getDocs(
      query(collection(db, 'spmb_score_ranges'), where('visibility', '==', 'SCHOOL_PUBLIC'))
    );
    const existingMap = new Map(existingSnap.docs.map((d) => [d.id, d.data() as Partial<SpmbScoreRange>]));
    const LEGACY_PLACEHOLDERS = new Set([
      'Nautika Kapal Penangkap Ikan & TJKT',
      'PPLG / Akuntansi & Keuangan Lembaga',
      'PPLG / TJKT / Teknik Otomotif',
      'Prestasi Nilai Rapor / MAUNG',
    ]);

    const ops: Array<() => { type: 'delete'; ref: any } | { type: 'set'; item: Omit<SpmbScoreRange, 'updatedAt'> }> = [];

    if (replaceAll) {
      const defaultIds = new Set(INITIAL_SPMB_SCORE_RANGES.map((r) => r.id));
      for (const d of existingSnap.docs) {
        if (!defaultIds.has(d.id)) {
          ops.push(() => ({ type: 'delete', ref: d.ref }));
        }
      }
    }

    for (const r of INITIAL_SPMB_SCORE_RANGES) {
      const prev = existingMap.get(r.id);
      const isLegacy = prev && (LEGACY_PLACEHOLDERS.has(prev.majorOrGroup || '') || LEGACY_PLACEHOLDERS.has(prev.pathway || ''));
      if (replaceAll || !prev || isLegacy) {
        ops.push(() => ({ type: 'set', item: r }));
      }
    }

    for (let i = 0; i < ops.length; i += 350) {
      const batch = writeBatch(db);
      const slice = ops.slice(i, i + 350);
      for (const fn of slice) {
        const op = fn();
        if (op.type === 'delete') {
          batch.delete(op.ref);
        } else {
          batch.set(doc(db, 'spmb_score_ranges', op.item.id), {
            ...op.item,
            updatedAt: serverTimestamp(),
          });
        }
      }
      await batch.commit();
    }
    return INITIAL_SPMB_SCORE_RANGES.length;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'spmb_score_ranges_seed');
  }
}

export async function saveRecommendationRecord(rec: Omit<RecommendationRecord, 'createdAt' | 'updatedAt'>): Promise<void> {
  const id = sanitizeId(rec.studentId);
  const path = `recommendations/${id}`;
  try {
    const ref = doc(db, 'recommendations', id);
    const snap = await getDoc(ref);
    const createdAt = snap.exists() ? snap.data().createdAt : serverTimestamp();
    await setDoc(ref, {
      ...rec,
      studentId: id,
      createdAt,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveCounselingCase(c: Omit<CounselingCase, 'createdAt' | 'updatedAt'>): Promise<void> {
  const id = sanitizeId(c.id);
  const path = `counseling_cases/${id}`;
  try {
    const ref = doc(db, 'counseling_cases', id);
    const snap = await getDoc(ref);
    const createdAt = snap.exists() ? snap.data().createdAt : serverTimestamp();
    await setDoc(ref, {
      ...c,
      channel: c.channel || 'GURU_BK',
      id,
      authorizedUids: Array.from(new Set(c.authorizedUids)).slice(0, 20),
      createdAt,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function sendCounselingMessage(msg: Omit<CounselingMessage, 'createdAt'>): Promise<void> {
  const id = sanitizeId(msg.id);
  const caseId = sanitizeId(msg.caseId);
  const path = `counseling_cases/${caseId}/messages/${id}`;
  try {
    await setDoc(doc(db, path), {
      ...msg,
      id,
      caseId,
      authorizedUids: Array.from(new Set(msg.authorizedUids)).slice(0, 20),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function createConsultationNotification(params: {
  caseId: string;
  channel: CounselingChannel;
  studentId: string;
  studentName: string;
  classSection: string;
  urgency: 'NORMAL' | 'URGENT' | 'DARURAT';
  studentUid: string;
  staffContacts: StaffContact[];
}): Promise<void> {
  const notifId = sanitizeId(`notif_${params.caseId}`);
  const path = `consultation_notifications/${notifId}`;
  const targetRoles =
    params.channel === 'GURU_BK'
      ? ['SUPER_ADMIN', 'GURU_BK', 'WALI_KELAS', 'GURU_WALI']
      : params.channel === 'WALI_KELAS'
        ? ['SUPER_ADMIN', 'WALI_KELAS']
        : ['SUPER_ADMIN', 'GURU_WALI'];

  const recipientSet = new Set<string>([params.studentUid]);
  for (const sc of params.staffContacts) {
    if (sc.role === 'SUPER_ADMIN') {
      recipientSet.add(sc.uid);
    } else if (params.channel === 'GURU_BK') {
      if (sc.role === 'GURU_BK') {
        recipientSet.add(sc.uid);
      } else if (
        (sc.role === 'WALI_KELAS' || sc.role === 'GURU_WALI') &&
        (sc.assignedClasses.length === 0 || sc.assignedClasses.includes(params.classSection))
      ) {
        recipientSet.add(sc.uid);
      }
    } else if (
      sc.role === params.channel &&
      (sc.assignedClasses.length === 0 || sc.assignedClasses.includes(params.classSection))
    ) {
      recipientSet.add(sc.uid);
    }
  }

  try {
    await setDoc(doc(db, 'consultation_notifications', notifId), {
      id: notifId,
      caseId: sanitizeId(params.caseId),
      channel: params.channel,
      studentId: sanitizeId(params.studentId),
      studentName: params.studentName.trim().slice(0, 120),
      classSection: params.classSection.trim().slice(0, 10),
      urgency: params.urgency,
      targetRoles,
      recipientUids: Array.from(recipientSet).slice(0, 30),
      acknowledgedByUids: [],
      studentUid: params.studentUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function acknowledgeConsultationNotification(notifId: string, uid: string): Promise<void> {
  const id = sanitizeId(notifId);
  const path = `consultation_notifications/${id}`;
  try {
    await updateDoc(doc(db, 'consultation_notifications', id), {
      acknowledgedByUids: arrayUnion(uid),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export function subscribeConsultationNotifications(
  uid: string,
  isBootstrappedSuperAdmin: boolean,
  onData: (items: ConsultationNotification[]) => void
) {
  const colRef = collection(db, 'consultation_notifications');
  const q = isBootstrappedSuperAdmin
    ? query(colRef)
    : query(colRef, where('recipientUids', 'array-contains', uid));

  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ ...(d.data() as ConsultationNotification), id: d.id })));
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'consultation_notifications')
  );
}

export function subscribeStaffContacts(onData: (items: StaffContact[]) => void) {
  const q = query(collection(db, 'staff_contacts'), where('visibility', '==', 'SCHOOL_PUBLIC'));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ ...(d.data() as StaffContact), uid: d.id })));
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'staff_contacts')
  );
}

export async function saveParentApproval(approval: Omit<ParentApproval, 'createdAt' | 'updatedAt'>): Promise<void> {
  const id = sanitizeId(approval.id);
  const path = `parent_approvals/${id}`;
  try {
    const ref = doc(db, 'parent_approvals', id);
    const snap = await getDoc(ref);
    const createdAt = snap.exists() ? snap.data().createdAt : serverTimestamp();

    const sanitizedChoices = (approval.schoolChoices || []).slice(0, 3).map((c) => ({
      schoolId: sanitizeId(c.schoolId),
      schoolName: c.schoolName.trim().slice(0, 160),
      level: c.level,
      province: (c.province || 'Jawa Barat').trim().slice(0, 80),
      ...(c.major && c.major.trim() ? { major: c.major.trim().slice(0, 160) } : {}),
    }));

    const payload: Record<string, any> = {
      id,
      studentId: sanitizeId(approval.studentId),
      parentUid: approval.parentUid,
      parentName: (approval.parentName || 'Orang Tua / Wali').trim().slice(0, 120),
      selectedSchools: (approval.selectedSchools || []).slice(0, 3).map((s) => s.trim().slice(0, 220)),
      status: approval.status,
      authorizedUids: Array.from(new Set(approval.authorizedUids)).slice(0, 12),
      createdAt,
      updatedAt: serverTimestamp(),
    };

    if (approval.plannedLevel) payload.plannedLevel = approval.plannedLevel;
    if (approval.studentProvince?.trim()) payload.studentProvince = approval.studentProvince.trim().slice(0, 80);
    if (approval.schoolChoices) payload.schoolChoices = sanitizedChoices;
    if (approval.intendedUniversity !== undefined) payload.intendedUniversity = approval.intendedUniversity.trim().slice(0, 140);
    if (approval.intendedMajor !== undefined) payload.intendedMajor = approval.intendedMajor.trim().slice(0, 140);
    if (approval.parentNotes !== undefined) payload.parentNotes = approval.parentNotes.trim().slice(0, 500);

    await setDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function logWorkspaceSync(log: Omit<SyncLog, 'createdAt'>): Promise<void> {
  const id = sanitizeId(log.id);
  const path = `sync_logs/${id}`;
  try {
    await setDoc(doc(db, 'sync_logs', id), {
      ...log,
      id,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function listUsersForSuperAdmin(): Promise<UserProfile[]> {
  try {
    const snap = await getDocs(collection(db, 'users'));
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function updateOwnProfileContact(
  uid: string,
  updates: { displayName: string; whatsappNumber: string },
  currentProfile?: Pick<UserProfile, 'role' | 'assignedClasses' | 'isActive'>
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const cleanName = updates.displayName.trim().slice(0, 120) || 'Pengguna SIPENA';
    const cleanWa = updates.whatsappNumber.trim().slice(0, 24);
    await updateDoc(doc(db, 'users', uid), {
      displayName: cleanName,
      whatsappNumber: cleanWa,
      updatedAt: serverTimestamp(),
    });
    if (currentProfile && STAFF_ROLES.includes(currentProfile.role) && currentProfile.isActive) {
      await upsertStaffContact({
        uid,
        displayName: cleanName,
        role: currentProfile.role,
        assignedClasses: currentProfile.assignedClasses || [],
        whatsappNumber: cleanWa,
        visibility: 'SCHOOL_PUBLIC',
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateUserRoleAndScope(
  targetUid: string,
  updates: { role: UserRole; assignedClasses: string[]; linkedStudentIds: string[]; whatsappNumber?: string; isActive: boolean },
  displayName?: string
): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    const cleanWa = (updates.whatsappNumber || '').trim().slice(0, 24);
    await updateDoc(doc(db, 'users', targetUid), {
      role: updates.role,
      assignedClasses: updates.assignedClasses,
      linkedStudentIds: updates.linkedStudentIds,
      whatsappNumber: cleanWa,
      isActive: updates.isActive,
      updatedAt: serverTimestamp(),
    });
    if (STAFF_ROLES.includes(updates.role) && updates.isActive) {
      await upsertStaffContact({
        uid: targetUid,
        displayName: displayName || 'Staf Sekolah',
        role: updates.role,
        assignedClasses: updates.assignedClasses,
        whatsappNumber: cleanWa,
        visibility: 'SCHOOL_PUBLIC',
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function syncAuthorizedUidsForUsers(
  allUsers: UserProfile[],
  students: Student[]
): Promise<number> {
  try {
    const activeUsers = allUsers.filter((u) => u.isActive);
    const studentMap = new Map<string, string[]>();

    for (const st of students) {
      const uids = new Set<string>(st.authorizedUids || []);
      if (st.ownerUid) uids.add(st.ownerUid);
      if (st.parentUid) uids.add(st.parentUid);

      for (const u of activeUsers) {
        if (u.role === 'SUPER_ADMIN' || u.role === 'ADMIN' || u.role === 'GURU_BK') {
          uids.add(u.uid);
        } else if ((u.role === 'WALI_KELAS' || u.role === 'GURU_WALI') && u.assignedClasses.includes(st.classSection)) {
          uids.add(u.uid);
        } else if ((u.role === 'SISWA' || u.role === 'ORANG_TUA') && u.linkedStudentIds.includes(st.id)) {
          uids.add(u.uid);
        }
      }
      studentMap.set(st.id, Array.from(uids).slice(0, 16));
    }

    const studentBoundCollections = [
      'students',
      'academic_rapors',
      'academic_tkas',
      'achievements',
      'riasec_attempts',
      'locations',
      'social_profiles',
      'recommendations',
      'parent_approvals',
    ];

    let updatedCount = 0;
    for (const colName of studentBoundCollections) {
      const snap = await getDocs(collection(db, colName));
      const batch = writeBatch(db);
      let hasWrites = false;
      for (const d of snap.docs) {
        const data = d.data() as { studentId?: string; id?: string; authorizedUids?: string[] };
        const stuId = colName === 'students' ? d.id : data.studentId;
        if (!stuId) continue;
        const targetUids = studentMap.get(stuId);
        if (!targetUids || targetUids.length === 0) continue;
        const current = data.authorizedUids || [];
        const same =
          current.length === targetUids.length &&
          targetUids.every((id) => current.includes(id));
        if (!same) {
          batch.update(doc(db, colName, d.id), {
            authorizedUids: targetUids,
            updatedAt: serverTimestamp(),
          });
          hasWrites = true;
          updatedCount++;
        }
      }
      if (hasWrites) {
        await batch.commit();
      }
    }
    return updatedCount;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'sync_authorized_uids');
  }
}

