import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { auth, db } from './firebase';

export type ReportCategory = 'safety' | 'harassment' | 'spam' | 'inaccurate_listing' | 'other';

export async function reportUser(params: {
  reportedId: string;
  rideId?: string;
  category: ReportCategory;
  details: string;
}) {
  const reporterId = auth.currentUser?.uid;
  if (!reporterId) throw new Error('Sign in before submitting a report.');
  if (params.reportedId === reporterId) throw new Error('You cannot report your own account.');

  await addDoc(collection(db, 'reports'), {
    reporterId,
    reportedId: params.reportedId,
    ...(params.rideId ? { rideId: params.rideId } : {}),
    category: params.category,
    details: params.details.trim().slice(0, 1000),
    status: 'open',
    createdAt: serverTimestamp(),
  });
}

export async function blockUser(blockedId: string) {
  const blockerId = auth.currentUser?.uid;
  if (!blockerId) throw new Error('Sign in before blocking a user.');
  if (!blockedId || blockedId === blockerId) throw new Error('This user cannot be blocked.');

  const blockRef = doc(db, 'userBlocks', `${blockerId}_${blockedId}`);
  const existing = await getDoc(blockRef);
  if (existing.exists()) return;

  await setDoc(blockRef, {
    blockerId,
    blockedId,
    createdAt: serverTimestamp(),
  });
}

export async function unblockUser(blockedId: string) {
  const blockerId = auth.currentUser?.uid;
  if (!blockerId) throw new Error('Sign in before unblocking a user.');
  await deleteDoc(doc(db, 'userBlocks', `${blockerId}_${blockedId}`));
}
