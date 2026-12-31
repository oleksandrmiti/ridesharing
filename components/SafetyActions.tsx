import React, { useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { auth } from '../utils/firebase';
import { blockUser, reportUser, type ReportCategory } from '../utils/safety';

type Props = {
  reportedUserId: string;
  rideId?: string;
};

const categories: { label: string; value: ReportCategory }[] = [
  { label: 'Safety concern', value: 'safety' },
  { label: 'Harassment', value: 'harassment' },
  { label: 'Spam or abuse', value: 'spam' },
  { label: 'Inaccurate listing', value: 'inaccurate_listing' },
  { label: 'Other', value: 'other' },
];

export default function SafetyActions({ reportedUserId, rideId }: Props) {
  const [reportVisible, setReportVisible] = useState(false);
  const [category, setCategory] = useState<ReportCategory>('safety');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);

  if (!auth.currentUser || auth.currentUser.uid === reportedUserId) return null;

  const onSubmitReport = async () => {
    const trimmedDetails = details.trim();
    if (!trimmedDetails) {
      Alert.alert('Add details', 'Please describe what happened so the report can be reviewed.');
      return;
    }

    try {
      setBusy(true);
      await reportUser({ reportedId: reportedUserId, rideId, category, details: trimmedDetails });
      setReportVisible(false);
      setDetails('');
      Alert.alert('Report submitted', 'Thank you. Your report has been recorded for review.');
    } catch (error) {
      Alert.alert(
        'Could not submit report',
        error instanceof Error ? error.message : 'Please try again.'
      );
    } finally {
      setBusy(false);
    }
  };

  const onBlock = () => {
    Alert.alert(
      'Block this user?',
      'You will no longer see their open listings or be able to request or offer a ride with them.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Block',
          style: 'destructive',
          onPress: async () => {
            try {
              setBusy(true);
              await blockUser(reportedUserId);
              Alert.alert('User blocked', 'Their open listings will no longer appear.');
            } catch (error) {
              Alert.alert(
                'Could not block user',
                error instanceof Error ? error.message : 'Please try again.'
              );
            } finally {
              setBusy(false);
            }
          },
        },
      ]
    );
  };

  return (
    <>
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={() => setReportVisible(true)}
          style={styles.actionButton}>
          <Text style={styles.actionText}>Report</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={onBlock}
          style={styles.actionButton}>
          <Text style={styles.actionText}>Block</Text>
        </Pressable>
      </View>

      <Modal
        visible={reportVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setReportVisible(false)}>
        <View style={styles.backdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.title}>Report a concern</Text>
            <Text style={styles.helper}>
              Share only information needed to review this concern. Do not include passwords or
              payment details.
            </Text>

            <Picker
              accessibilityLabel="Report category"
              selectedValue={category}
              onValueChange={(value: ReportCategory) => setCategory(value)}>
              {categories.map((option) => (
                <Picker.Item key={option.value} label={option.label} value={option.value} />
              ))}
            </Picker>

            <TextInput
              accessibilityLabel="Report details"
              value={details}
              onChangeText={setDetails}
              maxLength={1000}
              multiline
              placeholder="What should our safety team know?"
              textAlignVertical="top"
              style={styles.details}
            />

            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={onSubmitReport}
              style={[styles.submitButton, busy && styles.disabled]}>
              <Text style={styles.submitText}>{busy ? 'Submitting...' : 'Submit report'}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => setReportVisible(false)}
              style={styles.cancelButton}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  actionButton: {
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  actionText: {
    color: '#B91C1C',
    fontWeight: '600',
  },
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  modalCard: {
    gap: 12,
    borderRadius: 18,
    padding: 18,
    backgroundColor: '#FFFFFF',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
  },
  helper: {
    color: '#6B7280',
    lineHeight: 20,
  },
  details: {
    minHeight: 120,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 12,
    padding: 12,
  },
  submitButton: {
    alignItems: 'center',
    borderRadius: 12,
    padding: 14,
    backgroundColor: '#6D5EF5',
  },
  submitText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  cancelButton: {
    alignItems: 'center',
    padding: 10,
  },
  cancelText: {
    color: '#4B5563',
    fontWeight: '600',
  },
  disabled: {
    opacity: 0.6,
  },
});
