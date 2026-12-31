import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const projectId = 'demo-ridesharing';
const rideId = 'concurrent-ride';
const driverId = 'driver';
const passengerIds = ['passenger-a', 'passenger-b'];

process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
process.env.GCLOUD_PROJECT = projectId;

const functionsRequire = createRequire(new URL('../functions/package.json', import.meta.url));
const { getFirestore } = functionsRequire('firebase-admin/firestore');
const { manageRideRequest } = functionsRequire('./lib/index.js');
const db = getFirestore();

before(async () => {
  const refs = [
    db.doc(`users/${driverId}`),
    ...passengerIds.map((uid) => db.doc(`users/${uid}`)),
    db.doc(`rides/${rideId}`),
    ...passengerIds.map((uid) => db.doc(`rideRequests/${rideId}_${uid}`)),
  ];
  await Promise.all(refs.map((ref) => ref.delete()));

  await Promise.all([
    ...[driverId, ...passengerIds].map((uid) =>
      db.doc(`users/${uid}`).set({
        isActive: true,
        profileCompleted: true,
        ageAttested: true,
      })
    ),
    db.doc(`rides/${rideId}`).set({
      driverId,
      status: 'open',
      seatsTotal: 1,
      seatsAvailable: 1,
    }),
    ...passengerIds.map((uid) =>
      db.doc(`rideRequests/${rideId}_${uid}`).set({
        rideId,
        driverId,
        passengerId: uid,
        status: 'pending',
        seatsRequested: 1,
      })
    ),
  ]);
});

after(async () => {
  const refs = [
    db.doc(`users/${driverId}`),
    ...passengerIds.map((uid) => db.doc(`users/${uid}`)),
    db.doc(`rides/${rideId}`),
    ...passengerIds.map((uid) => db.doc(`rideRequests/${rideId}_${uid}`)),
  ];
  await Promise.all(refs.map((ref) => ref.delete()));
});

test('concurrent acceptances cannot exceed ride capacity', async () => {
  const outcomes = await Promise.allSettled(
    passengerIds.map((uid) =>
      manageRideRequest.run({
        auth: { uid: driverId, token: { email_verified: true } },
        data: {
          rideId,
          requestId: `${rideId}_${uid}`,
          action: 'accept',
        },
      })
    )
  );

  assert.equal(outcomes.filter((outcome) => outcome.status === 'fulfilled').length, 1);
  assert.equal(outcomes.filter((outcome) => outcome.status === 'rejected').length, 1);

  const [ride, ...requests] = await Promise.all([
    db.doc(`rides/${rideId}`).get(),
    ...passengerIds.map((uid) => db.doc(`rideRequests/${rideId}_${uid}`).get()),
  ]);
  assert.equal(ride.get('seatsAvailable'), 0);
  assert.equal(ride.get('status'), 'full');
  assert.equal(requests.filter((request) => request.get('status') === 'accepted').length, 1);
  assert.equal(requests.filter((request) => request.get('status') === 'pending').length, 1);
});
