import React, { useEffect, useMemo, useState } from 'react';
import {
  AcademicRapor,
  AcademicTka,
  Achievement,
  AdmissionRule,
  ConsultationNotification,
  CounselingCase,
  ParentApproval,
  PiagamScoringConfig,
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
} from './types/sipena';
import {
  BOOTSTRAPPED_SUPER_ADMIN_EMAIL,
  logoutSipena,
  signInWithGoogleWorkspace,
  subscribeAuth,
  testFirestoreConnection,
} from './lib/firebase';
import {
  acknowledgeConsultationNotification,
  DEFAULT_SPMB_SETTINGS,
  ensureUserProfile,
  seedDefaultRiasecQuestions,
  seedDefaultSpmbScoreRanges,
  seedOfficialCatalogsIfEmpty,
  seedSampleStudentsForSchool,
  subscribeAuthorizedCollection,
  subscribeConsultationNotifications,
  subscribePublicCatalog,
  subscribeStaffContacts,
} from './services/firestoreService';
import { ringtoneController } from './utils/ringtone';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginView } from './pages/LoginView';
import { DashboardPage } from './pages/DashboardPage';
import { StudentsPage } from './pages/StudentsPage';
import { AcademicPage } from './pages/AcademicPage';
import { RiasecPage } from './pages/RiasecPage';
import { DomicilePage } from './pages/DomicilePage';
import { RecommendationPage } from './pages/RecommendationPage';
import { MaungPage } from './pages/MaungPage';
import { DesilPage } from './pages/DesilPage';
import { CounselingPage } from './pages/CounselingPage';
import { StudentSchoolPlanPage } from './pages/StudentSchoolPlanPage';
import { ParentApprovalPage } from './pages/ParentApprovalPage';
import { SchoolDatabasePage } from './pages/SchoolDatabasePage';
import { RuleEnginePage } from './pages/RuleEnginePage';
import { WorkspaceAdminPage } from './pages/WorkspaceAdminPage';
import sundaKingdomBg from './assets/images/sunda_kingdom_culture_bg_1796120982930.jpg';
const MGBK_LOGO = '/assets/aistudio/images_cea09df0.jpg';
const KONSELING_LOGO = '/assets/aistudio/logo-konseling1_d18771b3.jpg';
import {
  Award,
  Bell,
  BellRing,
  BookOpen,
  Building2,
  Compass,
  FileCheck2,
  FolderSync,
  GraduationCap,
  HeartHandshake,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  MessageSquareLock,
  SlidersHorizontal,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

type ModuleKey =
  | 'dashboard'
  | 'students'
  | 'academic'
  | 'riasec'
  | 'domicile'
  | 'recommendations'
  | 'maung'
  | 'desil'
  | 'counseling'
  | 'school_plan'
  | 'approvals'
  | 'schools'
  | 'rules'
  | 'workspace';

interface NavItem {
  key: ModuleKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    roles: ['SUPER_ADMIN', 'ADMIN', 'GURU_BK', 'WALI_KELAS', 'GURU_WALI', 'SISWA', 'ORANG_TUA'],
  },
  {
    key: 'students',
    label: 'Siswa (7A–9K)',
    icon: Users,
    roles: ['SUPER_ADMIN', 'ADMIN', 'GURU_BK', 'WALI_KELAS', 'GURU_WALI'],
  },
  {
    key: 'academic',
    label: 'Rapor, TKA & Piagam',
    icon: BookOpen,
    roles: ['SUPER_ADMIN', 'ADMIN', 'GURU_BK', 'WALI_KELAS', 'GURU_WALI', 'SISWA', 'ORANG_TUA'],
  },
  {
    key: 'riasec',
    label: 'Tes Minat RIASEC',
    icon: Compass,
    roles: ['SUPER_ADMIN', 'ADMIN', 'GURU_BK', 'WALI_KELAS', 'GURU_WALI', 'SISWA', 'ORANG_TUA'],
  },
  {
    key: 'domicile',
    label: 'Domisili & Peta',
    icon: MapPin,
    roles: ['SUPER_ADMIN', 'ADMIN', 'GURU_BK', 'SISWA', 'ORANG_TUA'],
  },
  {
    key: 'recommendations',
    label: 'Rekomendasi Sekolah',
    icon: Sparkles,
    roles: ['SUPER_ADMIN', 'ADMIN', 'GURU_BK', 'WALI_KELAS', 'GURU_WALI', 'SISWA', 'ORANG_TUA'],
  },
  {
    key: 'maung',
    label: 'Sekolah MAUNG',
    icon: GraduationCap,
    roles: ['SUPER_ADMIN', 'ADMIN', 'GURU_BK', 'WALI_KELAS', 'GURU_WALI', 'SISWA', 'ORANG_TUA'],
  },
  {
    key: 'desil',
    label: 'Desil & Afirmasi',
    icon: HeartHandshake,
    roles: ['SUPER_ADMIN', 'ADMIN', 'GURU_BK', 'SISWA', 'ORANG_TUA'],
  },
  {
    key: 'counseling',
    label: 'Konsultasi BK, Wali & WA',
    icon: MessageSquareLock,
    roles: ['SUPER_ADMIN', 'GURU_BK', 'WALI_KELAS', 'GURU_WALI', 'SISWA', 'ORANG_TUA'],
  },
  {
    key: 'school_plan',
    label: 'Rencana Sekolah Siswa',
    icon: GraduationCap,
    roles: ['SUPER_ADMIN', 'ADMIN', 'GURU_BK', 'WALI_KELAS', 'GURU_WALI', 'SISWA', 'ORANG_TUA'],
  },
  {
    key: 'approvals',
    label: 'Persetujuan Orang Tua',
    icon: FileCheck2,
    roles: ['SUPER_ADMIN', 'ADMIN', 'GURU_BK', 'WALI_KELAS', 'GURU_WALI', 'SISWA', 'ORANG_TUA'],
  },
  {
    key: 'schools',
    label: 'Database Sekolah',
    icon: Building2,
    roles: ['SUPER_ADMIN', 'ADMIN', 'GURU_BK', 'WALI_KELAS', 'GURU_WALI', 'SISWA', 'ORANG_TUA'],
  },
  {
    key: 'rules',
    label: 'Aturan & Bobot SPMB',
    icon: SlidersHorizontal,
    roles: ['SUPER_ADMIN', 'ADMIN'],
  },
  {
    key: 'workspace',
    label: 'Drive, Sheets & RBAC',
    icon: FolderSync,
    roles: ['SUPER_ADMIN', 'ADMIN', 'GURU_BK', 'WALI_KELAS', 'GURU_WALI'],
  },
];

const ROLE_LABELS: Record<UserRole, string> = {
  SUPER_ADMIN: 'Super Admin',
  ADMIN: 'Admin Sekolah',
  GURU_BK: 'Guru BK',
  WALI_KELAS: 'Wali Kelas',
  GURU_WALI: 'Guru Wali',
  SISWA: 'Siswa',
  ORANG_TUA: 'Orang Tua / Wali',
};

function SipenaShell() {
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [viewAsRole, setViewAsRole] = useState<UserRole | null>(null);
  const [activeTab, setActiveTab] = useState<ModuleKey>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [alarmMuted, setAlarmMuted] = useState(false);

  const [schools, setSchools] = useState<School[]>([]);
  const [admissionRules, setAdmissionRules] = useState<AdmissionRule[]>([]);
  const [smkWeights, setSmkWeights] = useState<SmkWeightConfig[]>([]);
  const [piagamScoring, setPiagamScoring] = useState<PiagamScoringConfig[]>([]);
  const [riasecQuestions, setRiasecQuestions] = useState<RiasecQuestion[]>([]);
  const [spmbSettingsList, setSpmbSettingsList] = useState<SpmbSettings[]>([]);
  const [spmbSchedules, setSpmbSchedules] = useState<SpmbScheduleItem[]>([]);
  const [spmbScoreRanges, setSpmbScoreRanges] = useState<SpmbScoreRange[]>([]);

  const [students, setStudents] = useState<Student[]>([]);
  const [rapors, setRapors] = useState<AcademicRapor[]>([]);
  const [tkas, setTkas] = useState<AcademicTka[]>([]);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [riasecAttempts, setRiasecAttempts] = useState<RiasecAttempt[]>([]);
  const [locations, setLocations] = useState<StudentLocation[]>([]);
  const [socials, setSocials] = useState<SocialProfile[]>([]);
  const [counselingCases, setCounselingCases] = useState<CounselingCase[]>([]);
  const [parentApprovals, setParentApprovals] = useState<ParentApproval[]>([]);
  const [syncLogs, setSyncLogs] = useState<SyncLog[]>([]);
  const [staffContacts, setStaffContacts] = useState<StaffContact[]>([]);
  const [consultationNotifs, setConsultationNotifs] = useState<ConsultationNotification[]>([]);

  const isBootstrappedSuperAdmin = Boolean(
    currentUser?.role === 'SUPER_ADMIN' ||
      (currentUser?.email &&
        currentUser.email.toLowerCase() === BOOTSTRAPPED_SUPER_ADMIN_EMAIL.toLowerCase())
  );

  const activeRole: UserRole = viewAsRole || currentUser?.role || 'SISWA';

  // Unlock Web Audio context upon first user interaction so incoming BK consultation alarm can ring clearly
  useEffect(() => {
    const unlock = () => {
      ringtoneController.unlockAudio();
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  useEffect(() => {
    testFirestoreConnection();
    const unsub = subscribeAuth(
      async (fbUser) => {
        try {
          const profile = await ensureUserProfile(fbUser);
          setCurrentUser(profile);
          setViewAsRole(null);
          if (profile.role === 'SUPER_ADMIN' || profile.role === 'ADMIN') {
            await seedOfficialCatalogsIfEmpty();
            await seedSampleStudentsForSchool(fbUser.uid);
          } else if (profile.role === 'GURU_BK') {
            await seedDefaultRiasecQuestions(false);
            await seedDefaultSpmbScoreRanges(false);
          }
        } catch (err: any) {
          setAuthError(err?.message || 'Gagal memuat profil pengguna.');
        } finally {
          setAuthReady(true);
        }
      },
      () => {
        setCurrentUser(null);
        setViewAsRole(null);
        setAuthReady(true);
      }
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!currentUser) return;

    const unsubs: Array<() => void> = [];
    const uid = currentUser.uid;
    const superFlag = isBootstrappedSuperAdmin || currentUser.role === 'SUPER_ADMIN';

    unsubs.push(subscribePublicCatalog<School>('schools', setSchools));
    unsubs.push(subscribePublicCatalog<AdmissionRule>('admission_rules', setAdmissionRules));
    unsubs.push(subscribePublicCatalog<SmkWeightConfig>('smk_weights', setSmkWeights));
    unsubs.push(subscribePublicCatalog<PiagamScoringConfig>('piagam_scoring', setPiagamScoring));
    unsubs.push(subscribePublicCatalog<RiasecQuestion>('riasec_questions', setRiasecQuestions));
    unsubs.push(subscribePublicCatalog<SpmbSettings>('spmb_settings', setSpmbSettingsList));
    unsubs.push(subscribePublicCatalog<SpmbScheduleItem>('spmb_schedules', setSpmbSchedules));
    unsubs.push(subscribePublicCatalog<SpmbScoreRange>('spmb_score_ranges', setSpmbScoreRanges));
    unsubs.push(subscribeStaffContacts(setStaffContacts));

    unsubs.push(subscribeAuthorizedCollection<Student>('students', uid, superFlag, setStudents));
    unsubs.push(subscribeAuthorizedCollection<AcademicRapor>('academic_rapors', uid, superFlag, setRapors));
    unsubs.push(subscribeAuthorizedCollection<AcademicTka>('academic_tkas', uid, superFlag, setTkas));
    unsubs.push(subscribeAuthorizedCollection<Achievement>('achievements', uid, superFlag, setAchievements));
    unsubs.push(subscribeAuthorizedCollection<RiasecAttempt>('riasec_attempts', uid, superFlag, setRiasecAttempts));
    unsubs.push(subscribeAuthorizedCollection<StudentLocation>('locations', uid, superFlag, setLocations));
    unsubs.push(subscribeAuthorizedCollection<SocialProfile>('social_profiles', uid, superFlag, setSocials));
    unsubs.push(subscribeAuthorizedCollection<ParentApproval>('parent_approvals', uid, superFlag, setParentApprovals));
    unsubs.push(subscribeAuthorizedCollection<SyncLog>('sync_logs', uid, superFlag, setSyncLogs));

    if (['SUPER_ADMIN', 'GURU_BK', 'WALI_KELAS', 'GURU_WALI', 'SISWA', 'ORANG_TUA'].includes(activeRole)) {
      unsubs.push(
        subscribeAuthorizedCollection<CounselingCase>('counseling_cases', uid, superFlag, setCounselingCases)
      );
    } else {
      setCounselingCases([]);
    }

    if (['SUPER_ADMIN', 'GURU_BK', 'WALI_KELAS', 'GURU_WALI'].includes(activeRole)) {
      unsubs.push(subscribeConsultationNotifications(uid, superFlag, setConsultationNotifs));
    } else {
      setConsultationNotifs([]);
    }

    return () => {
      for (const u of unsubs) u();
    };
  }, [currentUser?.uid, currentUser?.role, isBootstrappedSuperAdmin, activeRole]);

  // Isolate visible counseling cases per activeRole even when Super Admin is simulating a specific role
  const roleScopedCounselingCases = useMemo(() => {
    if (activeRole === 'GURU_BK') {
      return counselingCases.filter((c) => (c.channel || 'GURU_BK') === 'GURU_BK');
    }
    if (activeRole === 'WALI_KELAS') {
      return counselingCases.filter(
        (c) =>
          c.channel === 'WALI_KELAS' &&
          (!currentUser?.assignedClasses.length || currentUser.assignedClasses.includes(c.classSection))
      );
    }
    if (activeRole === 'GURU_WALI') {
      return counselingCases.filter(
        (c) =>
          c.channel === 'GURU_WALI' &&
          (!currentUser?.assignedClasses.length || currentUser.assignedClasses.includes(c.classSection))
      );
    }
    return counselingCases;
  }, [counselingCases, activeRole, currentUser?.assignedClasses]);

  // Notifications for Guru BK (ringing alarm) and Wali Kelas / Guru Wali (metadata alert when student submits BK or channel consultation)
  const unacknowledgedNotifications = useMemo(() => {
    if (!currentUser) return [];
    return consultationNotifs.filter((n) => {
      if ((n.acknowledgedByUids || []).includes(currentUser.uid)) return false;
      if (activeRole === 'GURU_BK') {
        return n.channel === 'GURU_BK';
      }
      if (activeRole === 'WALI_KELAS') {
        const classMatch =
          currentUser.assignedClasses.length === 0 ||
          currentUser.assignedClasses.includes(n.classSection);
        return classMatch && (n.channel === 'GURU_BK' || n.channel === 'WALI_KELAS');
      }
      if (activeRole === 'GURU_WALI') {
        const classMatch =
          currentUser.assignedClasses.length === 0 ||
          currentUser.assignedClasses.includes(n.classSection);
        return classMatch && (n.channel === 'GURU_BK' || n.channel === 'GURU_WALI');
      }
      if (activeRole === 'SUPER_ADMIN') {
        return n.channel === 'GURU_BK';
      }
      return false;
    });
  }, [consultationNotifs, currentUser, activeRole]);

  const unacknowledgedBkAlarmNotifs = useMemo(
    () => unacknowledgedNotifications.filter((n) => n.channel === 'GURU_BK'),
    [unacknowledgedNotifications]
  );

  // Trigger persistent audible ringing on Guru BK's device when unacknowledged BK consultations arrive
  useEffect(() => {
    const isBkListener = activeRole === 'GURU_BK' || currentUser?.role === 'GURU_BK';
    if (isBkListener && unacknowledgedBkAlarmNotifs.length > 0 && !alarmMuted) {
      ringtoneController.startRinging();
    } else {
      ringtoneController.stopRinging();
    }
    return () => {
      ringtoneController.stopRinging();
    };
  }, [activeRole, currentUser?.role, unacknowledgedBkAlarmNotifs.length, alarmMuted]);

  const scopedStudents = useMemo(() => {
    if (!currentUser) return [];
    if (
      (activeRole === 'WALI_KELAS' || activeRole === 'GURU_WALI') &&
      currentUser.assignedClasses.length > 0
    ) {
      return students.filter((s) => currentUser.assignedClasses.includes(s.classSection));
    }
    if (
      (activeRole === 'SISWA' || activeRole === 'ORANG_TUA') &&
      currentUser.linkedStudentIds.length > 0
    ) {
      return students.filter((s) => currentUser.linkedStudentIds.includes(s.id));
    }
    return students;
  }, [students, currentUser, activeRole]);

  useEffect(() => {
    if (scopedStudents.length === 0) {
      setSelectedStudentId('');
      return;
    }
    if (!scopedStudents.some((s) => s.id === selectedStudentId)) {
      setSelectedStudentId(scopedStudents[0].id);
    }
  }, [scopedStudents, selectedStudentId]);

  const selectedStudent = useMemo(
    () => scopedStudents.find((s) => s.id === selectedStudentId) || null,
    [scopedStudents, selectedStudentId]
  );

  const activeSpmbSettings: SpmbSettings = useMemo(() => {
    const found = spmbSettingsList.find((s) => s.id === 'active') || spmbSettingsList[0];
    return found || DEFAULT_SPMB_SETTINGS;
  }, [spmbSettingsList]);

  const visibleNavItems = useMemo(
    () => NAV_ITEMS.filter((item) => item.roles.includes(activeRole)),
    [activeRole]
  );

  useEffect(() => {
    if (!visibleNavItems.some((i) => i.key === activeTab)) {
      setActiveTab('dashboard');
    }
  }, [visibleNavItems, activeTab]);

  const handleNavigateTab = React.useCallback((nextTab: ModuleKey) => {
    setMobileMenuOpen(false);
    setActiveTab(nextTab);
  }, []);

  const handleAcknowledgeNotif = async (notif: ConsultationNotification, openCounseling: boolean) => {
    if (!currentUser) return;
    await acknowledgeConsultationNotification(notif.id, currentUser.uid);
    if (openCounseling) {
      setActiveTab('counseling');
    }
  };

  const handleSignIn = async () => {
    ringtoneController.unlockAudio();
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithGoogleWorkspace();
    } catch (err: any) {
      setAuthError(err?.message || 'Login Google gagal atau dibatalkan.');
    } finally {
      setAuthLoading(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen relative flex flex-col">
        <div className="fixed inset-0 -z-10 pointer-events-none">
          <img
            src={sundaKingdomBg}
            alt="Latar Belakang Kerajaan Sunda"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-[#fef8ec]/82" />
        </div>
        <div className="sunda-ornament-bar" />
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="text-center space-y-3 bg-[#FFFDF7] border-2 border-amber-400/70 rounded-xl px-8 py-6 shadow-sm">
            <div className="flex items-center justify-center gap-3">
              <img
                src={MGBK_LOGO}
                alt="Logo MGBK"
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-full object-cover border-2 border-amber-400 bg-white"
              />
              <img
                src={KONSELING_LOGO}
                alt="Logo Konseling"
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-full object-cover border-2 border-amber-400 bg-white"
              />
            </div>
            <div className="text-base font-bold text-[#4a0e17]">SIPENA SMP Pajajaran</div>
            <div className="text-xs text-stone-600">Memuat sesi dan konfigurasi sekolah...</div>
          </div>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return <LoginView onSignIn={handleSignIn} loading={authLoading} errorMsg={authError} />;
  }

  const studentRapors = selectedStudent ? rapors.filter((r) => r.studentId === selectedStudent.id) : [];
  const studentTka = selectedStudent ? tkas.find((t) => t.studentId === selectedStudent.id) : undefined;
  const studentAchievements = selectedStudent
    ? achievements.filter((a) => a.studentId === selectedStudent.id)
    : [];
  const studentRiasec = selectedStudent
    ? riasecAttempts.find((r) => r.studentId === selectedStudent.id)
    : undefined;
  const studentLocation = selectedStudent
    ? locations.find((l) => l.studentId === selectedStudent.id)
    : undefined;
  const studentSocial = selectedStudent
    ? socials.find((s) => s.studentId === selectedStudent.id)
    : undefined;

  return (
    <div className="min-h-screen text-[#2d160c] flex relative">
      {/* Latar Belakang Kehidupan & Budaya Kerajaan Sunda Pajajaran */}
      <div className="fixed inset-0 -z-10 pointer-events-none">
        <img
          src={sundaKingdomBg}
          alt="Nuansa Budaya dan Kehidupan Kerajaan Sunda"
          className="w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-[#fef8ec]/82 backdrop-blur-[1px]" />
      </div>

      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#2d160c]/60 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 sunda-sidebar text-amber-50 border-r-2 border-amber-500/40 flex flex-col transition-transform lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="sunda-ornament-bar shrink-0" />
        <div className="p-5 border-b border-amber-400/25 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={MGBK_LOGO}
              alt="Logo MGBK SIPENA SMP"
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-full object-cover border-2 border-amber-300 bg-white shadow-sm shrink-0"
            />
            <div className="min-w-0">
              <div className="text-sm font-bold text-amber-100 truncate">SIPENA SMP</div>
              <div className="text-[11px] text-amber-200/85 truncate">
                MGBK · TA {activeSpmbSettings.academicYear}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1 text-amber-200 hover:text-white"
            aria-label="Tutup menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleNavigateTab(item.key)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-xs transition-colors text-left ${
                  active
                    ? 'bg-gradient-to-r from-amber-400 to-amber-300 text-[#4a0e17] font-bold shadow-sm'
                    : 'text-amber-100/90 font-medium hover:bg-white/10 hover:text-amber-200'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#4a0e17]' : 'text-amber-300/85'}`} />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.key === 'counseling' && unacknowledgedNotifications.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-mono font-bold shrink-0">
                    {unacknowledgedNotifications.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-amber-400/25 space-y-3 bg-[#32080f]/45">
          <div className="text-xs">
            <div className="font-semibold text-amber-50 truncate">{currentUser.displayName}</div>
            <div className="text-amber-200/75 truncate">{currentUser.email}</div>
            <div className="mt-1 text-[11px] font-semibold text-amber-300">
              Peran: {ROLE_LABELS[activeRole]}
            </div>
          </div>
          <button
            type="button"
            onClick={() => logoutSipena()}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-amber-100 bg-amber-950/60 hover:bg-amber-900/80 border border-amber-400/40 rounded-lg transition-colors"
          >
            <LogOut className="w-3.5 h-3.5 text-amber-300" />
            Keluar Akun
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 sunda-header border-b-2 border-amber-400/70 px-4 sm:px-6 py-3 text-amber-50">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-1.5 rounded-lg border border-amber-400/50 text-amber-100 hover:bg-white/10"
                aria-label="Buka menu navigasi"
              >
                <Menu className="w-5 h-5" />
              </button>

              <img
                src={MGBK_LOGO}
                alt="Logo MGBK"
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-full object-cover border-2 border-amber-300 bg-white shadow-xs shrink-0 lg:hidden"
              />

              <div className="flex items-center gap-2 min-w-0">
                <Award className="w-4 h-4 text-amber-300 shrink-0 hidden sm:block" />
                <span className="text-xs font-semibold text-amber-100 hidden sm:inline">
                  Siswa Aktif:
                </span>
                <select
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="max-w-[240px] sm:max-w-xs px-2.5 py-1.5 text-xs font-semibold border border-amber-300 rounded-lg bg-amber-50 text-[#2d160c]"
                >
                  {scopedStudents.length === 0 ? (
                    <option value="">Belum ada data siswa</option>
                  ) : (
                    scopedStudents.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.classSection})
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {['GURU_BK', 'SUPER_ADMIN', 'WALI_KELAS', 'GURU_WALI'].includes(activeRole) && (
                <button
                  type="button"
                  onClick={() => {
                    ringtoneController.unlockAudio();
                    setAlarmMuted((m) => !m);
                  }}
                  title={alarmMuted ? 'Suara dering dibisukan (klik untuk aktifkan)' : 'Alarm dering konsultasi aktif'}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border transition-colors ${
                    alarmMuted
                      ? 'bg-white/10 border-amber-300/40 text-amber-200'
                      : 'bg-amber-400/20 border-amber-300 text-amber-100'
                  }`}
                >
                  {alarmMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  <span className="hidden md:inline">{alarmMuted ? 'Dering Senyap' : 'Dering Siaga'}</span>
                </button>
              )}

              {currentUser.role === 'SUPER_ADMIN' && (
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-medium text-amber-200 hidden md:inline">
                    Simulasi Peran:
                  </span>
                  <select
                    value={activeRole}
                    onChange={(e) => setViewAsRole(e.target.value as UserRole)}
                    className="px-2.5 py-1.5 text-xs font-semibold border border-amber-300 rounded-lg bg-amber-50 text-[#2d160c]"
                  >
                    {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
                      <option key={r} value={r}>
                        {ROLE_LABELS[r]}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <img
                src={KONSELING_LOGO}
                alt="Logo Bimbingan dan Konseling"
                title="Bimbingan & Konseling SIPENA SMP"
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-full object-cover border-2 border-amber-300 bg-white shadow-sm shrink-0"
              />
            </div>
          </div>
        </header>

        {/* Notifikasi Dering Guru BK + Pemberitahuan Wali Kelas & Guru Wali */}
        {unacknowledgedNotifications.length > 0 && (
          <div className="px-4 sm:px-6 pt-3 max-w-7xl w-full mx-auto space-y-2">
            {unacknowledgedNotifications.slice(0, 3).map((notif) => {
              const isBkAlarm = notif.channel === 'GURU_BK' && activeRole === 'GURU_BK';
              const isWaliMetadata =
                notif.channel === 'GURU_BK' && (activeRole === 'WALI_KELAS' || activeRole === 'GURU_WALI');

              return (
                <div
                  key={notif.id}
                  className={`rounded-xl border-2 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md ${
                    isBkAlarm
                      ? 'bg-gradient-to-r from-[#7c1d24] to-[#9a3412] text-amber-50 border-amber-300 animate-pulse'
                      : 'bg-amber-100/95 text-[#4a0e17] border-amber-400'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {isBkAlarm ? (
                      <BellRing className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                    ) : (
                      <Bell className="w-5 h-5 text-[#6b151b] shrink-0 mt-0.5" />
                    )}
                    <div className="text-xs leading-snug">
                      <div className="font-bold">
                        {isBkAlarm
                          ? `DERING KONSULTASI BK PRIVAT MASUK (${notif.urgency})`
                          : isWaliMetadata
                            ? `Pemberitahuan Pendampingan: Siswa Mengajukan Konsultasi BK`
                            : `Permintaan Konsultasi ${notif.channel === 'WALI_KELAS' ? 'Wali Kelas' : 'Guru Wali'}`}
                      </div>
                      <div className={isBkAlarm ? 'text-amber-100' : 'text-[#78350f]'}>
                        <strong>{notif.studentName}</strong> (Kelas {notif.classSection}) mengajukan sesi konsultasi{' '}
                        {notif.channel === 'GURU_BK'
                          ? 'privat kepada Guru BK.'
                          : notif.channel === 'WALI_KELAS'
                            ? 'kepada Wali Kelas.'
                            : 'kepada Guru Wali.'}
                        {isWaliMetadata && ' (Isi percakapan tetap rahasia kode etik BK).'}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {!isWaliMetadata && (
                      <button
                        type="button"
                        onClick={() => handleAcknowledgeNotif(notif, true)}
                        className="px-3 py-1.5 text-xs font-bold rounded-lg bg-amber-300 text-[#4a0e17] hover:bg-amber-200 whitespace-nowrap"
                      >
                        {isBkAlarm ? 'Buka & Terima Konsultasi' : 'Buka Konsultasi'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleAcknowledgeNotif(notif, false)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg border whitespace-nowrap ${
                        isBkAlarm
                          ? 'bg-black/25 border-amber-300/60 text-amber-100 hover:bg-black/40'
                          : 'bg-white border-amber-400 text-[#4a0e17] hover:bg-amber-50'
                      }`}
                    >
                      {isBkAlarm ? 'Matikan Dering' : 'Tandai Dibaca'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {activeTab === 'dashboard' && (
            <DashboardPage
              activeRole={activeRole}
              students={scopedStudents}
              selectedStudent={selectedStudent}
              rapors={rapors}
              tkas={tkas}
              riasecAttempts={riasecAttempts}
              socials={socials}
              schools={schools}
              counselingCases={roleScopedCounselingCases}
              parentApprovals={parentApprovals}
              staffContacts={staffContacts}
              spmbSettings={activeSpmbSettings}
              spmbSchedules={spmbSchedules}
              onNavigate={(tab) => handleNavigateTab(tab as ModuleKey)}
            />
          )}

          {activeTab === 'students' && (
            <StudentsPage
              students={scopedStudents}
              selectedStudentId={selectedStudentId}
              onSelectStudent={setSelectedStudentId}
              activeRole={activeRole}
              currentUid={currentUser.uid}
              assignedClasses={currentUser.assignedClasses}
              defaultAcademicYear={activeSpmbSettings.academicYear}
            />
          )}

          {activeTab === 'academic' && (
            <AcademicPage
              student={selectedStudent}
              rapors={studentRapors}
              tka={studentTka}
              achievements={studentAchievements}
              smkWeights={smkWeights}
              piagamConfigs={piagamScoring}
              currentUid={currentUser.uid}
            />
          )}

          {activeTab === 'riasec' && (
            <RiasecPage
              student={selectedStudent}
              questions={riasecQuestions}
              latestAttempt={studentRiasec}
              activeRole={activeRole}
              currentUid={currentUser.uid}
            />
          )}

          {activeTab === 'domicile' && (
            <DomicilePage
              student={selectedStudent}
              location={studentLocation}
              schools={schools}
              currentUid={currentUser.uid}
            />
          )}

          {activeTab === 'recommendations' && (
            <RecommendationPage
              student={selectedStudent}
              rapors={studentRapors}
              tka={studentTka}
              achievements={studentAchievements}
              riasec={studentRiasec}
              location={studentLocation}
              social={studentSocial}
              schools={schools}
              smkWeights={smkWeights}
              spmbScoreRanges={spmbScoreRanges}
              currentUid={currentUser.uid}
              spmbSettings={activeSpmbSettings}
            />
          )}

          {activeTab === 'maung' && (
            <MaungPage
              student={selectedStudent}
              schools={schools}
              rapors={studentRapors}
              tka={studentTka}
              achievements={studentAchievements}
              social={studentSocial}
              smkWeights={smkWeights}
              spmbSettings={activeSpmbSettings}
            />
          )}

          {activeTab === 'desil' && (
            <DesilPage
              student={selectedStudent}
              social={studentSocial}
              currentUid={currentUser.uid}
              spmbSettings={activeSpmbSettings}
            />
          )}

          {activeTab === 'counseling' && (
            <CounselingPage
              cases={roleScopedCounselingCases}
              student={selectedStudent}
              staffContacts={staffContacts}
              currentUser={currentUser}
              activeRole={activeRole}
              currentUid={currentUser.uid}
              currentName={currentUser.displayName}
              isBootstrappedSuperAdmin={isBootstrappedSuperAdmin}
              onUnlockRingtone={() => ringtoneController.unlockAudio()}
            />
          )}

          {activeTab === 'school_plan' && (
            <StudentSchoolPlanPage
              student={selectedStudent}
              location={studentLocation}
              schools={schools}
              spmbScoreRanges={spmbScoreRanges}
              approvals={parentApprovals}
              activeRole={activeRole}
              currentUid={currentUser.uid}
              onNavigate={(tab) => handleNavigateTab(tab as ModuleKey)}
            />
          )}

          {activeTab === 'approvals' && (
            <ParentApprovalPage
              student={selectedStudent}
              location={studentLocation}
              schools={schools}
              approvals={parentApprovals}
              rapors={studentRapors}
              tka={studentTka}
              achievements={studentAchievements}
              riasec={studentRiasec}
              social={studentSocial}
              smkWeights={smkWeights}
              spmbScoreRanges={spmbScoreRanges}
              spmbSettings={activeSpmbSettings}
              activeRole={activeRole}
              currentUid={currentUser.uid}
              currentName={currentUser.displayName}
              onNavigate={(tab) => handleNavigateTab(tab as ModuleKey)}
            />
          )}

          {activeTab === 'schools' && (
            <SchoolDatabasePage
              schools={schools}
              spmbScoreRanges={spmbScoreRanges}
              activeRole={activeRole}
            />
          )}

          {activeTab === 'rules' && (
            <RuleEnginePage
              admissionRules={admissionRules}
              smkWeights={smkWeights}
              piagamScoring={piagamScoring}
              spmbSettings={activeSpmbSettings}
              spmbSchedules={spmbSchedules}
              spmbScoreRanges={spmbScoreRanges}
              activeRole={activeRole}
            />
          )}

          {activeTab === 'workspace' && (
            <WorkspaceAdminPage
              currentUser={currentUser}
              activeRole={activeRole}
              students={scopedStudents}
              rapors={rapors}
              tkas={tkas}
              riasecAttempts={riasecAttempts}
              locations={locations}
              socials={socials}
              schools={schools}
              syncLogs={syncLogs}
              defaultAcademicYear={activeSpmbSettings.academicYear}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SipenaShell />
    </ErrorBoundary>
  );
}
