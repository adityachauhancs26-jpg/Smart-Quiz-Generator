import { doc, getDoc, runTransaction, serverTimestamp } from 'firebase/firestore';
import type { UserRole } from '../shared/types.ts';
import { db, handleFirestoreError, OperationType } from './firebase.ts';

const BOOTSTRAPPED_TEACHER_EMAIL = 'aditya.chauhan_cs26@gla.ac.in';
const ROLE_STORAGE_PREFIX = 'smart_quiz_user_role_';
const pendingRoleSaves = new Map<string, Promise<{ role: UserRole; deniedTeacherUpgrade?: boolean }>>();

export function isBootstrappedTeacherEmail(email?: string | null): boolean {
  return typeof email === 'string' && email.trim().toLowerCase() === BOOTSTRAPPED_TEACHER_EMAIL;
}

export function getCachedUserRole(uid: string): UserRole | null {
  if (typeof window === 'undefined' || !window.localStorage || !uid) return null;
  const raw = window.localStorage.getItem(`${ROLE_STORAGE_PREFIX}${uid}`);
  return raw === 'student' || raw === 'teacher' ? raw : null;
}

export function setCachedUserRole(uid: string, role: UserRole): void {
  if (typeof window === 'undefined' || !window.localStorage || !uid) return;
  window.localStorage.setItem(`${ROLE_STORAGE_PREFIX}${uid}`, role);
}

export async function fetchUserRole(uid: string, email?: string | null): Promise<UserRole> {
  if (!uid) return 'student';
  const userRef = doc(db, 'users', uid);
  const path = `users/${uid}`;

  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const accountType = snap.data().account_type;
      if (accountType === 'student' || accountType === 'teacher') {
        setCachedUserRole(uid, accountType);
        return accountType;
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (isBootstrappedTeacherEmail(email)) {
    return getCachedUserRole(uid) ?? 'teacher';
  }
  return 'student';
}

export async function registerOrFetchUserRole(
  uid: string,
  email: string | null | undefined,
  requestedRole: UserRole
): Promise<{ role: UserRole; deniedTeacherUpgrade?: boolean }> {
  if (!uid) return { role: 'student' };

  const canBeTeacher = isBootstrappedTeacherEmail(email);
  const previous = pendingRoleSaves.get(uid) ?? Promise.resolve({ role: 'student' as UserRole });
  const next = previous
    .catch(() => ({ role: 'student' as UserRole }))
    .then(async (): Promise<{ role: UserRole; deniedTeacherUpgrade?: boolean }> => {
      const userRef = doc(db, 'users', uid);
      const path = `users/${uid}`;
      let opType: OperationType = OperationType.WRITE;

      try {
        const result = await runTransaction(db, async (tx) => {
          opType = OperationType.GET;
          const snap = await tx.get(userRef);
          if (snap.exists()) {
            const rawExisting = snap.data().account_type;
            const existingRole: UserRole = rawExisting === 'teacher' ? 'teacher' : 'student';

            if (canBeTeacher) {
              if (existingRole !== requestedRole) {
                opType = OperationType.UPDATE;
                tx.update(userRef, {
                  account_type: requestedRole,
                  updated_at: serverTimestamp(),
                });
              }
              return { role: requestedRole, deniedTeacherUpgrade: false };
            }

            // Regular student or pre-authorized teacher keeps their existing server-assigned role
            const deniedTeacherUpgrade =
              requestedRole === 'teacher' && existingRole === 'student';
            return { role: existingRole, deniedTeacherUpgrade };
          }

          const assignedRole: UserRole = canBeTeacher ? requestedRole : 'student';
          opType = OperationType.CREATE;
          tx.set(userRef, {
            uid,
            account_type: assignedRole,
            created_at: serverTimestamp(),
            updated_at: serverTimestamp(),
          });
          return {
            role: assignedRole,
            deniedTeacherUpgrade: requestedRole === 'teacher' && assignedRole === 'student',
          };
        });

        setCachedUserRole(uid, result.role);
        return result;
      } catch (error) {
        handleFirestoreError(error, opType, path);
        return { role: 'student' };
      }
    });

  pendingRoleSaves.set(uid, next);
  try {
    return await next;
  } finally {
    if (pendingRoleSaves.get(uid) === next) {
      pendingRoleSaves.delete(uid);
    }
  }
}

export async function saveUserRole(
  uid: string,
  role: UserRole,
  email?: string | null
): Promise<{ role: UserRole; deniedTeacherUpgrade?: boolean }> {
  return registerOrFetchUserRole(uid, email, role);
}

