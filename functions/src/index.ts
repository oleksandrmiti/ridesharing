import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore, type Query } from 'firebase-admin/firestore';
import { setGlobalOptions } from 'firebase-functions/v2';
import { HttpsError, onCall, type CallableRequest } from 'firebase-functions/v2/https';
import ngeohash from 'ngeohash';

initializeApp();
setGlobalOptions({ region: 'europe-west1', maxInstances: 10 });

const db = getFirestore();

type RideRequestAction = 'accept' | 'reject' | 'withdraw';
type LiftOfferAction = 'accept' | 'reject' | 'withdraw';

function requireUid(request: CallableRequest<unknown>): string {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Sign in to continue.');
  }
  if (request.auth.token.email_verified !== true) {
    throw new HttpsError('failed-precondition', 'Verify your email before using trip features.');
  }
  return request.auth.uid;
}

async function requireActiveCommuter(uid: string): Promise<void> {
  const profile = await db.doc(`users/${uid}`).get();
  if (
    !profile.exists ||
    profile.get('isActive') !== true ||
    profile.get('profileCompleted') !== true ||
    profile.get('ageAttested') !== true
  ) {
    throw new HttpsError(
      'failed-precondition',
      'Complete your profile and confirm you are 18 or older.'
    );
  }
}

function requireString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 200) {
    throw new HttpsError('invalid-argument', `Invalid ${field}.`);
  }
  return value;
}

type GeoLite = {
  geohash: string;
  lat: number;
  lng: number;
  label?: string;
};

function requireGeo(value: unknown, field: string): GeoLite {
  if (typeof value !== 'object' || value === null) {
    throw new HttpsError('invalid-argument', `Invalid ${field}.`);
  }
  const geo = value as Record<string, unknown>;
  if (
    typeof geo.geohash !== 'string' ||
    geo.geohash.length < 5 ||
    geo.geohash.length > 9 ||
    typeof geo.lat !== 'number' ||
    !Number.isFinite(geo.lat) ||
    geo.lat < -90 ||
    geo.lat > 90 ||
    typeof geo.lng !== 'number' ||
    !Number.isFinite(geo.lng) ||
    geo.lng < -180 ||
    geo.lng > 180 ||
    (geo.label !== undefined && (typeof geo.label !== 'string' || geo.label.length > 120)) ||
    ngeohash.encode(geo.lat, geo.lng, 6) !== geo.geohash
  ) {
    throw new HttpsError('invalid-argument', `Invalid ${field}.`);
  }

  return {
    geohash: geo.geohash,
    lat: geo.lat,
    lng: geo.lng,
    ...(typeof geo.label === 'string' ? { label: geo.label } : {}),
  };
}

function requireFutureTime(value: unknown, field: string): Date {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new HttpsError('invalid-argument', `Invalid ${field}.`);
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime()) || date.getTime() <= Date.now()) {
    throw new HttpsError('invalid-argument', `${field} must be in the future.`);
  }
  return date;
}

function irelandDateKey(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Dublin',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function displayName(
  profile: FirebaseFirestore.DocumentData | undefined,
  fallback: string
): string {
  const name = profile?.displayName;
  return typeof name === 'string' && name.trim() ? name.trim().slice(0, 80) : fallback;
}

function distanceKm(a: GeoLite, b: GeoLite): number {
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);
  const value = Math.sin(dLat / 2) ** 2 + Math.sin(dLng / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2);
  return 6371 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

export const createRide = onCall(async (call) => {
  const uid = requireUid(call);
  await requireActiveCommuter(uid);

  const start = requireGeo(call.data?.start, 'starting area');
  const destination = requireGeo(call.data?.destination, 'destination');
  const earliest = requireFutureTime(call.data?.earliestAt, 'Earliest time');
  const latest = requireFutureTime(call.data?.latestAt, 'Latest time');
  const seatsTotal = call.data?.seatsTotal;
  const notes = call.data?.notes;
  if (earliest.getTime() > latest.getTime()) {
    throw new HttpsError('invalid-argument', 'Earliest time must be before latest time.');
  }
  if (!Number.isInteger(seatsTotal) || seatsTotal < 1 || seatsTotal > 8) {
    throw new HttpsError('invalid-argument', 'Choose between 1 and 8 available seats.');
  }
  if (notes !== undefined && (typeof notes !== 'string' || notes.length > 300)) {
    throw new HttpsError('invalid-argument', 'Notes must be 300 characters or fewer.');
  }

  const profile = await db.doc(`users/${uid}`).get();
  const rideRef = db.collection('rides').doc();
  const cleanNotes = typeof notes === 'string' ? notes.trim() : '';
  await rideRef.create({
    driverId: uid,
    driverName: displayName(profile.data(), 'Driver'),
    driverRating: typeof profile.get('ratingAvg') === 'number' ? profile.get('ratingAvg') : null,
    start,
    destination,
    arrivalWindow: {
      earliestAt: earliest,
      latestAt: latest,
    },
    departAt: earliest,
    dateKey: irelandDateKey(earliest),
    seatsTotal,
    seatsAvailable: seatsTotal,
    status: 'open',
    ...(cleanNotes ? { notes: cleanNotes } : {}),
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });

  return { rideId: rideRef.id };
});

export const createRideRequest = onCall(async (call) => {
  const uid = requireUid(call);
  await requireActiveCommuter(uid);
  const rideId = requireString(call.data?.rideId, 'ride ID');
  const pickup = requireGeo(call.data?.pickup, 'pickup area');
  const seatsRequested = call.data?.seatsRequested;
  const message = call.data?.message;
  if (!Number.isInteger(seatsRequested) || seatsRequested < 1 || seatsRequested > 8) {
    throw new HttpsError('invalid-argument', 'Choose between 1 and 8 seats.');
  }
  if (message !== undefined && (typeof message !== 'string' || message.length > 300)) {
    throw new HttpsError('invalid-argument', 'Message must be 300 characters or fewer.');
  }

  const rideRef = db.doc(`rides/${rideId}`);
  const passengerRef = db.doc(`users/${uid}`);
  const requestRef = db.doc(`rideRequests/${rideId}_${uid}`);
  const legacyRequest = await db
    .collection('rideRequests')
    .where('rideId', '==', rideId)
    .where('passengerId', '==', uid)
    .where('status', 'in', ['pending', 'accepted'])
    .limit(1)
    .get();
  if (!legacyRequest.empty && legacyRequest.docs[0].id !== requestRef.id) {
    throw new HttpsError('already-exists', 'You have already requested or joined this ride.');
  }

  await db.runTransaction(async (transaction) => {
    const [ride, passenger] = await Promise.all([
      transaction.get(rideRef),
      transaction.get(passengerRef),
    ]);
    if (!ride.exists) throw new HttpsError('not-found', 'Ride not found.');
    const rideData = ride.data()!;
    if (rideData.driverId === uid) {
      throw new HttpsError('failed-precondition', 'You cannot request your own ride.');
    }
    if (rideData.status !== 'open' || rideData.seatsAvailable < seatsRequested) {
      throw new HttpsError('failed-precondition', 'This ride no longer has enough seats.');
    }

    const request = await transaction.get(requestRef);
    if (request.exists && ['pending', 'accepted'].includes(request.get('status'))) {
      throw new HttpsError('already-exists', 'You have already requested or joined this ride.');
    }

    const incomingBlockRef = db.doc(`userBlocks/${rideData.driverId}_${uid}`);
    const outgoingDriverBlockRef = db.doc(`userBlocks/${uid}_${rideData.driverId}`);
    const [incomingBlock, outgoingBlock] = await Promise.all([
      transaction.get(incomingBlockRef),
      transaction.get(outgoingDriverBlockRef),
    ]);
    if (incomingBlock.exists || outgoingBlock.exists) {
      throw new HttpsError('permission-denied', 'This interaction is unavailable.');
    }

    const cleanMessage = typeof message === 'string' ? message.trim() : '';
    transaction.set(requestRef, {
      rideId,
      driverId: rideData.driverId,
      driverName: rideData.driverName ?? null,
      passengerId: uid,
      passengerName: displayName(passenger.data(), 'Passenger'),
      status: 'pending',
      pickup,
      pickupDistanceKm: distanceKm(requireGeo(rideData.start, 'ride starting area'), pickup),
      seatsRequested,
      ...(cleanMessage ? { message: cleanMessage } : {}),
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  });

  return { requestId: requestRef.id };
});

export const createLiftRequest = onCall(async (call) => {
  const uid = requireUid(call);
  await requireActiveCommuter(uid);

  const pickup = requireGeo(call.data?.pickup, 'pickup area');
  const destination = requireGeo(call.data?.destination, 'destination');
  const earliest = requireFutureTime(call.data?.earliestAt, 'Earliest time');
  const latest = requireFutureTime(call.data?.latestAt, 'Latest time');
  const seatsRequested = call.data?.seatsRequested;
  const message = call.data?.message;
  if (earliest.getTime() > latest.getTime()) {
    throw new HttpsError('invalid-argument', 'Earliest time must be before latest time.');
  }
  if (!Number.isInteger(seatsRequested) || seatsRequested < 1 || seatsRequested > 8) {
    throw new HttpsError('invalid-argument', 'Choose between 1 and 8 seats.');
  }
  if (message !== undefined && (typeof message !== 'string' || message.length > 300)) {
    throw new HttpsError('invalid-argument', 'Message must be 300 characters or fewer.');
  }

  const profile = await db.doc(`users/${uid}`).get();
  const requestRef = db.collection('liftRequests').doc();
  const cleanMessage = typeof message === 'string' ? message.trim() : '';
  await requestRef.create({
    passengerId: uid,
    passengerName: displayName(profile.data(), 'Passenger'),
    pickup,
    destination,
    arrivalWindow: { earliestAt: earliest, latestAt: latest },
    dateKey: irelandDateKey(earliest),
    seatsRequested,
    status: 'open',
    ...(cleanMessage ? { message: cleanMessage } : {}),
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  return { liftRequestId: requestRef.id };
});

export const createLiftOffer = onCall(async (call) => {
  const uid = requireUid(call);
  await requireActiveCommuter(uid);
  const liftRequestId = requireString(call.data?.liftRequestId, 'lift request ID');
  const requestRef = db.doc(`liftRequests/${liftRequestId}`);
  const offerRef = db.doc(`liftOffers/${liftRequestId}_${uid}`);
  const driverRef = db.doc(`users/${uid}`);
  const legacyOffer = await db
    .collection('liftOffers')
    .where('liftRequestId', '==', liftRequestId)
    .where('driverId', '==', uid)
    .where('status', 'in', ['pending', 'accepted'])
    .limit(1)
    .get();
  if (!legacyOffer.empty && legacyOffer.docs[0].id !== offerRef.id) {
    throw new HttpsError('already-exists', 'You have already offered to help.');
  }

  await db.runTransaction(async (transaction) => {
    const [liftRequest, driver, existingOffer] = await Promise.all([
      transaction.get(requestRef),
      transaction.get(driverRef),
      transaction.get(offerRef),
    ]);
    if (!liftRequest.exists) throw new HttpsError('not-found', 'Lift request not found.');
    const requestData = liftRequest.data()!;
    if (requestData.status !== 'open' || requestData.passengerId === uid) {
      throw new HttpsError('failed-precondition', 'This lift request is no longer available.');
    }
    if (existingOffer.exists && ['pending', 'accepted'].includes(existingOffer.get('status'))) {
      throw new HttpsError('already-exists', 'You have already offered to help.');
    }

    const incomingBlockRef = db.doc(`userBlocks/${requestData.passengerId}_${uid}`);
    const outgoingBlockRef = db.doc(`userBlocks/${uid}_${requestData.passengerId}`);
    const [incomingBlock, outgoingBlock] = await Promise.all([
      transaction.get(incomingBlockRef),
      transaction.get(outgoingBlockRef),
    ]);
    if (incomingBlock.exists || outgoingBlock.exists) {
      throw new HttpsError('permission-denied', 'This interaction is unavailable.');
    }

    transaction.set(offerRef, {
      liftRequestId,
      driverId: uid,
      driverName: displayName(driver.data(), 'Driver'),
      passengerId: requestData.passengerId,
      passengerName: requestData.passengerName ?? null,
      start: requireGeo(requestData.pickup, 'pickup area'),
      destination: requireGeo(requestData.destination, 'destination'),
      arrivalWindow: requestData.arrivalWindow,
      dateKey: requestData.dateKey,
      seatsOffered: requestData.seatsRequested,
      status: 'pending',
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  });

  return { offerId: offerRef.id };
});

export const manageRideRequest = onCall(async (call) => {
  const uid = requireUid(call);
  await requireActiveCommuter(uid);

  const rideId = requireString(call.data?.rideId, 'ride ID');
  const requestId = requireString(call.data?.requestId, 'request ID');
  const action = call.data?.action as RideRequestAction;
  if (!['accept', 'reject', 'withdraw'].includes(action)) {
    throw new HttpsError('invalid-argument', 'Invalid ride request action.');
  }

  const rideRef = db.doc(`rides/${rideId}`);
  const requestRef = db.doc(`rideRequests/${requestId}`);

  await db.runTransaction(async (transaction) => {
    const requestSnapshot = await transaction.get(requestRef);
    if (!requestSnapshot.exists) throw new HttpsError('not-found', 'Ride request not found.');
    const requestData = requestSnapshot.data()!;
    if (requestData.rideId !== rideId) {
      throw new HttpsError('invalid-argument', 'The request does not belong to this ride.');
    }

    const rideSnapshot = await transaction.get(rideRef);
    if (!rideSnapshot.exists) throw new HttpsError('not-found', 'Ride not found.');
    const rideData = rideSnapshot.data()!;

    if (action === 'accept' || action === 'reject') {
      if (rideData.driverId !== uid) {
        throw new HttpsError('permission-denied', 'Only the driver can respond to this request.');
      }
      if (requestData.driverId !== uid || requestData.status !== 'pending') {
        throw new HttpsError('failed-precondition', 'This request is no longer pending.');
      }

      if (action === 'reject') {
        transaction.update(requestRef, {
          status: 'rejected',
          updatedAt: FieldValue.serverTimestamp(),
        });
        return;
      }

      const driverBlockRef = db.doc(`userBlocks/${uid}_${requestData.passengerId}`);
      const passengerBlockRef = db.doc(`userBlocks/${requestData.passengerId}_${uid}`);
      const [driverBlock, passengerBlock] = await Promise.all([
        transaction.get(driverBlockRef),
        transaction.get(passengerBlockRef),
      ]);
      if (driverBlock.exists || passengerBlock.exists) {
        throw new HttpsError('permission-denied', 'This interaction is unavailable.');
      }

      const seatsRequested = requestData.seatsRequested;
      if (
        rideData.status !== 'open' ||
        !Number.isInteger(seatsRequested) ||
        seatsRequested < 1 ||
        rideData.seatsAvailable < seatsRequested
      ) {
        throw new HttpsError('failed-precondition', 'There are not enough seats for this request.');
      }

      const seatsAvailable = rideData.seatsAvailable - seatsRequested;
      transaction.update(requestRef, {
        status: 'accepted',
        updatedAt: FieldValue.serverTimestamp(),
      });
      transaction.update(rideRef, {
        seatsAvailable,
        status: seatsAvailable === 0 ? 'full' : 'open',
        updatedAt: FieldValue.serverTimestamp(),
      });
      return;
    }

    if (requestData.passengerId !== uid) {
      throw new HttpsError('permission-denied', 'Only the passenger can withdraw this request.');
    }
    if (!['pending', 'accepted'].includes(requestData.status)) {
      throw new HttpsError('failed-precondition', 'This request can no longer be withdrawn.');
    }

    transaction.update(requestRef, {
      status: 'cancelled',
      updatedAt: FieldValue.serverTimestamp(),
    });

    if (requestData.status === 'accepted' && ['open', 'full'].includes(rideData.status)) {
      const seatsAvailable = Math.min(
        rideData.seatsTotal,
        rideData.seatsAvailable + requestData.seatsRequested
      );
      transaction.update(rideRef, {
        seatsAvailable,
        status: 'open',
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
  });

  return { ok: true };
});

export const cancelRide = onCall(async (call) => {
  const uid = requireUid(call);
  await requireActiveCommuter(uid);
  const rideId = requireString(call.data?.rideId, 'ride ID');
  const rideRef = db.doc(`rides/${rideId}`);

  await db.runTransaction(async (transaction) => {
    const ride = await transaction.get(rideRef);
    if (!ride.exists) throw new HttpsError('not-found', 'Ride not found.');
    if (ride.get('driverId') !== uid) {
      throw new HttpsError('permission-denied', 'Only the driver can cancel this ride.');
    }
    if (!['open', 'full'].includes(ride.get('status'))) {
      throw new HttpsError('failed-precondition', 'This ride can no longer be cancelled.');
    }
    transaction.update(rideRef, {
      status: 'cancelled',
      updatedAt: FieldValue.serverTimestamp(),
    });
  });

  await cancelRelatedDocs(
    db
      .collection('rideRequests')
      .where('rideId', '==', rideId)
      .where('status', 'in', ['pending', 'accepted'])
  );
  return { ok: true };
});

export const manageLiftOffer = onCall(async (call) => {
  const uid = requireUid(call);
  await requireActiveCommuter(uid);
  const offerId = requireString(call.data?.offerId, 'offer ID');
  const liftRequestId = requireString(call.data?.liftRequestId, 'lift request ID');
  const action = call.data?.action as LiftOfferAction;
  if (!['accept', 'reject', 'withdraw'].includes(action)) {
    throw new HttpsError('invalid-argument', 'Invalid lift offer action.');
  }

  const offerRef = db.doc(`liftOffers/${offerId}`);
  const requestRef = db.doc(`liftRequests/${liftRequestId}`);

  await db.runTransaction(async (transaction) => {
    const offer = await transaction.get(offerRef);
    if (!offer.exists) throw new HttpsError('not-found', 'Lift offer not found.');
    const offerData = offer.data()!;
    if (offerData.liftRequestId !== liftRequestId) {
      throw new HttpsError('invalid-argument', 'The offer does not belong to this lift request.');
    }

    const liftRequest = await transaction.get(requestRef);
    if (!liftRequest.exists) throw new HttpsError('not-found', 'Lift request not found.');
    const requestData = liftRequest.data()!;

    if (action === 'withdraw') {
      if (offerData.driverId !== uid || offerData.status !== 'pending') {
        throw new HttpsError(
          'failed-precondition',
          'Only the driver can withdraw a pending offer.'
        );
      }
      transaction.update(offerRef, {
        status: 'cancelled',
        updatedAt: FieldValue.serverTimestamp(),
      });
      return;
    }

    if (requestData.passengerId !== uid) {
      throw new HttpsError('permission-denied', 'Only the passenger can respond to this offer.');
    }
    if (offerData.status !== 'pending' || requestData.status !== 'open') {
      throw new HttpsError('failed-precondition', 'This offer is no longer available.');
    }

    const passengerBlockRef = db.doc(`userBlocks/${uid}_${offerData.driverId}`);
    const driverBlockRef = db.doc(`userBlocks/${offerData.driverId}_${uid}`);
    const [passengerBlock, driverBlock] = await Promise.all([
      transaction.get(passengerBlockRef),
      transaction.get(driverBlockRef),
    ]);
    if (passengerBlock.exists || driverBlock.exists) {
      throw new HttpsError('permission-denied', 'This interaction is unavailable.');
    }

    transaction.update(offerRef, {
      status: action === 'accept' ? 'accepted' : 'rejected',
      updatedAt: FieldValue.serverTimestamp(),
    });
    if (action === 'accept') {
      transaction.update(requestRef, {
        status: 'matched',
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
  });

  return { ok: true };
});

export const getAcceptedTripContact = onCall(async (call) => {
  const uid = requireUid(call);
  await requireActiveCommuter(uid);
  const relationshipType = call.data?.relationshipType;
  const relationshipId = requireString(call.data?.relationshipId, 'relationship ID');

  if (relationshipType !== 'rideRequest' && relationshipType !== 'liftOffer') {
    throw new HttpsError('invalid-argument', 'Invalid trip relationship.');
  }

  const collectionName = relationshipType === 'rideRequest' ? 'rideRequests' : 'liftOffers';
  const relationship = await db.doc(`${collectionName}/${relationshipId}`).get();
  if (!relationship.exists || relationship.get('status') !== 'accepted') {
    throw new HttpsError(
      'failed-precondition',
      'Contact details are available after a ride is accepted.'
    );
  }

  const data = relationship.data()!;
  const otherUserId =
    data.driverId === uid ? data.passengerId : data.passengerId === uid ? data.driverId : null;
  if (!otherUserId) {
    throw new HttpsError(
      'permission-denied',
      'Only trip participants can access coordination details.'
    );
  }

  const [profile, callerBlock, otherBlock] = await Promise.all([
    db.doc(`users/${otherUserId}`).get(),
    db.doc(`userBlocks/${uid}_${otherUserId}`).get(),
    db.doc(`userBlocks/${otherUserId}_${uid}`).get(),
  ]);
  if (callerBlock.exists || otherBlock.exists) {
    throw new HttpsError('permission-denied', 'This interaction is unavailable.');
  }
  return {
    displayName: displayName(profile.data(), 'Commuter'),
    phone:
      typeof profile.get('phone') === 'string' && profile.get('phone').trim()
        ? profile.get('phone').trim()
        : null,
  };
});

export const cancelLiftRequest = onCall(async (call) => {
  const uid = requireUid(call);
  await requireActiveCommuter(uid);
  const liftRequestId = requireString(call.data?.liftRequestId, 'lift request ID');
  const requestRef = db.doc(`liftRequests/${liftRequestId}`);

  await db.runTransaction(async (transaction) => {
    const request = await transaction.get(requestRef);
    if (!request.exists) throw new HttpsError('not-found', 'Lift request not found.');
    if (request.get('passengerId') !== uid) {
      throw new HttpsError('permission-denied', 'Only the passenger can cancel this lift request.');
    }
    if (!['open', 'matched'].includes(request.get('status'))) {
      throw new HttpsError('failed-precondition', 'This lift request can no longer be cancelled.');
    }
    transaction.update(requestRef, {
      status: 'cancelled',
      updatedAt: FieldValue.serverTimestamp(),
    });
  });

  await cancelRelatedDocs(
    db
      .collection('liftOffers')
      .where('liftRequestId', '==', liftRequestId)
      .where('status', 'in', ['pending', 'accepted'])
  );
  return { ok: true };
});

export const deleteAccount = onCall(async (call) => {
  const uid = requireUid(call);
  const queries: Query[] = [
    db.collection('rides').where('driverId', '==', uid),
    db.collection('rideRequests').where('driverId', '==', uid),
    db.collection('rideRequests').where('passengerId', '==', uid),
    db.collection('liftRequests').where('passengerId', '==', uid),
    db.collection('liftOffers').where('driverId', '==', uid),
    db.collection('liftOffers').where('passengerId', '==', uid),
    db.collection('reports').where('reporterId', '==', uid),
    db.collection('reports').where('reportedId', '==', uid),
    db.collection('userBlocks').where('blockerId', '==', uid),
    db.collection('userBlocks').where('blockedId', '==', uid),
  ];

  for (const query of queries) {
    await deleteQueryDocuments(query);
  }

  await db.doc(`users/${uid}`).delete();
  await getAuth().deleteUser(uid);
  return { ok: true };
});

async function cancelRelatedDocs(query: Query): Promise<void> {
  while (true) {
    const snapshot = await query.limit(400).get();
    if (snapshot.empty) return;
    const batch = db.batch();
    snapshot.docs.forEach((document) => {
      batch.update(document.ref, {
        status: 'cancelled',
        updatedAt: FieldValue.serverTimestamp(),
      });
    });
    await batch.commit();
  }
}

async function deleteQueryDocuments(query: Query): Promise<void> {
  while (true) {
    const snapshot = await query.limit(400).get();
    if (snapshot.empty) return;

    const batch = db.batch();
    snapshot.docs.forEach((document) => batch.delete(document.ref));
    await batch.commit();
  }
}
