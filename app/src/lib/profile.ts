import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';

import type { Language } from '@/types/notice';

import { requireFirebaseAuth, requireFirestore } from './firebase';

/**
 * Ensures a Firestore profile document exists at `users/{uid}` for the active Firebase Auth user.
 *
 * When a username is supplied (for username/password accounts), it also backfills `username` if
 * missing and writes a uniqueness reservation doc at `usernames/{lowercaseUsername}`.
 */
export async function ensureProfile(language: Language, username?: string): Promise<void> {
  const auth = requireFirebaseAuth();
  const user = auth.currentUser;
  if (!user) throw new Error('not_signed_in');

  const db = requireFirestore();
  const trimmedUsername = username?.trim() || undefined;
  const userRef = doc(db, 'users', user.uid);
  const snapshot = await getDoc(userRef);

  if (snapshot.exists()) {
    const existing = snapshot.data() as { username?: string };
    if (trimmedUsername && !existing.username) {
      await updateDoc(userRef, {
        username: trimmedUsername,
        updatedAt: serverTimestamp(),
      });
    }
  } else {
    const payload: Record<string, unknown> = {
      uid: user.uid,
      language,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (trimmedUsername) {
      payload.username = trimmedUsername;
    }
    await setDoc(userRef, payload);
  }

  if (trimmedUsername) {
    const reservationRef = doc(db, 'usernames', trimmedUsername.toLowerCase());
    try {
      const existingReservation = await getDoc(reservationRef);
      if (!existingReservation.exists()) {
        await setDoc(reservationRef, {
          uid: user.uid,
          username: trimmedUsername,
          createdAt: serverTimestamp(),
        });
      }
    } catch {
      // Reservation doc may already exist or rules may block duplicate writes; Firebase Auth
      // already enforces email uniqueness on the synthetic username email.
    }
  }
}
