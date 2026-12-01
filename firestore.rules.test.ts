// Security verification specification for SIPENA SMP Firestore rules
// Run against Firebase Emulator Suite when verifying locally.
export const DIRTY_DOZEN_CASES = [
  { name: 'Privilege escalation on users/{uid}', collection: 'users/student1', expected: 'PERMISSION_DENIED' },
  { name: 'Role tampering update on users/{uid}', collection: 'users/student1', expected: 'PERMISSION_DENIED' },
  { name: 'Unverified email spoofing', collection: 'users/adminSpoof', expected: 'PERMISSION_DENIED' },
  { name: 'Cross-student counseling snooping', collection: 'counseling_cases/caseA', expected: 'PERMISSION_DENIED' },
  { name: 'Shadow field injection on students', collection: 'students/stu1', expected: 'PERMISSION_DENIED' },
  { name: 'ID poisoning >128 chars', collection: 'students/' + 'x'.repeat(130), expected: 'PERMISSION_DENIED' },
  { name: 'Desil social profile snooping', collection: 'social_profiles/stu2', expected: 'PERMISSION_DENIED' },
  { name: 'Location coordinate snooping list', collection: 'locations', expected: 'PERMISSION_DENIED' },
  { name: 'Parent approval hijack', collection: 'parent_approvals/app1', expected: 'PERMISSION_DENIED' },
  { name: 'Catalog admission_rules tampering by student', collection: 'admission_rules/r1', expected: 'PERMISSION_DENIED' },
  { name: 'Oversized counseling message >2000 chars', collection: 'counseling_cases/c1/messages/m1', expected: 'PERMISSION_DENIED' },
  { name: 'Timestamp spoofing on create', collection: 'students/stu1', expected: 'PERMISSION_DENIED' },
] as const;
