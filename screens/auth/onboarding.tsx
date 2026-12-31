import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, Pressable, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { auth, db } from '../../utils/firebase';
import { signOut } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import * as Location from 'expo-location';
import ngeohash from 'ngeohash';

type PreferredLocation = {
  id?: string;
  label: string;
  geohash: string;
  lat: number;
  lng: number;
};

const makeId = () => `${Date.now()}-${Math.random().toString(16).slice(2)}`;

const round = (v: number, decimals: number) => Math.round(v * 10 ** decimals) / 10 ** decimals;

export default function OnboardingScreen() {
  const uid = auth.currentUser?.uid;
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [ageAttested, setAgeAttested] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locationLabel, setLocationLabel] = useState('');
  const [preferredLocation, setPreferredLocation] = useState<PreferredLocation | null>(null);

  useEffect(() => {
    const load = async () => {
      if (!uid) return;
      try {
        const snap = await getDoc(doc(db, 'users', uid));
        if (snap.exists()) {
          const d = snap.data() as any;
          setDisplayName(d.displayName ?? '');
          setAgeAttested(d.ageAttested === true);
          const locs = d.preferredLocations ?? [];
          if (Array.isArray(locs) && locs.length > 0) {
            setPreferredLocation(locs[0]);
            setLocationLabel(locs[0].label ?? 'Home');
          }
        }
      } catch (e: any) {
        Alert.alert('Failed to load profile', e?.message ?? 'Unknown error');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [uid]);

  const onUseCurrentArea = async () => {
    setError(null);
    if (!uid) return;

    try {
      setBusy(true);

      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Permission needed',
          'Location permission is required to set a preferred area.'
        );
        return;
      }

      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;

      const latCoarse = round(lat, 3);
      const lngCoarse = round(lng, 3);

      const geohashPrecision = 6;

      let publicLabel = 'Pinned area';

      try {
        const places = await Location.reverseGeocodeAsync({
          latitude: lat,
          longitude: lng,
        });

        const place = places?.[0];
        publicLabel =
          place?.district || place?.subregion || place?.city || place?.region || 'Pinned area';
      } catch {}

      setPreferredLocation({
        id: makeId(),
        label: publicLabel,
        geohash: ngeohash.encode(latCoarse, lngCoarse, geohashPrecision),
        lat: latCoarse,
        lng: lngCoarse,
      });
    } catch (e: any) {
      Alert.alert('Failed to get location', e?.message ?? 'Unknown error');
    } finally {
      setBusy(false);
    }
  };

  const onSave = async () => {
    setError(null);
    if (!uid) return;

    const name = displayName.trim();
    if (!name) return setError('Please enter your name.');
    if (name.length > 80) return setError('Your name must be 80 characters or fewer.');
    if (!ageAttested) return setError('Please confirm that you are 18 or older.');

    try {
      setBusy(true);
      await auth.currentUser?.getIdToken(true);

      const userRef = doc(db, 'users', uid);
      const snap = await getDoc(userRef);
      const existingLocations = snap.exists()
        ? ((snap.data() as any).preferredLocations ?? [])
        : [];

      const update: any = {
        uid,
        email: auth.currentUser?.email ?? null,
        displayName: name,
        ageAttested: true,
        profileCompleted: true,
        updatedAt: serverTimestamp(),
      };

      if (!snap.exists() || (snap.data() as any).ageAttested !== true) {
        update.ageAttestedAt = serverTimestamp();
      }

      // Save preferred location if user set it
      if (
        preferredLocation &&
        (!Array.isArray(existingLocations) || existingLocations.length === 0)
      ) {
        const locId = preferredLocation.id ?? makeId();

        update.preferredLocations = [
          {
            id: locId,
            privateLabel: locationLabel.trim() || 'Home',
            publicLabel: preferredLocation.label,
            geohash: preferredLocation.geohash,
            lat: preferredLocation.lat,
            lng: preferredLocation.lng,
            createdAt: new Date().toISOString(),
          },
        ];

        update.defaultPreferredLocationId = locId;
      }

      await setDoc(userRef, update, { merge: true });
    } catch (e: any) {
      Alert.alert('Failed to save', e?.message ?? 'Unknown error');
    } finally {
      setBusy(false);
    }
  };

  const onSignOut = async () => {
    try {
      await signOut(auth);
    } catch (e: any) {
      Alert.alert('Sign out failed', e?.message ?? 'Unknown error');
    }
  };

  if (loading) return null;

  return (
    <SafeAreaView style={{ flex: 1, padding: 16 }}>
      <View style={{ gap: 12 }}>
        <Text style={{ fontSize: 28, fontWeight: '700', color: '#111827' }}>Finish setup</Text>
        <Text style={{ color: '#6B7280', lineHeight: 21 }}>
          Add the basics commuters need to recognize you. Location is optional.
        </Text>

        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: ageAttested }}
          onPress={() => setAgeAttested((current) => !current)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 }}>
          <View
            style={{
              width: 22,
              height: 22,
              borderWidth: 1,
              borderColor: ageAttested ? '#6D5EF5' : '#9CA3AF',
              borderRadius: 6,
              backgroundColor: ageAttested ? '#6D5EF5' : '#FFFFFF',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            {ageAttested ? <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>✓</Text> : null}
          </View>
          <Text style={{ flex: 1, color: '#374151' }}>I confirm that I am 18 or older.</Text>
        </Pressable>

        <TextInput
          accessibilityLabel="Your name"
          autoCapitalize="words"
          maxLength={80}
          placeholder="Your name"
          value={displayName}
          onChangeText={setDisplayName}
          style={{ borderWidth: 1, borderColor: '#D1D5DB', padding: 14, borderRadius: 12 }}
        />

        <Text style={{ fontSize: 18, fontWeight: '600', marginTop: 8 }}>
          Preferred pickup area (optional)
        </Text>

        <TextInput
          placeholder="Label (e.g., Home, Apartment)"
          value={locationLabel}
          onChangeText={setLocationLabel}
          style={{ borderWidth: 1, borderColor: '#D1D5DB', padding: 14, borderRadius: 12 }}
        />

        <Pressable
          onPress={onUseCurrentArea}
          disabled={busy}
          style={{ padding: 12, borderRadius: 8, borderWidth: 1, opacity: busy ? 0.6 : 1 }}>
          <Text style={{ color: '#374151' }}>
            {preferredLocation
              ? `Area set: ${preferredLocation.label}`
              : 'Use current area (optional)'}
          </Text>
        </Pressable>

        {error ? (
          <Text accessibilityRole="alert" style={{ color: '#B91C1C' }}>
            {error}
          </Text>
        ) : null}

        <Pressable
          onPress={onSave}
          disabled={busy}
          style={{
            padding: 14,
            borderRadius: 12,
            backgroundColor: '#6D5EF5',
            alignItems: 'center',
            opacity: busy ? 0.6 : 1,
          }}>
          <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Continue</Text>
        </Pressable>

        <Pressable
          onPress={onSignOut}
          disabled={busy}
          style={{ padding: 14, borderRadius: 12, alignItems: 'center', opacity: busy ? 0.6 : 1 }}>
          <Text>Sign out</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
