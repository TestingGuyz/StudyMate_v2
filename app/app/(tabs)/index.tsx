// HOME DASHBOARD — Screen 1
// Greeting, streak, mood check-in, AI nudge, stats, quick actions

import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  RefreshControl, Platform,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, useAuth } from '../../lib/context';
import { getStudentProfile, getSubjectStates, StudentProfile } from '../../lib/adaptiveEngine';
import { readQuery } from '../../lib/neo4j';
import { computeStressVerdict } from '../../lib/stressDetection';
import { MoodCheckIn } from '../../components/MoodCheckIn';
import { AdaptiveNudgeCard } from '../../components/AdaptiveNudgeCard';
import { CrisisCard } from '../../components/CrisisCard';
import { ScreenSkeleton } from '../../components/LoadingSkeleton';

export default function HomeScreen() {
  const { colors, isDark } = useTheme();
  const { studentId } = useAuth();
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showMoodCheck, setShowMoodCheck] = useState(true);
  const [isCrisis, setIsCrisis] = useState(false);
  const [weekStats, setWeekStats] = useState({ quizzes: 0, avgScore: 0, studyMins: 0 });

  const fetchData = useCallback(async () => {
    if (!studentId) return;
    try {
      const p = await getStudentProfile(studentId);
      setProfile(p);

      // Check if mood already logged today
      const moodToday = await readQuery(
        `MATCH (s:Student {id: $studentId})-[:LOGGED_MOOD]->(m:MoodLog)
         WHERE m.date > datetime() - duration('P1D')
         RETURN m LIMIT 1`,
        { studentId }
      );
      setShowMoodCheck(moodToday.length === 0);

      // Check crisis status
      const recentMoods = await readQuery(
        `MATCH (s:Student {id: $studentId})-[:LOGGED_MOOD]->(m:MoodLog)
         WHERE m.date > datetime() - duration('P7D')
         RETURN m.stress_level AS stress_level, m.date AS date
         ORDER BY m.date DESC`,
        { studentId }
      );
      const sessions = await readQuery(
        `MATCH (s:Student {id: $studentId})-[:STUDIED]->(ss:StudySession)
         WHERE ss.date > datetime() - duration('P7D')
         RETURN count(ss) AS count`,
        { studentId }
      );
      const quizzes = await readQuery(
        `MATCH (s:Student {id: $studentId})-[:ATTEMPTED]->(q:Quiz)
         WHERE q.date > datetime() - duration('P7D')
         RETURN count(q) AS count, avg(toFloat(q.score)/q.total) AS avg`,
        { studentId }
      );

      const moods = recentMoods.map(r => ({
        stress_level: r.get('stress_level') || 0,
        date: r.get('date')?.toString() || '',
      }));

      const sessionCount = sessions[0]?.get('count') || 0;
      const quizCount = quizzes[0]?.get('count') || 0;
      const avgScore = quizzes[0]?.get('avg') || 0;

      const verdict = computeStressVerdict({
        recentMoods: moods,
        activeSessions7Days: sessionCount,
        quizzesAttempted7Days: quizCount,
        avgQuizScoreStable: true,
      });
      setIsCrisis(verdict === 'CRISIS_RISK');

      // Compute study time this week
      const studySessions = await readQuery(
        `MATCH (s:Student {id: $studentId})-[:STUDIED]->(ss:StudySession)
         WHERE ss.date > datetime() - duration('P7D')
         RETURN sum(ss.duration_mins) AS total`,
        { studentId }
      );

      setWeekStats({
        quizzes: quizCount,
        avgScore: Math.round(avgScore * 100),
        studyMins: studySessions[0]?.get('total') || 0,
      });
    } catch (err) {
      console.error('Home data fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  if (loading) return <ScreenSkeleton />;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
      }
    >
      {/* Hero header */}
      <View style={[styles.hero, { backgroundColor: colors.primaryContainer }]}>
        {/* Streak pill */}
        <View style={[styles.streakPill, { backgroundColor: colors.secondaryContainer }]}>
          <Ionicons name="flame" size={14} color={colors.onSecondaryContainer} />
          <Text style={[styles.streakText, { color: colors.onSecondaryContainer }]}>
            {profile?.streak || 0}-DAY STREAK
          </Text>
        </View>

        <Text style={[styles.greeting, { color: colors.onPrimaryContainer }]}>
          {getGreeting()}, {profile?.name?.split(' ')[0] || 'Student'}
        </Text>
        <Text style={[styles.greetingSub, { color: colors.onPrimaryContainer + 'BB' }]}>
          Your cognitive focus peak is estimated in 45 minutes. Perfect time for complex problem solving.
        </Text>
      </View>

      {/* Crisis card */}
      {isCrisis && <CrisisCard />}

      {/* Mood check-in */}
      {showMoodCheck && !isCrisis && (
        <MoodCheckIn onComplete={() => {
          setShowMoodCheck(false);
          fetchData();
        }} />
      )}

      {/* AI Nudge */}
      <AdaptiveNudgeCard />

      {/* Stats row */}
      <View style={styles.statsRow}>
        <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.statHeader}>
            <Ionicons name="time-outline" size={14} color={colors.textTertiary} />
            <Text style={[styles.statLabel, { color: colors.textTertiary }]}>Total Study Time</Text>
          </View>
          <Text style={[styles.statValue, { color: colors.text }]}>
            {Math.floor(weekStats.studyMins / 60)}h{' '}
            <Text style={styles.statUnit}>{weekStats.studyMins % 60}m</Text>
          </Text>
        </View>

        <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.statHeader}>
            <Ionicons name="trophy-outline" size={14} color={colors.textTertiary} />
            <Text style={[styles.statLabel, { color: colors.textTertiary }]}>Avg. Quiz Score</Text>
          </View>
          <Text style={[styles.statValue, { color: colors.text }]}>
            {weekStats.avgScore}<Text style={styles.statUnit}> %</Text>
          </Text>
        </View>

        <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.statHeader}>
            <Ionicons name="checkmark-done-outline" size={14} color={colors.textTertiary} />
            <Text style={[styles.statLabel, { color: colors.textTertiary }]}>Quizzes</Text>
          </View>
          <Text style={[styles.statValue, { color: colors.text }]}>
            {weekStats.quizzes}
          </Text>
        </View>
      </View>

      {/* Quick actions */}
      <Text style={[styles.sectionTitle, { color: colors.text }]}>Quick Actions</Text>
      <View style={styles.actionGrid}>
        {[
          { icon: 'chatbubble-ellipses-outline', label: 'Ask AI', route: '/screens/AskAIScreen' },
          { icon: 'help-circle-outline', label: 'Take Quiz', route: '/(tabs)/quiz' },
          { icon: 'document-text-outline', label: 'Grade Answer', route: '/screens/AnswerGraderScreen' },
          { icon: 'reader-outline', label: 'Study Notes', route: '/screens/StudyNotesScreen' },
          { icon: 'timer-outline', label: 'Focus Timer', route: '/screens/FocusTimerScreen' },
          { icon: 'calendar-outline', label: 'Calendar', route: '/screens/CalendarScreen' },
        ].map(action => (
          <TouchableOpacity
            key={action.label}
            style={[styles.actionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
            onPress={() => router.push(action.route as any)}
          >
            <Ionicons name={action.icon as any} size={24} color={colors.primary} />
            <Text style={[styles.actionLabel, { color: colors.text }]}>{action.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingBottom: 32 },
  hero: {
    padding: 24, paddingTop: Platform.OS === 'ios' ? 60 : 48,
    borderBottomLeftRadius: 24, borderBottomRightRadius: 24,
    marginBottom: 20,
  },
  streakPill: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: 20, marginBottom: 12,
  },
  streakText: { fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  greeting: { fontSize: 28, fontWeight: '700', marginBottom: 8 },
  greetingSub: { fontSize: 14, lineHeight: 22 },
  statsRow: { flexDirection: 'row', paddingHorizontal: 16, gap: 10, marginBottom: 20 },
  statCard: {
    flex: 1, padding: 16, borderRadius: 12, borderWidth: 1,
  },
  statHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
  statLabel: { fontSize: 11, fontWeight: '500' },
  statValue: { fontSize: 28, fontWeight: '700' },
  statUnit: { fontSize: 16, fontWeight: '400' },
  sectionTitle: { fontSize: 18, fontWeight: '600', paddingHorizontal: 20, marginBottom: 14 },
  actionGrid: {
    flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 16, gap: 10,
  },
  actionCard: {
    width: '31%', paddingVertical: 20, borderRadius: 12, borderWidth: 1,
    alignItems: 'center', gap: 8,
  },
  actionLabel: { fontSize: 12, fontWeight: '500' },
});
