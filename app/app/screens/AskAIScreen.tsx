// ASK AI SCREEN — Doubt solver with Type and Photograph tabs

import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, TextInput, StyleSheet,
  Platform, ActivityIndicator, Image, KeyboardAvoidingView,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useTheme, useAuth } from '../../lib/context';
import { buildStudentContext, getStudentProfile } from '../../lib/adaptiveEngine';
import { callGroq, callGroqVision } from '../../lib/groq';
import { writeQuery } from '../../lib/neo4j';
import { SUBJECTS } from '../../constants/subjects';
import { getChaptersForSubject } from '../../constants/chapters';
import { v4 as uuidv4 } from 'uuid';

type Tab = 'type' | 'photograph';

export default function AskAIScreen() {
  const { colors } = useTheme();
  const { studentId } = useAuth();
  const [tab, setTab] = useState<Tab>('type');
  const [subject, setSubject] = useState('');
  const [chapter, setChapter] = useState('');
  const [question, setQuestion] = useState('');
  const [response, setResponse] = useState('');
  const [loading, setLoading] = useState(false);
  const [image, setImage] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [board, setBoard] = useState('ICSE');
  const [classNum, setClassNum] = useState(10);
  const [chapters, setChapters] = useState<string[]>([]);
  const [followUp, setFollowUp] = useState('');

  useEffect(() => {
    (async () => {
      if (!studentId) return;
      const profile = await getStudentProfile(studentId);
      if (profile) {
        setBoard(profile.board);
        setClassNum(profile.class);
      }
    })();
  }, [studentId]);

  useEffect(() => {
    if (subject) {
      setChapters(getChaptersForSubject(subject, board, classNum));
    }
  }, [subject, board, classNum]);

  const handleSubmitText = async () => {
    if (!question.trim() || !studentId) return;
    setLoading(true);
    setResponse('');
    try {
      const context = await buildStudentContext(studentId);
      const result = await callGroq(
        [
          {
            role: 'system',
            content: `You are an expert ${board} tutor for Class ${classNum}. ${context}
Answer this doubt with:
WHAT IT MEANS: (simple explanation)
STEP BY STEP: (numbered if applicable)
KEY RULE / FORMULA: (highlighted)
COMMON MISTAKE: (one warning)
Never be generic. Reference the student's profile where relevant.`,
          },
          { role: 'user', content: `Subject: ${subject || 'General'}\n\n${question}` },
        ],
        'doubt_solver'
      );
      setResponse(result);

      // Log study session
      await writeQuery(
        `MATCH (s:Student {id: $studentId})
         CREATE (ss:StudySession {
           id: $sessionId, subject: $subject, chapter: $chapter,
           duration_mins: 5, session_type: 'doubt_solving', date: datetime()
         })
         CREATE (s)-[:STUDIED]->(ss)`,
        { studentId, sessionId: uuidv4(), subject: subject || 'General', chapter: chapter || '' }
      );
    } catch (err: any) {
      setResponse(err.message || 'AI is taking too long — tap to retry');
    } finally {
      setLoading(false);
    }
  };

  const handlePickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
      base64: true,
    });
    if (!result.canceled && result.assets[0]) {
      setImage(result.assets[0].uri);
      setImageBase64(result.assets[0].base64 || null);
    }
  };

  const handleSubmitPhoto = async () => {
    if (!imageBase64 || !studentId) return;
    setLoading(true);
    setResponse('');
    try {
      const context = await buildStudentContext(studentId);
      const result = await callGroqVision(
        `You are an expert ${board} tutor for Class ${classNum}. ${context}`,
        imageBase64,
        `This is a ${subject || 'general'} question for Class ${classNum} ${board}.
Provide:
1. Complete step-by-step solution
2. Key concept being tested
3. Common mistakes here
4. How this connects to their weak areas if relevant
Show all working clearly.`,
        'vision_question'
      );
      setResponse(result);

      await writeQuery(
        `MATCH (s:Student {id: $studentId})
         CREATE (ss:StudySession {
           id: $sessionId, subject: $subject, chapter: $chapter,
           duration_mins: 5, session_type: 'photo_doubt', date: datetime()
         })
         CREATE (s)-[:STUDIED]->(ss)`,
        { studentId, sessionId: uuidv4(), subject: subject || 'General', chapter: chapter || '' }
      );
    } catch (err: any) {
      setResponse(err.message || 'AI is taking too long — tap to retry');
    } finally {
      setLoading(false);
    }
  };

  const handleFollowUp = async () => {
    if (!followUp.trim() || !studentId) return;
    setLoading(true);
    try {
      const context = await buildStudentContext(studentId);
      const result = await callGroq(
        [
          { role: 'system', content: `You are an expert ${board} tutor. ${context}` },
          { role: 'assistant', content: response },
          { role: 'user', content: followUp },
        ],
        'doubt_solver'
      );
      setResponse(prev => prev + '\n\n---\n\n' + result);
      setFollowUp('');
    } catch (err: any) {
      setResponse(prev => prev + '\n\n' + (err.message || 'Failed to get response'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={[styles.container, { backgroundColor: colors.background }]}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[styles.title, { color: colors.text }]}>Ask AI</Text>
          <View style={{ width: 24 }} />
        </View>

        {/* Tab selector */}
        <View style={[styles.tabs, { backgroundColor: colors.surfaceContainer, borderColor: colors.border }]}>
          <TouchableOpacity
            style={[styles.tab, tab === 'type' && { backgroundColor: colors.surface }]}
            onPress={() => setTab('type')}
          >
            <Ionicons name="chatbubble-outline" size={16} color={tab === 'type' ? colors.primary : colors.textTertiary} />
            <Text style={[styles.tabText, { color: tab === 'type' ? colors.primary : colors.textTertiary }]}>Type</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, tab === 'photograph' && { backgroundColor: colors.surface }]}
            onPress={() => setTab('photograph')}
          >
            <Ionicons name="camera-outline" size={16} color={tab === 'photograph' ? colors.primary : colors.textTertiary} />
            <Text style={[styles.tabText, { color: tab === 'photograph' ? colors.primary : colors.textTertiary }]}>Photograph</Text>
          </TouchableOpacity>
        </View>

        {/* Subject selector */}
        <View style={[styles.subjectRow, { borderColor: colors.border }]}>
          <Ionicons name="school-outline" size={18} color={colors.textTertiary} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {SUBJECTS.map(s => (
                <TouchableOpacity
                  key={s.name}
                  onPress={() => setSubject(s.name)}
                  style={[styles.subjectPill, {
                    backgroundColor: subject === s.name ? colors.primary : 'transparent',
                    borderColor: subject === s.name ? colors.primary : colors.border,
                  }]}
                >
                  <Text style={{ color: subject === s.name ? colors.onPrimary : colors.text, fontSize: 12 }}>
                    {s.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        </View>

        {/* Type tab */}
        {tab === 'type' && (
          <View style={[styles.inputArea, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <TextInput
              style={[styles.questionInput, { color: colors.text }]}
              placeholder="Describe your doubt, paste a formula, or explain where you are stuck..."
              placeholderTextColor={colors.textTertiary}
              value={question}
              onChangeText={setQuestion}
              multiline
              textAlignVertical="top"
            />
            <View style={styles.inputActions}>
              <TouchableOpacity
                style={[styles.sendBtn, { backgroundColor: colors.primary }]}
                onPress={handleSubmitText}
                disabled={loading || !question.trim()}
              >
                {loading ? (
                  <ActivityIndicator color={colors.onPrimary} size="small" />
                ) : (
                  <>
                    <Text style={[styles.sendText, { color: colors.onPrimary }]}>Send to AI</Text>
                    <Ionicons name="send" size={16} color={colors.onPrimary} />
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Photograph tab */}
        {tab === 'photograph' && (
          <View>
            {image ? (
              <View style={styles.imagePreview}>
                <Image source={{ uri: image }} style={styles.previewImage} />
                <TouchableOpacity
                  style={[styles.removeImage, { backgroundColor: colors.error }]}
                  onPress={() => { setImage(null); setImageBase64(null); }}
                >
                  <Ionicons name="close" size={16} color="#FFF" />
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                style={[styles.pickBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
                onPress={handlePickImage}
              >
                <Ionicons name="image-outline" size={40} color={colors.textTertiary} />
                <Text style={[styles.pickText, { color: colors.textSecondary }]}>
                  Pick a photo of your question
                </Text>
              </TouchableOpacity>
            )}
            {image && (
              <TouchableOpacity
                style={[styles.sendBtn, { backgroundColor: colors.primary, marginTop: 12 }]}
                onPress={handleSubmitPhoto}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color={colors.onPrimary} size="small" />
                ) : (
                  <>
                    <Text style={[styles.sendText, { color: colors.onPrimary }]}>Send to AI</Text>
                    <Ionicons name="send" size={16} color={colors.onPrimary} />
                  </>
                )}
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Response */}
        {response ? (
          <View style={[styles.responseCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.responseHeader}>
              <Ionicons name="sparkles" size={18} color={colors.primary} />
              <Text style={[styles.responseTitle, { color: colors.primary }]}>AI Response</Text>
            </View>
            <Text style={[styles.responseText, { color: colors.text }]}>{response}</Text>

            {/* Follow up */}
            <View style={[styles.followUpRow, { borderTopColor: colors.border }]}>
              <TextInput
                style={[styles.followUpInput, { color: colors.text }]}
                placeholder="Ask a follow-up question..."
                placeholderTextColor={colors.textTertiary}
                value={followUp}
                onChangeText={setFollowUp}
              />
              <TouchableOpacity onPress={handleFollowUp} disabled={loading || !followUp.trim()}>
                <Ionicons name="arrow-up-circle" size={32} color={followUp.trim() ? colors.primary : colors.textTertiary} />
              </TouchableOpacity>
            </View>
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 20, paddingTop: Platform.OS === 'ios' ? 60 : 40, paddingBottom: 40 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 },
  title: { fontSize: 22, fontWeight: '700' },
  tabs: {
    flexDirection: 'row', borderRadius: 10, borderWidth: 1, padding: 3, marginBottom: 16,
  },
  tab: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, paddingVertical: 10, borderRadius: 8,
  },
  tabText: { fontSize: 14, fontWeight: '500' },
  subjectRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10,
    borderBottomWidth: 1, marginBottom: 16,
  },
  subjectPill: {
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6, borderWidth: 1,
  },
  inputArea: { borderRadius: 12, borderWidth: 1, padding: 16, marginBottom: 16 },
  questionInput: { minHeight: 120, fontSize: 15, lineHeight: 22 },
  inputActions: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 12 },
  sendBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 20, paddingVertical: 12, borderRadius: 8,
  },
  sendText: { fontSize: 14, fontWeight: '600' },
  pickBtn: {
    borderWidth: 1, borderStyle: 'dashed', borderRadius: 12,
    padding: 40, alignItems: 'center', gap: 12,
  },
  pickText: { fontSize: 14 },
  imagePreview: { borderRadius: 12, overflow: 'hidden', marginBottom: 8 },
  previewImage: { width: '100%', height: 200, borderRadius: 12 },
  removeImage: {
    position: 'absolute', top: 8, right: 8,
    width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
  },
  responseCard: { borderRadius: 12, borderWidth: 1, padding: 20 },
  responseHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 },
  responseTitle: { fontSize: 14, fontWeight: '600' },
  responseText: { fontSize: 15, lineHeight: 24 },
  followUpRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginTop: 16, paddingTop: 16, borderTopWidth: 1,
  },
  followUpInput: { flex: 1, fontSize: 14, paddingVertical: 8 },
});
