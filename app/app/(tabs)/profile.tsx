// PROFILE & SETTINGS — Screen 9

import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, TextInput, StyleSheet,
  Alert, Platform, Switch, ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, useAuth } from '../../lib/context';
import { getStudentProfile, StudentProfile } from '../../lib/adaptiveEngine';
import { setStoredValue, deleteStoredValue } from '../../lib/neo4j';
import { testConnection, writeQuery } from '../../lib/neo4j';

export default function ProfileScreen() {
  const { colors, mode, setMode, isDark } = useTheme();
  const { studentId, setStudentId } = useAuth();
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [neo4jConnected, setNeo4jConnected] = useState(false);

  // Settings fields
  const [groqKey, setGroqKey] = useState('');
  const [openRouterKey, setOpenRouterKey] = useState('');
  const [customModel, setCustomModel] = useState('');
  const [neo4jUri, setNeo4jUri] = useState('');
  const [neo4jUser, setNeo4jUser] = useState('');
  const [neo4jPass, setNeo4jPass] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      if (!studentId) return;
      try {
        const p = await getStudentProfile(studentId);
        setProfile(p);
        const connected = await testConnection();
        setNeo4jConnected(connected);

        // Load stored keys
        if (Platform.OS === 'web') {
          setGroqKey(localStorage.getItem('groq_api_key') || '');
          setOpenRouterKey(localStorage.getItem('openrouter_api_key') || '');
          setCustomModel(localStorage.getItem('custom_model') || '');
          setNeo4jUri(localStorage.getItem('neo4j_uri') || '');
          setNeo4jUser(localStorage.getItem('neo4j_username') || '');
          setNeo4jPass(localStorage.getItem('neo4j_password') || '');
        } else {
          const SecureStore = require('expo-secure-store');
          setGroqKey((await SecureStore.getItemAsync('groq_api_key')) || '');
          setOpenRouterKey((await SecureStore.getItemAsync('openrouter_api_key')) || '');
          setCustomModel((await SecureStore.getItemAsync('custom_model')) || '');
          setNeo4jUri((await SecureStore.getItemAsync('neo4j_uri')) || '');
          setNeo4jUser((await SecureStore.getItemAsync('neo4j_username')) || '');
          setNeo4jPass((await SecureStore.getItemAsync('neo4j_password')) || '');
        }
      } catch (err) {
        console.error('Profile load error:', err);
      } finally {
        setLoading(false);
      }
    })();
  }, [studentId]);

  const saveCredentials = async () => {
    setSaving(true);
    try {
      await setStoredValue('groq_api_key', groqKey);
      await setStoredValue('openrouter_api_key', openRouterKey);
      await setStoredValue('custom_model', customModel);
      await setStoredValue('neo4j_uri', neo4jUri);
      await setStoredValue('neo4j_username', neo4jUser);
      await setStoredValue('neo4j_password', neo4jPass);
      const connected = await testConnection();
      setNeo4jConnected(connected);
      Alert.alert('Saved', connected ? 'Credentials saved and connected!' : 'Saved, but Neo4j connection failed.');
    } catch (err) {
      Alert.alert('Error', 'Failed to save credentials.');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    Alert.alert(
      'Reset All Progress',
      'This will delete all your data. This cannot be undone. Are you sure?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Yes, Reset Everything',
          style: 'destructive',
          onPress: () => {
            Alert.alert(
              'Final Confirmation',
              'Absolutely sure? All quiz scores, study sessions, and mood data will be permanently deleted.',
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'DELETE EVERYTHING',
                  style: 'destructive',
                  onPress: async () => {
                    try {
                      await writeQuery(
                        `MATCH (s:Student {id: $studentId})
                         OPTIONAL MATCH (s)-[r]->(n)
                         DETACH DELETE s, n`,
                        { studentId }
                      );
                      await setStudentId(null);
                      router.replace('/(onboarding)/step1-identity');
                    } catch {
                      Alert.alert('Error', 'Failed to reset.');
                    }
                  },
                },
              ]
            );
          },
        },
      ]
    );
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Text style={[styles.title, { color: colors.text }]}>Profile & Settings</Text>

      {/* Profile info */}
      {profile && (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.profileHeader}>
            <View style={[styles.avatar, { backgroundColor: colors.primaryContainer }]}>
              <Text style={[styles.avatarText, { color: colors.onPrimaryContainer }]}>
                {profile.name?.[0]?.toUpperCase() || '?'}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.profileName, { color: colors.text }]}>{profile.name}</Text>
              <Text style={[styles.profileSub, { color: colors.textSecondary }]}>
                Class {profile.class} • {profile.board} • {profile.school}
              </Text>
            </View>
          </View>

          <View style={styles.profileField}>
            <Text style={[styles.fieldLabel, { color: colors.textTertiary }]}>Ambitions</Text>
            <Text style={[styles.fieldValue, { color: colors.text }]}>
              {profile.ambitions.join(', ') || 'Not set'}
            </Text>
          </View>
          <View style={styles.profileField}>
            <Text style={[styles.fieldLabel, { color: colors.textTertiary }]}>Motives</Text>
            <Text style={[styles.fieldValue, { color: colors.text }]}>
              {profile.motives.join(', ') || 'Not set'}
            </Text>
          </View>
          <View style={styles.profileField}>
            <Text style={[styles.fieldLabel, { color: colors.textTertiary }]}>Commitment</Text>
            <Text style={[styles.fieldValue, { color: colors.text }]}>
              {profile.commitment_level}
            </Text>
          </View>
        </View>
      )}

      {/* Theme toggle */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Appearance</Text>
        <View style={styles.themeRow}>
          {(['light', 'dark', 'system'] as const).map(m => (
            <TouchableOpacity
              key={m}
              style={[styles.themePill, {
                backgroundColor: mode === m ? colors.primary : colors.surfaceContainer,
              }]}
              onPress={() => setMode(m)}
            >
              <Ionicons
                name={m === 'light' ? 'sunny' : m === 'dark' ? 'moon' : 'phone-portrait-outline'}
                size={16}
                color={mode === m ? colors.onPrimary : colors.textSecondary}
              />
              <Text style={[styles.themeText, { color: mode === m ? colors.onPrimary : colors.text }]}>
                {m.charAt(0).toUpperCase() + m.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* API Keys */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>API Configuration</Text>

        <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Groq API Key</Text>
        <TextInput
          style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceContainerLow }]}
          value={groqKey}
          onChangeText={setGroqKey}
          placeholder="gsk_..."
          placeholderTextColor={colors.textTertiary}
          secureTextEntry
        />

        <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>OpenRouter API Key (Optional)</Text>
        <TextInput
          style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceContainerLow }]}
          value={openRouterKey}
          onChangeText={setOpenRouterKey}
          placeholder="sk-or-v1-..."
          placeholderTextColor={colors.textTertiary}
          secureTextEntry
        />

        <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Custom Model (Optional)</Text>
        <TextInput
          style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceContainerLow }]}
          value={customModel}
          onChangeText={setCustomModel}
          placeholder="e.g. meta-llama/llama-3.1-8b-instruct:free"
          placeholderTextColor={colors.textTertiary}
        />

        <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Neo4j URI</Text>
        <TextInput
          style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceContainerLow }]}
          value={neo4jUri}
          onChangeText={setNeo4jUri}
          placeholder="neo4j+s://xxxxx.databases.neo4j.io"
          placeholderTextColor={colors.textTertiary}
        />

        <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Neo4j Username</Text>
        <TextInput
          style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceContainerLow }]}
          value={neo4jUser}
          onChangeText={setNeo4jUser}
          placeholder="neo4j"
          placeholderTextColor={colors.textTertiary}
        />

        <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Neo4j Password</Text>
        <TextInput
          style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceContainerLow }]}
          value={neo4jPass}
          onChangeText={setNeo4jPass}
          placeholder="Password"
          placeholderTextColor={colors.textTertiary}
          secureTextEntry
        />

        {/* Connection status */}
        <View style={styles.connectionRow}>
          <View style={[styles.statusDot, { backgroundColor: neo4jConnected ? '#179C6E' : '#EF4444' }]} />
          <Text style={[styles.connectionText, { color: colors.textSecondary }]}>
            Neo4j: {neo4jConnected ? 'Connected' : 'Not Connected'}
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.saveBtn, { backgroundColor: colors.primary }]}
          onPress={saveCredentials}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color={colors.onPrimary} size="small" />
          ) : (
            <Text style={[styles.saveBtnText, { color: colors.onPrimary }]}>Save Credentials</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Danger zone */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.error + '30' }]}>
        <Text style={[styles.cardTitle, { color: colors.error }]}>Danger Zone</Text>
        <TouchableOpacity
          style={[styles.resetBtn, { borderColor: colors.error }]}
          onPress={handleReset}
        >
          <Ionicons name="trash-outline" size={18} color={colors.error} />
          <Text style={[styles.resetText, { color: colors.error }]}>Reset All Progress</Text>
        </TouchableOpacity>
      </View>

      <Text style={[styles.version, { color: colors.textTertiary }]}>
        StudyMate AI v1.0.0
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 20, paddingTop: Platform.OS === 'ios' ? 60 : 48, paddingBottom: 40 },
  title: { fontSize: 28, fontWeight: '700', marginBottom: 20, letterSpacing: -0.5 },
  card: { borderRadius: 12, borderWidth: 1, padding: 20, marginBottom: 16 },
  cardTitle: { fontSize: 16, fontWeight: '600', marginBottom: 16 },
  profileHeader: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 20 },
  avatar: {
    width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { fontSize: 22, fontWeight: '700' },
  profileName: { fontSize: 20, fontWeight: '700' },
  profileSub: { fontSize: 13, marginTop: 2 },
  profileField: { marginBottom: 12 },
  fieldLabel: { fontSize: 11, fontWeight: '600', letterSpacing: 0.5, marginBottom: 4 },
  fieldValue: { fontSize: 14 },
  themeRow: { flexDirection: 'row', gap: 8 },
  themePill: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, paddingVertical: 10, borderRadius: 8,
  },
  themeText: { fontSize: 13, fontWeight: '500' },
  inputLabel: { fontSize: 12, fontWeight: '500', marginBottom: 6, marginTop: 12, letterSpacing: 0.5 },
  input: { borderWidth: 1, borderRadius: 8, padding: 12, fontSize: 14 },
  connectionRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16, marginBottom: 16 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  connectionText: { fontSize: 13 },
  saveBtn: { paddingVertical: 14, borderRadius: 8, alignItems: 'center' },
  saveBtnText: { fontSize: 15, fontWeight: '600' },
  resetBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, paddingVertical: 14, borderRadius: 8, borderWidth: 1,
  },
  resetText: { fontSize: 15, fontWeight: '600' },
  version: { textAlign: 'center', fontSize: 12, marginTop: 16 },
});
