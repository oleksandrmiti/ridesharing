import React, { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { sendPasswordResetEmail, signInWithEmailAndPassword } from 'firebase/auth';
import { useNavigation } from '@react-navigation/native';
import { auth } from '../../utils/firebase';
import { getAuthErrorMessage } from '../../utils/authErrors';

export default function SignIn() {
  const navigation = useNavigation<any>();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSignIn = async () => {
    setError(null);
    if (!email.trim() || !password) {
      setError('Enter your email address and password.');
      return;
    }

    try {
      setBusy(true);
      await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
    } catch (e: unknown) {
      setError(getAuthErrorMessage(e, 'Unable to sign in. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  const onResetPassword = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
      setError('Enter your email address first.');
      return;
    }

    setError(null);
    try {
      setBusy(true);
      await sendPasswordResetEmail(auth, normalizedEmail);
      Alert.alert(
        'Check your email',
        'If an account exists for this address, a password reset link has been sent.'
      );
    } catch (e: unknown) {
      setError(getAuthErrorMessage(e, 'Unable to send a password reset email. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, padding: 24, justifyContent: 'center' }}>
      <View style={{ gap: 16 }}>
        <Text style={{ fontSize: 28, fontWeight: '700', color: '#111827' }}>Welcome back</Text>
        <Text style={{ color: '#6B7280', lineHeight: 21 }}>
          Sign in to manage your rides and requests.
        </Text>

        <TextInput
          accessibilityLabel="Email address"
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          placeholder="Email address"
          textContentType="emailAddress"
          value={email}
          onChangeText={setEmail}
          style={{ borderWidth: 1, borderColor: '#D1D5DB', padding: 14, borderRadius: 12 }}
        />
        <TextInput
          accessibilityLabel="Password"
          autoCapitalize="none"
          autoComplete="current-password"
          placeholder="Password"
          secureTextEntry
          textContentType="password"
          value={password}
          onChangeText={setPassword}
          style={{ borderWidth: 1, borderColor: '#D1D5DB', padding: 14, borderRadius: 12 }}
        />

        {error ? (
          <Text accessibilityRole="alert" style={{ color: '#B91C1C' }}>
            {error}
          </Text>
        ) : null}

        <Pressable
          accessibilityRole="button"
          onPress={onSignIn}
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
            <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Sign in</Text>
          )}
        </Pressable>

        <Pressable accessibilityRole="button" onPress={onResetPassword} disabled={busy}>
          <Text style={{ color: '#6D5EF5', textAlign: 'center' }}>Forgot password?</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.navigate('SignUp')}
          disabled={busy}>
          <Text style={{ color: '#6D5EF5', textAlign: 'center' }}>Create account</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
