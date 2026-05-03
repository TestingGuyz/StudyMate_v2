// QUIZ PLAY SCREEN — MCQ quiz with timer, explanations, and results

import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, Platform,
  ScrollView,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, useAuth } from '../../lib/context';
import { buildStudentContext } from '../../lib/adaptiveEngine';
import { callGroq, parseGroqJSON } from '../../lib/groq';
import { writeQuery } from '../../lib/neo4j';
import { ScoreCircle } from '../../components/ScoreCircle';
import { v4 as uuidv4 } from 'uuid';

interface QuizQuestion {
  question: string;
  options: string[];
  correct: string;
  explanation: string;
}

export default function QuizPlayScreen() {
  const { colors } = useTheme();
  const { studentId } = useAuth();
  const params = useLocalSearchParams<{
    subject: string; chapter: string; difficulty: string;
    count: string; board: string; classNum: string;
  }>();

  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [current, setCurrent] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [answered, setAnswered] = useState(false);
  const [score, setScore] = useState(0);
  const [timer, setTimer] = useState(30);
  const [totalTime, setTotalTime] = useState(0);
  const [finished, setFinished] = useState(false);
  const [wrongAnswers, setWrongAnswers] = useState<Array<{ q: QuizQuestion; selected: string }>>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Generate quiz
  useEffect(() => {
    generateQuiz();
  }, []);

  // Timer
  useEffect(() => {
    if (!loading && !finished && !answered) {
      timerRef.current = setInterval(() => {
        setTimer(prev => {
          if (prev <= 1) {
            handleSelect(''); // Time's up
            return 30;
          }
          return prev - 1;
        });
        setTotalTime(prev => prev + 1);
      }, 1000);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [loading, finished, answered, current]);

  const generateQuiz = async () => {
    setLoading(true);
    setError('');
    try {
      const context = studentId ? await buildStudentContext(studentId) : '';
      const prompt = `${context}
Generate ${params.count || 5} MCQ questions for ${params.board} Class ${params.classNum} on ${params.chapter} in ${params.subject}.
Difficulty: ${params.difficulty || 'Medium'}.

Return ONLY a valid JSON array. No markdown. No extra text. Just the array:
[{"question":"string","options":["a","b","c","d"],"correct":"string","explanation":"string"}]`;

      const response = await callGroq(
        [{ role: 'system', content: 'You are a quiz generator. Return only valid JSON.' }, { role: 'user', content: prompt }],
        'quiz_generator'
      );

      let parsed: QuizQuestion[];
      try {
        parsed = parseGroqJSON<QuizQuestion[]>(response);
      } catch {
        // Retry with cleaner prompt
        const retry = await callGroq(
          [{ role: 'system', content: 'Return ONLY a JSON array of quiz questions. No other text.' }, { role: 'user', content: prompt }],
          'quiz_generator'
        );
        parsed = parseGroqJSON<QuizQuestion[]>(retry);
      }

      if (!Array.isArray(parsed) || parsed.length === 0) throw new Error('Invalid quiz data');
      setQuestions(parsed);
    } catch (err: any) {
      setError(err.message || 'Failed to generate quiz');
    } finally {
      setLoading(false);
    }
  };

  const handleSelect = (option: string) => {
    if (answered) return;
    setSelected(option);
    setAnswered(true);
    if (timerRef.current) clearInterval(timerRef.current);

    const isCorrect = option === questions[current]?.correct;
    if (isCorrect) setScore(prev => prev + 1);
    else if (option) {
      setWrongAnswers(prev => [...prev, { q: questions[current], selected: option }]);
    }
  };

  const handleNext = () => {
    if (current >= questions.length - 1) {
      finishQuiz();
      return;
    }
    setCurrent(prev => prev + 1);
    setSelected(null);
    setAnswered(false);
    setTimer(30);
  };

  const finishQuiz = async () => {
    setFinished(true);
    if (!studentId) return;
    try {
      await writeQuery(
        `MATCH (s:Student {id: $studentId})
         CREATE (q:Quiz {
           id: $quizId, subject: $subject, chapter: $chapter,
           score: $score, total: $total, difficulty: $difficulty,
           time_taken: $timeTaken, date: datetime()
         })
         CREATE (s)-[:ATTEMPTED]->(q)`,
        {
          studentId,
          quizId: uuidv4(),
          subject: params.subject,
          chapter: params.chapter,
          score,
          total: questions.length,
          difficulty: params.difficulty,
          timeTaken: totalTime,
        }
      );
    } catch (err) {
      console.error('Failed to save quiz:', err);
    }
  };

  const getGrade = () => {
    const pct = (score / questions.length) * 100;
    if (pct >= 90) return 'A+';
    if (pct >= 75) return 'A';
    if (pct >= 60) return 'B';
    if (pct >= 40) return 'C';
    return 'F';
  };

  // Loading state
  if (loading) {
    return (
      <View style={[styles.centered, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Generating quiz...</Text>
      </View>
    );
  }

  // Error state
  if (error) {
    return (
      <View style={[styles.centered, { backgroundColor: colors.background }]}>
        <Ionicons name="alert-circle-outline" size={48} color={colors.error} />
        <Text style={[styles.errorText, { color: colors.text }]}>Failed to generate quiz</Text>
        <TouchableOpacity style={[styles.retryBtn, { backgroundColor: colors.primary }]} onPress={generateQuiz}>
          <Text style={[{ color: colors.onPrimary, fontWeight: '600' }]}>Retry</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => router.back()} style={{ marginTop: 16 }}>
          <Text style={[{ color: colors.textSecondary }]}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Results
  if (finished) {
    return (
      <ScrollView style={[styles.container, { backgroundColor: colors.background }]} contentContainerStyle={styles.resultContent}>
        <Text style={[styles.resultTitle, { color: colors.text }]}>Quiz Complete!</Text>
        <ScoreCircle obtained={score} total={questions.length} label={getGrade()} />
        <View style={styles.resultStats}>
          <View style={[styles.resultStat, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.resultStatValue, { color: colors.text }]}>{getGrade()}</Text>
            <Text style={[styles.resultStatLabel, { color: colors.textTertiary }]}>Grade</Text>
          </View>
          <View style={[styles.resultStat, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.resultStatValue, { color: colors.text }]}>
              {Math.floor(totalTime / 60)}:{String(totalTime % 60).padStart(2, '0')}
            </Text>
            <Text style={[styles.resultStatLabel, { color: colors.textTertiary }]}>Time</Text>
          </View>
        </View>

        {wrongAnswers.length > 0 && (
          <View style={[styles.wrongSection, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.wrongTitle, { color: colors.text }]}>Questions You Got Wrong</Text>
            {wrongAnswers.map((w, i) => (
              <View key={i} style={[styles.wrongItem, { borderBottomColor: colors.border }]}>
                <Text style={[styles.wrongQ, { color: colors.text }]}>{w.q.question}</Text>
                <Text style={[styles.wrongYour, { color: colors.error }]}>Your answer: {w.selected}</Text>
                <Text style={[styles.wrongCorrect, { color: colors.success }]}>Correct: {w.q.correct}</Text>
              </View>
            ))}
          </View>
        )}

        <TouchableOpacity style={[styles.doneBtn, { backgroundColor: colors.primary }]} onPress={() => router.back()}>
          <Text style={[{ color: colors.onPrimary, fontSize: 16, fontWeight: '600' }]}>Done</Text>
        </TouchableOpacity>
      </ScrollView>
    );
  }

  // Quiz play
  const q = questions[current];
  const timerColor = timer <= 5 ? '#EF4444' : timer <= 10 ? '#F59E0B' : colors.text;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Progress bar */}
      <View style={[styles.progressBarBg, { backgroundColor: colors.border }]}>
        <View style={[styles.progressBarFill, {
          backgroundColor: colors.primary,
          width: `${((current + 1) / questions.length) * 100}%`,
        }]} />
      </View>

      {/* Header */}
      <View style={styles.quizHeader}>
        <Text style={[styles.questionNum, { color: colors.text }]}>Q{current + 1} of {questions.length}</Text>
        <Text style={[styles.timerText, { color: timerColor }]}>
          {timer}s
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.quizContent} showsVerticalScrollIndicator={false}>
        <Text style={[styles.questionText, { color: colors.text }]}>{q.question}</Text>

        {q.options.map((opt, i) => {
          const isCorrect = opt === q.correct;
          const isSelected = opt === selected;
          let optBg = colors.surface;
          let optBorder = colors.border;
          let optTextColor = colors.text;

          if (answered) {
            if (isCorrect) { optBg = '#179C6E18'; optBorder = '#179C6E'; optTextColor = '#179C6E'; }
            else if (isSelected) { optBg = '#EF444418'; optBorder = '#EF4444'; optTextColor = '#EF4444'; }
          } else if (isSelected) {
            optBg = colors.primaryContainer; optBorder = colors.primary;
          }

          return (
            <TouchableOpacity
              key={i}
              style={[styles.optionBtn, { backgroundColor: optBg, borderColor: optBorder }]}
              onPress={() => handleSelect(opt)}
              disabled={answered}
            >
              <Text style={[styles.optionText, { color: optTextColor }]}>{opt}</Text>
              {answered && isCorrect && <Ionicons name="checkmark-circle" size={20} color="#179C6E" />}
              {answered && isSelected && !isCorrect && <Ionicons name="close-circle" size={20} color="#EF4444" />}
            </TouchableOpacity>
          );
        })}

        {/* Explanation */}
        {answered && (
          <View style={[styles.explanation, { backgroundColor: colors.surfaceContainer }]}>
            <Text style={[styles.expLabel, { color: colors.primary }]}>Explanation</Text>
            <Text style={[styles.expText, { color: colors.text }]}>{q.explanation}</Text>
          </View>
        )}
      </ScrollView>

      {/* Next button */}
      {answered && (
        <TouchableOpacity style={[styles.nextQuizBtn, { backgroundColor: colors.primary }]} onPress={handleNext}>
          <Text style={[{ color: colors.onPrimary, fontSize: 16, fontWeight: '600' }]}>
            {current >= questions.length - 1 ? 'See Results' : 'Next Question'}
          </Text>
          <Ionicons name="arrow-forward" size={18} color={colors.onPrimary} />
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: Platform.OS === 'ios' ? 50 : 30 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  loadingText: { marginTop: 16, fontSize: 15 },
  errorText: { marginTop: 12, fontSize: 16, fontWeight: '600' },
  retryBtn: { marginTop: 20, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 8 },
  progressBarBg: { height: 4, width: '100%' },
  progressBarFill: { height: 4, borderRadius: 2 },
  quizHeader: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 16 },
  questionNum: { fontSize: 14, fontWeight: '600' },
  timerText: { fontSize: 16, fontWeight: '700' },
  quizContent: { padding: 20, paddingBottom: 100 },
  questionText: { fontSize: 18, fontWeight: '500', lineHeight: 28, marginBottom: 24 },
  optionBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    padding: 16, borderRadius: 12, borderWidth: 1, marginBottom: 10,
  },
  optionText: { fontSize: 15, flex: 1 },
  explanation: { borderRadius: 12, padding: 18, marginTop: 12 },
  expLabel: { fontSize: 12, fontWeight: '600', marginBottom: 8, letterSpacing: 0.5 },
  expText: { fontSize: 14, lineHeight: 22 },
  nextQuizBtn: {
    position: 'absolute', bottom: 24, left: 20, right: 20,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, paddingVertical: 16, borderRadius: 12,
  },
  resultContent: { padding: 24, alignItems: 'center', paddingBottom: 40 },
  resultTitle: { fontSize: 28, fontWeight: '700', marginBottom: 24 },
  resultStats: { flexDirection: 'row', gap: 12, marginTop: 24, marginBottom: 24 },
  resultStat: { flex: 1, padding: 16, borderRadius: 12, borderWidth: 1, alignItems: 'center' },
  resultStatValue: { fontSize: 22, fontWeight: '700' },
  resultStatLabel: { fontSize: 12, marginTop: 4 },
  wrongSection: { width: '100%', borderRadius: 12, borderWidth: 1, padding: 16, marginBottom: 20 },
  wrongTitle: { fontSize: 16, fontWeight: '600', marginBottom: 12 },
  wrongItem: { paddingVertical: 12, borderBottomWidth: 1 },
  wrongQ: { fontSize: 14, fontWeight: '500', marginBottom: 4 },
  wrongYour: { fontSize: 13, marginBottom: 2 },
  wrongCorrect: { fontSize: 13, fontWeight: '600' },
  doneBtn: { width: '100%', paddingVertical: 16, borderRadius: 12, alignItems: 'center', marginTop: 8 },
});
