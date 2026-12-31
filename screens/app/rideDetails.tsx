import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ActivityIndicator,
  StyleSheet,
  Alert,
  Pressable,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  doc,
  getDoc,
  collection,
  onSnapshot,
  query,
  where,
  orderBy,
  limit,
} from 'firebase/firestore';
import { db, auth } from '../../utils/firebase';
import {
  acceptRideRequest,
  cancelRide,
  createRideRequest,
  rejectRideRequest,
  withdrawRideRequest,
} from '../../utils/firestoreWrites';
import { useNavigation } from '@react-navigation/native';
import MapView, { Marker } from 'react-native-maps';
import SafetyActions from '../../components/SafetyActions';
import LocationSelectModal from '../../components/LocationSelectModal';
import MapPickerModal from '../../components/MapPickerModal';
import AcceptedTripContact from '../../components/AcceptedTripContact';
import type { GeoLite } from '../../store/firestore';

type Props = {
  route: {
    params: {
      rideId: string;
    };
  };
  navigation: any;
};

type RideDetailsData = {
  id: string;
  driverId: string;
  driverName: string;
  start: {
    geohash: string;
    lat: number;
    lng: number;
    label?: string;
  };
  destination: {
    geohash: string;
    lat: number;
    lng: number;
    label?: string;
  };
  arrivalWindow: {
    earliestAt: any;
    latestAt: any;
  };
  seatsTotal: number;
  seatsAvailable: number;
  status: 'open' | 'full' | 'cancelled' | 'completed';
  notes?: string;
  dateKey: string;
};

function formatTime(ts: any) {
  if (!ts) return '--:--';

  const date =
    typeof ts?.toDate === 'function' ? ts.toDate() : ts instanceof Date ? ts : new Date(ts);

  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function RideDetails({ route }: Props) {
  const { rideId } = route.params;
  const navigation = useNavigation<any>();
  const [ride, setRide] = useState<RideDetailsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [changingRequest, setChangingRequest] = useState(false);
  const [requests, setRequests] = useState<any[]>([]);
  const [selectedPickup, setSelectedPickup] = useState<GeoLite | null>(null);
  const [locationSelectOpen, setLocationSelectOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const currentUid = auth.currentUser?.uid;
  const isOwner = currentUid === ride?.driverId;
  const [myRequestId, setMyRequestId] = useState<string | null>(null);
  const [myRequestStatus, setMyRequestStatus] = useState<string | null>(null);
  const alreadyRequestedOrJoined = myRequestStatus === 'pending' || myRequestStatus === 'accepted';
  const visiblePassengerRequests = requests.filter((request) =>
    ['pending', 'accepted'].includes(request.status)
  );

  useEffect(() => {
    const loadRide = async () => {
      try {
        const snap = await getDoc(doc(db, 'rides', rideId));

        if (!snap.exists()) {
          Alert.alert('Ride not found');
          navigation.goBack();
          return;
        }

        setRide({
          id: snap.id,
          ...(snap.data() as Omit<RideDetailsData, 'id'>),
        });
      } catch (e: any) {
        Alert.alert('Failed to load ride', e?.message ?? 'Unknown error');
      } finally {
        setLoading(false);
      }
    };

    loadRide();
  }, [rideId, navigation]);

  useEffect(() => {
    const user = auth.currentUser;
    if (!user || !rideId) return;

    const q = query(
      collection(db, 'rideRequests'),
      where('rideId', '==', rideId),
      where('passengerId', '==', user.uid),
      where('status', 'in', ['pending', 'accepted']),
      limit(1)
    );

    const unsub = onSnapshot(q, (snapshot) => {
      if (snapshot.empty) {
        setMyRequestId(null);
        setMyRequestStatus(null);
      } else {
        setMyRequestId(snapshot.docs[0].id);
        setMyRequestStatus((snapshot.docs[0].data() as any).status);
      }
    });

    return unsub;
  }, [rideId]);

  useEffect(() => {
    const user = auth.currentUser;
    if (!user || !rideId) return;

    const q = query(
      collection(db, 'rideRequests'),
      where('rideId', '==', rideId),
      where('driverId', '==', user.uid),
      orderBy('createdAt', 'desc'),
      limit(50)
    );

    const unsub = onSnapshot(
      q,
      (snapshot) => {
        setRequests(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      (error) => {
        console.error('Failed to load passenger requests:', error);
        Alert.alert('Failed to load requests', error.message);
      }
    );

    return unsub;
  }, [rideId]);

  const getDefaultPickup = async (): Promise<GeoLite | null> => {
    const user = auth.currentUser;
    if (!user) throw new Error('Not authenticated');

    const snap = await getDoc(doc(db, 'users', user.uid));
    const data = snap.exists() ? (snap.data() as any) : null;
    const locations = Array.isArray(data?.preferredLocations) ? data.preferredLocations : [];
    const defaultId = data?.defaultPreferredLocationId;
    const selected = locations.find((location: any) => location.id === defaultId) ?? locations[0];

    if (!selected) return null;

    return {
      geohash: selected.geohash,
      lat: selected.lat,
      lng: selected.lng,
      label: selected.publicLabel ?? selected.label ?? 'Pickup area',
    };
  };

  const onRequestToJoin = async () => {
    if (!ride) return;

    const user = auth.currentUser;
    if (!user) {
      Alert.alert('You need to be signed in.');
      return;
    }

    if (user.uid === ride.driverId) {
      Alert.alert('This is your own ride.');
      return;
    }

    if (ride.status !== 'open') {
      Alert.alert('This ride is no longer open.');
      return;
    }

    if (ride.seatsAvailable < 1) {
      Alert.alert('No seats available.');
      return;
    }

    try {
      setJoining(true);
      const pickup = selectedPickup ?? (await getDefaultPickup());
      if (!pickup) {
        setLocationSelectOpen(true);
        return;
      }

      await createRideRequest({
        rideId: ride.id,
        pickup,
        seatsRequested: 1,
        message: '',
      });

      Alert.alert('Request sent', 'Your request to join this ride has been sent.');
      navigation.goBack();
    } catch (e: any) {
      Alert.alert('Failed to send request', e?.message ?? 'Unknown error');
    } finally {
      setJoining(false);
    }
  };

  const onCancelRide = async () => {
    if (!ride) return;

    try {
      await cancelRide(ride.id);
      Alert.alert('Cancelled', 'Ride cancelled.');
      navigation.goBack();
    } catch (e: any) {
      Alert.alert('Failed to cancel ride', e?.message ?? 'Unknown error');
    }
  };

  const onAcceptRequest = async (request: any) => {
    if (!ride) return;

    try {
      await acceptRideRequest({
        requestId: request.id,
        rideId: ride.id,
      });

      Alert.alert('Request accepted');
    } catch (e: any) {
      Alert.alert('Failed to accept request', e?.message ?? 'Unknown error');
    }
  };

  const onRejectRequest = async (request: any) => {
    try {
      await rejectRideRequest({ requestId: request.id, rideId });
    } catch (e: any) {
      Alert.alert('Failed to reject request', e?.message ?? 'Unknown error');
    }
  };

  const onWithdrawRequest = async () => {
    if (!ride || !myRequestId || !myRequestStatus) return;
    try {
      setChangingRequest(true);
      await withdrawRideRequest({
        requestId: myRequestId,
        rideId: ride.id,
      });
      Alert.alert('Request withdrawn', 'Your request has been withdrawn.');
    } catch (e: any) {
      Alert.alert('Could not withdraw request', e?.message ?? 'Please try again.');
    } finally {
      setChangingRequest(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.centered}>
        <ActivityIndicator size="large" />
        <Text>Loading ride...</Text>
      </SafeAreaView>
    );
  }

  if (!ride) {
    return (
      <SafeAreaView style={styles.centered}>
        <Text>Ride not found.</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Ride Details</Text>

        <View style={styles.card}>
          <Text style={styles.sectionLabel}>Driver name</Text>
          <Text style={styles.value}>{ride.driverName}</Text>

          <Text style={styles.sectionLabel}>From</Text>
          <Text style={styles.value}>{ride.start?.label ?? 'Unknown start'}</Text>

          <Text style={styles.sectionLabel}>To</Text>
          <Text style={styles.value}>{ride.destination?.label ?? 'Unknown destination'}</Text>

          <Text style={styles.sectionLabel}>Date</Text>
          <Text style={styles.value}>{ride.dateKey}</Text>

          <Text style={styles.sectionLabel}>Arrival window</Text>
          <Text style={styles.value}>
            {formatTime(ride.arrivalWindow?.earliestAt)} -{' '}
            {formatTime(ride.arrivalWindow?.latestAt)}
          </Text>

          <Text style={styles.sectionLabel}>Seats</Text>
          <Text style={styles.value}>
            {ride.seatsAvailable}/{ride.seatsTotal}
          </Text>

          <Text style={styles.sectionLabel}>Status</Text>
          <Text style={styles.value}>{ride.status}</Text>

          {ride.notes ? (
            <>
              <Text style={styles.sectionLabel}>Notes</Text>
              <Text style={styles.value}>{ride.notes}</Text>
            </>
          ) : null}
        </View>

        {isOwner && visiblePassengerRequests.length > 0 ? (
          <View style={styles.mapCard}>
            <Text style={styles.sectionTitle}>Passenger pickup areas</Text>

            <MapView
              style={styles.map}
              initialRegion={{
                latitude: ride.start.lat,
                longitude: ride.start.lng,
                latitudeDelta: 0.08,
                longitudeDelta: 0.08,
              }}>
              <Marker
                coordinate={{
                  latitude: ride.start.lat,
                  longitude: ride.start.lng,
                }}
                title="Your start"
                description={ride.start.label ?? 'Driver start'}
                pinColor="blue"
              />

              <Marker
                coordinate={{
                  latitude: ride.destination.lat,
                  longitude: ride.destination.lng,
                }}
                title="Destination"
                description={ride.destination.label ?? 'Destination'}
                pinColor="green"
              />

              {visiblePassengerRequests
                .filter((request) => request.pickup?.lat && request.pickup?.lng)
                .map((request) => (
                  <Marker
                    key={request.id}
                    coordinate={{
                      latitude: request.pickup.lat,
                      longitude: request.pickup.lng,
                    }}
                    title={request.passengerName ?? 'Passenger'}
                    description={`${request.pickup?.label ?? 'Pickup area'} · ${request.status}`}
                    pinColor={request.status === 'accepted' ? 'purple' : 'red'}
                  />
                ))}
            </MapView>
          </View>
        ) : null}

        {isOwner ? (
          <>
            <Text style={styles.sectionTitle}>Manage Ride</Text>

            {ride.status === 'open' || ride.status === 'full' ? (
              <Pressable onPress={onCancelRide} style={styles.deleteButton}>
                <Text style={styles.deleteText}>Cancel Ride</Text>
              </Pressable>
            ) : null}

            <Text style={styles.sectionTitle}>Passenger Requests</Text>

            {requests.length === 0 ? (
              <Text style={styles.helperText}>No passenger requests yet.</Text>
            ) : alreadyRequestedOrJoined ? (
              <Pressable
                accessibilityRole="button"
                onPress={onWithdrawRequest}
                disabled={changingRequest}
                style={[styles.secondaryButton, changingRequest && { opacity: 0.6 }]}>
                <Text>{changingRequest ? 'Withdrawing...' : 'Withdraw request'}</Text>
              </Pressable>
            ) : (
              requests.map((request) => (
                <View key={request.id} style={styles.offerCard}>
                  <Text style={styles.value}>
                    Passenger: {request.passengerName ?? 'Unknown passenger'}
                  </Text>

                  <Text style={styles.value}>
                    Pickup: {request.pickup?.label ?? 'Unknown pickup'}
                  </Text>

                  {typeof request.pickupDistanceKm === 'number' ? (
                    <Text style={styles.value}>
                      Approx. from your start: {request.pickupDistanceKm.toFixed(1)} km
                    </Text>
                  ) : null}

                  <Text style={styles.value}>Status: {request.status}</Text>
                  <Text style={styles.value}>Seats: {request.seatsRequested}</Text>
                  {request.status === 'accepted' ? (
                    <AcceptedTripContact
                      relationshipId={request.id}
                      relationshipType="rideRequest"
                    />
                  ) : null}

                  {request.message ? (
                    <Text style={styles.value}>Message: {request.message}</Text>
                  ) : null}
                  {request.passengerId ? (
                    <SafetyActions reportedUserId={request.passengerId} rideId={ride.id} />
                  ) : null}

                  {request.status === 'pending' ? (
                    <View style={styles.actionRow}>
                      <Pressable
                        onPress={() => onAcceptRequest(request)}
                        style={styles.acceptButton}>
                        <Text style={styles.acceptText}>Accept</Text>
                      </Pressable>

                      <Pressable
                        onPress={() => onRejectRequest(request)}
                        style={styles.rejectButton}>
                        <Text style={styles.rejectText}>Reject</Text>
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              ))
            )}
          </>
        ) : alreadyRequestedOrJoined ? (
          <>
            {myRequestStatus === 'accepted' ? (
              <AcceptedTripContact
                relationshipId={myRequestId ?? ''}
                relationshipType="rideRequest"
              />
            ) : null}
            <Pressable
              accessibilityRole="button"
              onPress={onWithdrawRequest}
              disabled={changingRequest}
              style={[styles.secondaryButton, changingRequest && { opacity: 0.6 }]}>
              <Text>{changingRequest ? 'Withdrawing...' : 'Withdraw request'}</Text>
            </Pressable>
          </>
        ) : (
          <Pressable
            onPress={onRequestToJoin}
            disabled={joining || ride.status !== 'open' || ride.seatsAvailable < 1}
            style={[
              styles.primaryButton,
              (joining || ride.status !== 'open' || ride.seatsAvailable < 1) && {
                opacity: 0.6,
              },
            ]}>
            <Text style={styles.primaryButtonText}>
              {joining ? 'Sending request...' : 'Request to join'}
            </Text>
          </Pressable>
        )}

        {!isOwner ? <SafetyActions reportedUserId={ride.driverId} rideId={ride.id} /> : null}
        <Pressable onPress={() => navigation.goBack()} style={styles.secondaryButton}>
          <Text>Back</Text>
        </Pressable>
      </ScrollView>
      <LocationSelectModal
        visible={locationSelectOpen}
        onClose={() => setLocationSelectOpen(false)}
        onSelect={setSelectedPickup}
        onOpenMap={() => setMapOpen(true)}
      />
      <MapPickerModal
        visible={mapOpen}
        onClose={() => setMapOpen(false)}
        onConfirm={setSelectedPickup}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  container: {
    padding: 16,
    gap: 14,
    paddingBottom: 40,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#111827',
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    gap: 6,
  },
  sectionLabel: {
    marginTop: 8,
    fontSize: 13,
    color: '#6B7280',
    fontWeight: '600',
  },
  value: {
    fontSize: 16,
    color: '#111827',
  },
  primaryButton: {
    backgroundColor: '#6D5EF5',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 16,
  },
  secondaryButton: {
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
    marginTop: 8,
  },
  helperText: {
    color: '#6B7280',
  },
  offerCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    gap: 6,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  acceptButton: {
    flex: 1,
    backgroundColor: '#DCFCE7',
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  acceptText: {
    color: '#15803D',
    fontWeight: '700',
  },
  rejectButton: {
    flex: 1,
    backgroundColor: '#FEE2E2',
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  rejectText: {
    color: '#DC2626',
    fontWeight: '700',
  },
  deleteButton: {
    backgroundColor: '#FEE2E2',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  deleteText: {
    color: '#DC2626',
    fontWeight: '700',
  },
  mapCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    gap: 10,
  },

  map: {
    height: 220,
    borderRadius: 14,
  },
});
