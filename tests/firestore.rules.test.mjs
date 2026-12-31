import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';

const projectId = 'demo-ridesharing';
let testEnv;

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId,
    firestore: {
      rules: await readFile(new URL('../firestore.rules', import.meta.url), 'utf8'),
    },
  });
});

after(async () => {
  await testEnv.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const adminDb = context.firestore();
    await Promise.all(
      ['commuter-a', 'commuter-b', 'unverified'].map((uid) =>
        setDoc(doc(adminDb, 'users', uid), {
          uid,
          email: `${uid}@example.com`,
          profileCompleted: true,
          ageAttested: uid !== 'unverified',
          isActive: true,
        })
      )
    );
    await setDoc(doc(adminDb, 'rides', 'open-ride'), {
      driverId: 'commuter-a',
      status: 'open',
      dateKey: '2027-01-02',
    });
    await setDoc(doc(adminDb, 'rideRequests', 'open-ride_commuter-a'), {
      rideId: 'open-ride',
      passengerId: 'commuter-a',
      driverId: 'commuter-b',
      status: 'pending',
    });
  });
});

function commuterDb(uid, emailVerified = true) {
  return testEnv.authenticatedContext(uid, { email_verified: emailVerified }).firestore();
}

test('active verified commuters can query open trips and read their own profile only', async () => {
  const db = commuterDb('commuter-b');
  const openRides = query(
    collection(db, 'rides'),
    where('status', '==', 'open'),
    where('dateKey', '>=', '2027-01-01')
  );

  assert.equal((await assertSucceeds(getDocs(openRides))).size, 1);
  await assertSucceeds(getDoc(doc(db, 'users', 'commuter-b')));
  await assertFails(getDoc(doc(db, 'users', 'commuter-a')));
});

test('ride requests are visible only to their passenger or driver', async () => {
  await assertSucceeds(
    getDoc(doc(commuterDb('commuter-a'), 'rideRequests', 'open-ride_commuter-a'))
  );
  await assertSucceeds(
    getDoc(doc(commuterDb('commuter-b'), 'rideRequests', 'open-ride_commuter-a'))
  );
  await assertFails(getDoc(doc(commuterDb('unverified'), 'rideRequests', 'open-ride_commuter-a')));
});

test('clients cannot write rides or alter lifecycle state directly', async () => {
  const db = commuterDb('commuter-a');
  await assertFails(updateDoc(doc(db, 'rides', 'open-ride'), { status: 'cancelled' }));
  await assertFails(
    updateDoc(doc(db, 'rideRequests', 'open-ride_commuter-a'), { status: 'accepted' })
  );
});

test('unverified and unattested accounts cannot query open trips', async () => {
  const openRides = query(
    collection(commuterDb('unverified', false), 'rides'),
    where('status', '==', 'open'),
    where('dateKey', '>=', '2027-01-01')
  );
  await assertFails(getDocs(openRides));
});

test('users cannot update another commuter profile', async () => {
  await assertFails(
    updateDoc(doc(commuterDb('commuter-b'), 'users', 'commuter-a'), {
      displayName: 'Changed by another user',
      updatedAt: serverTimestamp(),
    })
  );
});

test("commuters can create their own report and block but cannot read another user's block", async () => {
  const db = commuterDb('commuter-b');
  await assertSucceeds(
    setDoc(doc(db, 'reports', 'report-1'), {
      reporterId: 'commuter-b',
      reportedId: 'commuter-a',
      category: 'safety',
      details: '',
      status: 'open',
      createdAt: serverTimestamp(),
    })
  );
  await assertSucceeds(
    setDoc(doc(db, 'userBlocks', 'commuter-b_commuter-a'), {
      blockerId: 'commuter-b',
      blockedId: 'commuter-a',
      createdAt: serverTimestamp(),
    })
  );
  await assertFails(getDoc(doc(db, 'userBlocks', 'commuter-a_commuter-b')));
});

test('commuters cannot impersonate the reporter when creating a report', async () => {
  await assertFails(
    setDoc(doc(commuterDb('commuter-b'), 'reports', 'report-2'), {
      reporterId: 'commuter-a',
      reportedId: 'commuter-b',
      category: 'safety',
      details: '',
      status: 'open',
      createdAt: serverTimestamp(),
    })
  );
});
