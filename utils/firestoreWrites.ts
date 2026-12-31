import { httpsCallable } from 'firebase/functions';
import ngeohash from 'ngeohash';
import { functions } from '../utils/firebase';
import type { GeoLite } from '../store/firestore';

// ---- helpers ----

const round = (v: number, decimals: number) => Math.round(v * 10 ** decimals) / 10 ** decimals;

export const GEOHASH_PRECISION = 6;

export function toGeoLite(params: { lat: number; lng: number; label?: string }): GeoLite {
  const lat = round(params.lat, 2);
  const lng = round(params.lng, 2);
  return {
    lat,
    lng,
    geohash: ngeohash.encode(params.lat, params.lng, GEOHASH_PRECISION),
    label: params.label,
  };
}

export function dateKeyFromDate(d: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Dublin',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export async function cancelRide(rideId: string) {
  const cancel = httpsCallable<{ rideId: string }, { ok: true }>(functions, 'cancelRide');
  await cancel({ rideId });
}

export async function cancelLiftRequest(liftRequestId: string) {
  const cancel = httpsCallable<{ liftRequestId: string }, { ok: true }>(
    functions,
    'cancelLiftRequest'
  );
  await cancel({ liftRequestId });
}

export async function acceptRideRequest(params: { requestId: string; rideId: string }) {
  const manage = httpsCallable<
    { requestId: string; rideId: string; action: 'accept' },
    { ok: true }
  >(functions, 'manageRideRequest');
  await manage({ ...params, action: 'accept' });
}

export async function rejectRideRequest(params: { requestId: string; rideId: string }) {
  const manage = httpsCallable<
    { requestId: string; rideId: string; action: 'reject' },
    { ok: true }
  >(functions, 'manageRideRequest');
  await manage({ ...params, action: 'reject' });
}

export async function withdrawRideRequest(params: { requestId: string; rideId: string }) {
  const manage = httpsCallable<
    { requestId: string; rideId: string; action: 'withdraw' },
    { ok: true }
  >(functions, 'manageRideRequest');
  await manage({ ...params, action: 'withdraw' });
}

export async function acceptLiftOffer(params: { offerId: string; liftRequestId: string }) {
  const manage = httpsCallable<
    { offerId: string; liftRequestId: string; action: 'accept' },
    { ok: true }
  >(functions, 'manageLiftOffer');
  await manage({ ...params, action: 'accept' });
}

export async function rejectLiftOffer(params: { offerId: string; liftRequestId: string }) {
  const manage = httpsCallable<
    { offerId: string; liftRequestId: string; action: 'reject' },
    { ok: true }
  >(functions, 'manageLiftOffer');
  await manage({ ...params, action: 'reject' });
}

export async function withdrawLiftOffer(params: { offerId: string; liftRequestId: string }) {
  const manage = httpsCallable<
    { offerId: string; liftRequestId: string; action: 'withdraw' },
    { ok: true }
  >(functions, 'manageLiftOffer');
  await manage({ ...params, action: 'withdraw' });
}

// ---- writes ----

export async function createRide(params: {
  start: GeoLite;
  destination: GeoLite;
  earliestAt: Date;
  latestAt: Date;
  date: Date;
  seatsTotal: number;
  notes?: string;
}) {
  const create = httpsCallable<
    {
      start: GeoLite;
      destination: GeoLite;
      earliestAt: number;
      latestAt: number;
      seatsTotal: number;
      notes?: string;
    },
    { rideId: string }
  >(functions, 'createRide');
  const result = await create({
    start: params.start,
    destination: params.destination,
    earliestAt: params.earliestAt.getTime(),
    latestAt: params.latestAt.getTime(),
    seatsTotal: params.seatsTotal,
    notes: params.notes,
  });
  return result.data.rideId;
}

export async function createRideRequest(params: {
  rideId: string;
  pickup: GeoLite;
  seatsRequested: number;
  message?: string;
}) {
  const create = httpsCallable<
    {
      rideId: string;
      pickup: GeoLite;
      seatsRequested: number;
      message?: string;
    },
    { requestId: string }
  >(functions, 'createRideRequest');
  const result = await create(params);
  return result.data.requestId;
}

export async function createLiftRequest(params: {
  pickup: GeoLite;
  destination: GeoLite;
  earliestAt: Date;
  latestAt: Date;
  date: Date;
  seatsRequested: number;
  message?: string;
}) {
  const create = httpsCallable<
    {
      pickup: GeoLite;
      destination: GeoLite;
      earliestAt: number;
      latestAt: number;
      seatsRequested: number;
      message?: string;
    },
    { liftRequestId: string }
  >(functions, 'createLiftRequest');
  const result = await create({
    pickup: params.pickup,
    destination: params.destination,
    earliestAt: params.earliestAt.getTime(),
    latestAt: params.latestAt.getTime(),
    seatsRequested: params.seatsRequested,
    message: params.message,
  });
  return result.data.liftRequestId;
}

export async function createLiftOffer(params: { liftRequestId: string }) {
  const create = httpsCallable<{ liftRequestId: string }, { offerId: string }>(
    functions,
    'createLiftOffer'
  );
  const result = await create({ liftRequestId: params.liftRequestId });
  return result.data.offerId;
}
