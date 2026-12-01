export type UserRole =
  | 'SUPER_ADMIN'
  | 'ADMIN'
  | 'GURU_BK'
  | 'WALI_KELAS'
  | 'GURU_WALI'
  | 'SISWA'
  | 'ORANG_TUA';

export type RiasecDimension = 'R' | 'I' | 'A' | 'S' | 'E' | 'C';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  assignedClasses: string[];
  linkedStudentIds: string[];
  whatsappNumber?: string;
  isActive: boolean;
  createdAt?: any;
  updatedAt?: any;
}

export interface Student {
  id: string;
  nisn: string;
  name: string;
  grade: 7 | 8 | 9;
  classSection: string;
  academicYear: string;
  birthDate: string;
  gender: 'L' | 'P';
  province?: string;
  regencyCity: string;
  district: string;
  schoolOrigin: string;
  careerGoal?: string;
  whatsappNumber?: string;
  parentWhatsapp?: string;
  ownerUid: string;
  parentUid?: string;
  authorizedUids: string[];
  createdAt?: any;
  updatedAt?: any;
}

export interface StaffContact {
  uid: string;
  displayName: string;
  role: UserRole;
  assignedClasses: string[];
  whatsappNumber?: string;
  visibility: 'SCHOOL_PUBLIC';
  updatedAt?: any;
}

export interface Official10Subjects {
  pai: number;
  ppkn: number;
  bindo: number;
  mat: number;
  ipa: number;
  ips: number;
  bing: number;
  pjok: number;
  informatika: number;
  seniPrakarya: number;
}

export type LeadershipPredicate = 'SANGAT_BAIK' | 'BAIK' | 'CUKUP' | 'KURANG' | 'TIDAK_ADA';

export interface AcademicRapor {
  id: string;
  studentId: string;
  semester: 1 | 2 | 3 | 4 | 5;
  academicYear: string;
  subjects: Official10Subjects;
  totalScore: number;
  averageScore: number;
  leadershipPredicate?: LeadershipPredicate;
  ownerUid: string;
  authorizedUids: string[];
  createdAt?: any;
  updatedAt?: any;
}

export interface DynamicTkaSubject {
  name: string;
  score: number;
}

export interface AcademicTka {
  studentId: string;
  hasTkaScore: boolean;
  bahasaIndonesia: number;
  matematika: number;
  additionalSubjects: DynamicTkaSubject[];
  averageTka: number;
  ownerUid: string;
  authorizedUids: string[];
  createdAt?: any;
  updatedAt?: any;
}

export type AchievementCategory = 'AKADEMIK' | 'NONAKADEMIK' | 'KEPEMIMPINAN';
export type AchievementLevel = 'INTERNASIONAL' | 'ASEAN' | 'NASIONAL' | 'PROVINSI' | 'KAB_KOTA' | 'SEKOLAH';

export interface Achievement {
  id: string;
  studentId: string;
  category: AchievementCategory;
  title: string;
  level: AchievementLevel;
  rank: string;
  certificateYear: number;
  isCuratedPuspresnas: boolean;
  score: number;
  driveFileUrl?: string;
  ownerUid: string;
  authorizedUids: string[];
  createdAt?: any;
  updatedAt?: any;
}

export interface RiasecQuestion {
  id: string;
  order: number;
  dimension: RiasecDimension;
  statement: string;
  sourceRef: string;
  isActive: boolean;
  visibility: 'SCHOOL_PUBLIC';
  updatedAt?: any;
}

export type RiasecScores = Record<RiasecDimension, number>;

export interface RiasecAttempt {
  id: string;
  studentId: string;
  scores: RiasecScores;
  topCode: string;
  ipaIpsBahasa: string;
  fourClusters: string[];
  smkClusters: string[];
  ownerUid: string;
  authorizedUids: string[];
  createdAt?: any;
  updatedAt?: any;
}

export interface StudentLocation {
  studentId: string;
  latitude: number;
  longitude: number;
  addressText: string;
  district: string;
  regencyCity: string;
  province?: string;
  kkDurationMonths: number;
  hasCompleteAddress: boolean;
  frontHousePhotoUrl?: string;
  landmarkNote?: string;
  detectedRayonCode?: string;
  ownerUid: string;
  authorizedUids: string[];
  createdAt?: any;
  updatedAt?: any;
}

export interface SocialProfile {
  studentId: string;
  desilDtsen: number;
  pkhStatus: boolean;
  sembakoStatus: boolean;
  pbiJkStatus: boolean;
  kipPipStatus: boolean;
  mbkType: 'NONE' | 'DISABILITAS' | 'CIBI';
  cibiIqScore?: number;
  cibiAssessmentMode?: 'NONE' | 'OFFLINE_PSYCHOLOGIST' | 'ONLINE';
  notes?: string;
  ownerUid: string;
  authorizedUids: string[];
  createdAt?: any;
  updatedAt?: any;
}

export type SchoolLevel = 'SMA' | 'SMK' | 'MA' | 'PESANTREN';

export interface School {
  id: string;
  npsn?: string;
  name: string;
  level: SchoolLevel;
  status: 'NEGERI' | 'SWASTA';
  isMaung: boolean;
  province?: string;
  cabangDinas: string;
  regencyCity: string;
  district?: string;
  rayonCodes: string[];
  latitude: number;
  longitude: number;
  majors: string[];
  isVerifiedOfficial?: boolean;
  visibility: 'SCHOOL_PUBLIC';
  createdAt?: any;
  updatedAt?: any;
}

export interface AdmissionRule {
  id: string;
  academicYear: string;
  province: string;
  trackCode: 'SMA_REGULER' | 'SMK_REGULER' | 'SMA_MAUNG' | 'SMK_MAUNG' | 'HISTORIS_TNR';
  title: string;
  sourceDocument: string;
  quotas: Record<string, number>;
  pathwayWeights: Record<string, { raporPct: number; tkaPct: number; piagamPct: number; requiresTka: boolean; note: string }>;
  minRaporAvg: number;
  isActive: boolean;
  visibility: 'SCHOOL_PUBLIC';
  updatedAt?: any;
}

export interface SmkWeightConfig {
  id: string;
  indexNo: number;
  bidangKeahlian: string;
  programKeahlian: string;
  weights: {
    bindo: number;
    mat: number;
    ipa: number;
    ips: number;
    bing: number;
  };
  isRombelCapped: boolean;
  isOfficialFromDeck: boolean;
  visibility: 'SCHOOL_PUBLIC';
  updatedAt?: any;
}

export interface PiagamScoringConfig {
  id: string;
  category: AchievementCategory;
  level: AchievementLevel;
  rank: string;
  points: number;
  visibility: 'SCHOOL_PUBLIC';
  updatedAt?: any;
}

export interface SchoolRecommendationItem {
  schoolId: string;
  schoolName: string;
  level: School['level'];
  status: School['status'];
  isMaung: boolean;
  tier: 'TARGET' | 'REALISTIS' | 'ALTERNATIF';
  recommendedPathway: string;
  eligibilityScore: number | null;
  fitScore: number;
  distanceKm: number | null;
  inRayon: boolean;
  majorsMatched: string[];
  statusLabel: string;
  notes: string[];
  spmb2026Summary?: {
    lowestScore: number;
    highestScore: number;
    pathway: string;
    scoreUnit: 'SKOR_AKHIR' | 'RERATA_NILAI' | 'JARAK_METER';
    sourceUrl: string;
    isVerifiedPortal: boolean;
  } | null;
}

export interface RecommendationRecord {
  studentId: string;
  academicYear: string;
  targetChoices: SchoolRecommendationItem[];
  realistisChoices: SchoolRecommendationItem[];
  alternatifChoices: SchoolRecommendationItem[];
  geminiSummary?: string;
  ownerUid: string;
  authorizedUids: string[];
  createdAt?: any;
  updatedAt?: any;
}

export type CounselingChannel = 'GURU_BK' | 'WALI_KELAS' | 'GURU_WALI';

export interface CounselingCase {
  id: string;
  studentId: string;
  studentName: string;
  classSection: string;
  channel?: CounselingChannel;
  topic: string;
  urgency: 'NORMAL' | 'URGENT' | 'DARURAT';
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
  parentVisible: boolean;
  studentUid: string;
  bkUid?: string;
  authorizedUids: string[];
  createdAt?: any;
  updatedAt?: any;
}

export interface ConsultationNotification {
  id: string;
  caseId: string;
  channel: CounselingChannel;
  studentId: string;
  studentName: string;
  classSection: string;
  urgency: 'NORMAL' | 'URGENT' | 'DARURAT';
  targetRoles: string[];
  recipientUids: string[];
  acknowledgedByUids: string[];
  studentUid: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface CounselingMessage {
  id: string;
  caseId: string;
  senderUid: string;
  senderRole: string;
  senderName: string;
  body: string;
  authorizedUids: string[];
  createdAt?: any;
}

export interface PlannedSchoolChoice {
  schoolId: string;
  schoolName: string;
  level: SchoolLevel;
  province: string;
  major?: string;
}

export interface ParentApproval {
  id: string;
  studentId: string;
  parentUid: string;
  parentName: string;
  plannedLevel?: SchoolLevel;
  studentProvince?: string;
  schoolChoices?: PlannedSchoolChoice[];
  selectedSchools: string[];
  intendedUniversity?: string;
  intendedMajor?: string;
  status: 'PENDING' | 'APPROVED' | 'REVISION_NEEDED';
  parentNotes?: string;
  authorizedUids: string[];
  createdAt?: any;
  updatedAt?: any;
}

export interface SyncLog {
  id: string;
  targetType: 'GOOGLE_SHEETS' | 'GOOGLE_DRIVE' | 'EXCEL_IMPORT' | 'FULL_BACKUP' | 'FULL_RESTORE';
  status: 'SUCCESS' | 'FAILED';
  detail: string;
  triggeredByUid: string;
  createdAt?: any;
}

export interface RayonDefinition {
  rayonCode: string;
  cabangDinas: string;
  regencyCity: string;
  districts: string[];
  borderDistricts?: string[];
  note: string;
}

export interface SpmbSettings {
  id: string;
  academicYear: string;
  referenceDocument: string;
  maungReference: string;
  timelineTitle: string;
  timelineSourceLabel: string;
  visibility: 'SCHOOL_PUBLIC';
  updatedAt?: any;
}

export interface SpmbScheduleItem {
  id: string;
  order: number;
  stage: string;
  dates: string;
  track: string;
  visibility: 'SCHOOL_PUBLIC';
  updatedAt?: any;
}

export interface SpmbScoreRange {
  id: string;
  schoolId: string;
  schoolName: string;
  regencyCity: string;
  cabangDinas: string;
  level: SchoolLevel;
  pathway: string;
  majorOrGroup: string;
  academicYear: string;
  lowestScore: number;
  highestScore: number;
  scoreUnit: 'SKOR_AKHIR' | 'RERATA_NILAI' | 'JARAK_METER';
  quota: number;
  sourceUrl: string;
  isVerifiedPortal: boolean;
  notes?: string;
  visibility: 'SCHOOL_PUBLIC';
  updatedAt?: any;
}

