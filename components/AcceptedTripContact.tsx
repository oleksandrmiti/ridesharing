import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../utils/firebase';

type Props = {
  relationshipId: string;
  relationshipType: 'rideRequest' | 'liftOffer';
};

type ContactResult = {
  displayName: string;
  phone: string | null;
};

export default function AcceptedTripContact({ relationshipId, relationshipType }: Props) {
  const [contact, setContact] = useState<ContactResult | null>(null);
  const [loading, setLoading] = useState(false);

  const onRevealContact = async () => {
    try {
      setLoading(true);
      const getContact = httpsCallable<
        { relationshipType: Props['relationshipType']; relationshipId: string },
        ContactResult
      >(functions, 'getAcceptedTripContact');
      const result = await getContact({ relationshipType, relationshipId });
      setContact(result.data);
    } catch (error) {
      Alert.alert(
        'Could not load contact details',
        error instanceof Error ? error.message : 'Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  if (contact) {
    return (
      <View style={styles.contact}>
        <Text style={styles.name}>{contact.displayName}</Text>
        <Text style={styles.phone}>
          {contact.phone ?? 'No phone number is available on this profile.'}
        </Text>
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      disabled={loading}
      onPress={onRevealContact}
      style={[styles.button, loading && styles.disabled]}>
      <Text style={styles.buttonText}>
        {loading ? 'Loading contact...' : 'Show coordination contact'}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignSelf: 'flex-start',
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: '#EEF2FF',
  },
  buttonText: {
    color: '#4F46E5',
    fontWeight: '700',
  },
  contact: {
    gap: 4,
    padding: 12,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
  },
  name: {
    color: '#111827',
    fontWeight: '700',
  },
  phone: {
    color: '#374151',
  },
  disabled: {
    opacity: 0.6,
  },
});
