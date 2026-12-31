import React, { useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';
import { createUserWithEmailAndPassword, sendEmailVerification } from 'firebase/auth';
import { useNavigation } from '@react-navigation/native';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../../utils/firebase';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getAuthErrorMessage } from '../../utils/authErrors';

export default function SignUp() {
  const navigation = useNavigation<any>();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [ageAttested, setAgeAttested] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSignUp = async () => {
    setError(null);
    if (!ageAttested) {
      setError('Please confirm that you are 18 or older.');
      return;
    }

    if (!email.trim() || !password) {
      setError('Enter your email address and password.');
      return;
    }

    try {
      setBusy(true);
      const normalizedEmail = email.trim().toLowerCase();
      const cred = await createUserWithEmailAndPassword(auth, normalizedEmail, password);

      await setDoc(doc(db, 'users', cred.user.uid), {
        uid: cred.user.uid,
        email: cred.user.email,
        phone: '',
        displayName: '',
        profileCompleted: false,
        preferredLocations: [],
        ageAttested: true,
        ageAttestedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        isActive: true,
      });

      await sendEmailVerification(cred.user);
      navigation.goBack();
    } catch (e: unknown) {
      setError(getAuthErrorMessage(e, 'Unable to create your account. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, padding: 24, justifyContent: 'center' }}>
      <View style={{ gap: 16 }}>
        <Text style={{ fontSize: 28, fontWeight: '700', color: '#111827' }}>Create account</Text>
        <Text style={{ color: '#6B7280', lineHeight: 21 }}>
          Join commuters sharing journeys across Ireland.
        </Text>

        <TextInput
          accessibilityLabel="Email address"
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          placeholder="Email address"
          returnKeyType="next"
          textContentType="emailAddress"
          value={email}
          onChangeText={setEmail}
          style={{ borderWidth: 1, borderColor: '#D1D5DB', padding: 14, borderRadius: 12 }}
        />
        <TextInput
          accessibilityLabel="Password"
          autoCapitalize="none"
          autoComplete="new-password"
          placeholder="Password"
          secureTextEntry
          textContentType="newPassword"
          value={password}
          onChangeText={setPassword}
          style={{ borderWidth: 1, borderColor: '#D1D5DB', padding: 14, borderRadius: 12 }}
        />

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

        {error ? (
          <Text accessibilityRole="alert" style={{ color: '#B91C1C' }}>
            {error}
          </Text>
        ) : null}

        <Pressable
          accessibilityRole="button"
          onPress={onSignUp}
          disabled={busy}
          style={{
            padding: 15,
            borderRadius: 12,
            backgroundColor: '#6D5EF5',
            alignItems: 'center',
            opacity: busy ? 0.65 : 1,
          }}>
          {busy ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Create account</Text>
          )}
        </Pressable>

        <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} disabled={busy}>
          <Text style={{ color: '#6D5EF5', textAlign: 'center' }}>
            Already have an account? Sign in
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
