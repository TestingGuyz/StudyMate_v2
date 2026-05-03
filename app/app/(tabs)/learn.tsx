// LEARN SCREEN — Subject grid + Chapter list

import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, Platform,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, useAuth } from '../../lib/context';
import { getSubjectStates, getStudentProfile, SubjectState } from '../../lib/adaptiveEngine';
import { SUBJECTS } from '../../constants/subjects';
import { SubjectCard } from '../../components/SubjectCard';
import { ScreenSkeleton } from '../../components/LoadingSkeleton';

export default function LearnScreen() {
  const { colors } = useTheme();
  const { studentId } = useAuth();
  const [states, setStates] = useState<SubjectState[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      if (!studentId) return;
      try {
        const subStates = await getSubjectStates(studentId);
        setStates(subStates);
      } catch (err) {
        console.error('Failed to load subject states:', err);
      } finally {
        setLoading(false);
      }
    })();
  }, [studentId]);

  if (loading) return <ScreenSkeleton />;

  const getSubjectState = (subjectName: string) => {
    return states.find(s => s.subject === subjectName);
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Text style={[styles.title, { color: colors.text }]}>Subjects</Text>
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
        Your current focus areas
      </Text>

      <View style={styles.grid}>
        {SUBJECTS.map(subject => {
          const state = getSubjectState(subject.name);
          return (
            <SubjectCard
              key={subject.name}
              name={subject.name}
              icon={subject.icon}
              state={state?.state}
              weighted_avg={state?.weighted_avg}
              onPress={() =>
                router.push({
                  pathname: '/screens/ChapterDetailScreen',
                  params: { subject: subject.name },
                })
              }
            />
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 20, paddingTop: Platform.OS === 'ios' ? 60 : 48, paddingBottom: 32 },
  title: { fontSize: 28, fontWeight: '700', marginBottom: 4, letterSpacing: -0.5 },
  subtitle: { fontSize: 15, marginBottom: 24 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
});
