import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  ActivityIndicator,
  StyleSheet,
  Alert,
  Pressable,
  TextInput,
  Keyboard,
  TouchableWithoutFeedback,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { useNavigation } from '@react-navigation/native';

import Fab from '../../components/Fab';
import AppBottomSheet from '../../components/BottomSheetModal';
import CreateTripSheet from '../../components/CreateTripSheet';
import type { DriverRideDraft, LiftRequestDraft } from '../../components/CreateTripSheet';
import RideCard from '../../components/RideCard';
import LiftRequestCard from '../../components/LiftRequestCard';

import { auth, db } from '../../utils/firebase';
import { createRide, createLiftRequest, dateKeyFromDate } from '../../utils/firestoreWrites';

type FeedMode = 'RIDES' | 'LIFT_REQUESTS';

type RideListItem = {
  id: string;
  driverId: string;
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
  createdAt?: any;
  updatedAt?: any;
  dateKey: string;
};

type LiftRequestListItem = {
  id: string;
  passengerId: string;
  pickup: {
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
  seatsRequested: number;
  status: 'open' | 'matched' | 'cancelled' | 'expired';
  message?: string;
  createdAt?: any;
  updatedAt?: any;
  dateKey: string;
};

const Main = () => {
  const navigation = useNavigation<any>();

  const [sheetOpenKey, setSheetOpenKey] = useState(0);
  const [sheetIndex, setSheetIndex] = useState(-1);
  const [mode, setMode] = useState<FeedMode>('RIDES');

  const [rides, setRides] = useState<RideListItem[]>([]);
  const [liftRequests, setLiftRequests] = useState<LiftRequestListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [blockedUserIds, setBlockedUserIds] = useState<string[]>([]);
  const [blocksLoading, setBlocksLoading] = useState(true);
  const [blocksLoadFailed, setBlocksLoadFailed] = useState(false);
  const [blocksRetryKey, setBlocksRetryKey] = useState(0);
  const [searchText, setSearchText] = useState('');

  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    return onSnapshot(
      query(collection(db, 'userBlocks'), where('blockerId', '==', user.uid)),
      (snapshot) => {
        setBlockedUserIds(snapshot.docs.map((block) => block.data().blockedId as string));
        setBlocksLoadFailed(false);
        setBlocksLoading(false);
      },
      (error) => {
        console.error('Failed to load blocked users:', error);
        Alert.alert('Could not load blocked users', error.message);
        setBlocksLoadFailed(true);
        setBlocksLoading(false);
      }
    );
  }, [blocksRetryKey]);

  useEffect(() => {
    const today = dateKeyFromDate(new Date());

    if (mode === 'RIDES') {
      const q = query(
        collection(db, 'rides'),
        where('status', '==', 'open'),
        where('dateKey', '>=', today),
        orderBy('dateKey', 'asc'),
        limit(50)
      );

      const unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          const next: RideListItem[] = snapshot.docs.map((doc) => ({
            id: doc.id,
            ...(doc.data() as Omit<RideListItem, 'id'>),
          }));

          setRides(next);
          setLoading(false);
        },
        (error) => {
          console.error('Failed to load rides:', error);
          Alert.alert('Failed to load rides', error.message ?? 'Unknown error');
          setLoading(false);
        }
      );

      return unsubscribe;
    }

    const q = query(
      collection(db, 'liftRequests'),
      where('status', '==', 'open'),
      where('dateKey', '>=', today),
      orderBy('dateKey', 'asc'),
      limit(50)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const next: LiftRequestListItem[] = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...(doc.data() as Omit<LiftRequestListItem, 'id'>),
        }));

        setLiftRequests(next);
        setLoading(false);
      },
      (error) => {
        console.error('Failed to load lift requests:', error);
        Alert.alert('Failed to load lift requests', error.message ?? 'Unknown error');
        setLoading(false);
      }
    );

    return unsubscribe;
  }, [mode]);

  const changeMode = (nextMode: FeedMode) => {
    if (nextMode === mode) return;
    setLoading(true);
    setMode(nextMode);
  };

  const onOpenSheet = () => {
    Keyboard.dismiss();
    setSheetOpenKey((prev) => prev + 1);
    setSheetIndex(0);
  };

  const onCloseSheet = () => {
    setSheetIndex(-1);
  };

  const onCreateDriverRide = async (draft: DriverRideDraft) => {
    await createRide({
      start: draft.start,
      destination: draft.destination,
      date: draft.date,
      earliestAt: draft.earliest,
      latestAt: draft.latest,
      seatsTotal: draft.seatsTotal,
      notes: draft.notes,
    });

    onCloseSheet();
  };

  const onCreateLiftRequest = async (draft: LiftRequestDraft) => {
    await createLiftRequest({
      pickup: draft.pickup,
      destination: draft.destination,
      date: draft.date,
      earliestAt: draft.earliest,
      latestAt: draft.latest,
      seatsRequested: draft.seatsRequested,
      message: draft.message,
    });

    onCloseSheet();
  };

  const data: (RideListItem | LiftRequestListItem)[] = mode === 'RIDES' ? rides : liftRequests;
  const normalizedSearch = searchText.trim().toLocaleLowerCase();
  const visibleData = data.filter((item) => {
    const userId = 'driverId' in item ? item.driverId : item.passengerId;
    if (blockedUserIds.includes(userId)) return false;
    if (!normalizedSearch) return true;

    const startLabel = 'start' in item ? item.start?.label : item.pickup?.label;
    return [startLabel, item.destination?.label, item.dateKey]
      .filter((value): value is string => typeof value === 'string')
      .some((value) => value.toLocaleLowerCase().includes(normalizedSearch));
  });

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
        <View style={styles.screenContent}>
          <View style={styles.container}>
            <Text style={styles.title}>
              {mode === 'RIDES' ? 'Available rides' : 'Passengers looking for a ride'}
            </Text>

            <View style={styles.segmentRow}>
              <Pressable
                onPress={() => changeMode('RIDES')}
                style={[styles.segmentButton, mode === 'RIDES' && styles.segmentButtonActive]}>
                <Text style={[styles.segmentText, mode === 'RIDES' && styles.segmentTextActive]}>
                  Rides
                </Text>
              </Pressable>

              <Pressable
                onPress={() => changeMode('LIFT_REQUESTS')}
                style={[
                  styles.segmentButton,
                  mode === 'LIFT_REQUESTS' && styles.segmentButtonActive,
                ]}>
                <Text
                  style={[
                    styles.segmentText,
                    mode === 'LIFT_REQUESTS' && styles.segmentTextActive,
                  ]}>
                  Lift Requests
                </Text>
              </Pressable>
            </View>

            <TextInput
              accessibilityLabel="Search upcoming trips by town, destination, or date"
              autoCapitalize="words"
              clearButtonMode="while-editing"
              onChangeText={setSearchText}
              placeholder="Search towns, destinations, or date"
              returnKeyType="search"
              value={searchText}
              style={styles.searchInput}
            />

            {blocksLoadFailed ? (
              <View style={styles.centered}>
                <Text style={styles.emptyTitle}>Safety settings are unavailable</Text>
                <Text style={styles.helperText}>
                  Listings are hidden until your block list loads.
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setBlocksLoadFailed(false);
                    setBlocksLoading(true);
                    setBlocksRetryKey((current) => current + 1);
                  }}
                  style={styles.retryButton}>
                  <Text style={styles.retryText}>Try again</Text>
                </Pressable>
              </View>
            ) : loading || blocksLoading ? (
              <View style={styles.centered}>
                <ActivityIndicator size="large" />
                <Text style={styles.helperText}>Loading...</Text>
              </View>
            ) : visibleData.length === 0 ? (
              <View style={styles.centered}>
                <Text style={styles.emptyTitle}>
                  {searchText.trim() ? 'No matching trips' : 'Nothing here yet'}
                </Text>
                <Text style={styles.helperText}>
                  {searchText.trim()
                    ? 'Try another town or clear your search.'
                    : 'Tap + to create the first one.'}
                </Text>
              </View>
            ) : (
              <FlatList
                data={visibleData}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.listContent}
                showsVerticalScrollIndicator={false}
                renderItem={({ item }) =>
                  'driverId' in item ? (
                    <RideCard
                      ride={item}
                      onPress={() => {
                        navigation.navigate('RideDetails', { rideId: item.id });
                      }}
                    />
                  ) : (
                    <LiftRequestCard
                      request={item}
                      onPress={() => {
                        navigation.navigate('LiftRequestDetails', { liftRequestId: item.id });
                      }}
                    />
                  )
                }
              />
            )}
          </View>
        </View>
      </TouchableWithoutFeedback>

      <Fab onPress={onOpenSheet} />

      <AppBottomSheet index={sheetIndex} onChange={setSheetIndex}>
        <CreateTripSheet
          key={sheetOpenKey}
          defaultPickup={null}
          onCreateDriverRide={onCreateDriverRide}
          onCreateLiftRequest={onCreateLiftRequest}
          onClose={onCloseSheet}
        />
      </AppBottomSheet>
    </SafeAreaView>
  );
};

export default Main;

const styles = StyleSheet.create({
  screenContent: {
    flex: 1,
  },
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 12,
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  segmentButton: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
  },
  segmentButtonActive: {
    backgroundColor: '#E9E3FF',
  },
  segmentText: {
    color: '#4B5563',
    fontWeight: '500',
  },
  segmentTextActive: {
    color: '#6D5EF5',
    fontWeight: '700',
  },
  searchInput: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
    backgroundColor: '#FFFFFF',
  },
  retryButton: {
    marginTop: 6,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 11,
    backgroundColor: '#EEF2FF',
  },
  retryText: {
    color: '#4F46E5',
    fontWeight: '700',
  },
  listContent: {
    gap: 12,
    paddingBottom: 100,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
  },
  helperText: {
    color: '#6B7280',
    fontSize: 14,
  },
});
