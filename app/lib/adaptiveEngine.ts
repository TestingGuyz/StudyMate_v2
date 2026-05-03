// ═══════════════════════════════════════════════════════
// ADAPTIVE ENGINE — THE CORE OF STUDYMATE AI
// ═══════════════════════════════════════════════════════
//
// RULE 1: Weakness is ALWAYS live-computed from Neo4j.
//         NEVER stored as a static label. NEVER cached.
//
// RULE 2: Recency weighting on all quiz scores.
//         Last 7 days = 3.0, 8-30 days = 1.5, older = 0.5
//
// RULE 3: Four behavioral states per subject.
// RULE 4: Boring vs Weak detection.
// RULE 5: Ambition-weighted priority.
// RULE 6: Motive-based AI tone.
// RULE 7: Anti-fake-stress detection (in stressDetection.ts)
//
// buildStudentContext() is called BEFORE every Groq call.
// No exceptions.
// ═══════════════════════════════════════════════════════

import { readQuery } from './neo4j';
import { getPrioritySubjects, getMotiveTone } from './ambitionMapping';
import { computeStressVerdict, getStressInstruction, StressVerdict } from './stressDetection';

// ── Types ──────────────────────────────────────────────

export type BehavioralState =
  | 'EMPIRICALLY_WEAK'
  | 'AVOIDED_AND_WEAK'
  | 'AVOIDED_BUT_STRONG'
  | 'ACTIVE_AND_STRONG'
  | 'INSUFFICIENT_DATA';

export type StudentSignal =
  | 'BORING_AND_WEAK'
  | 'BORING_BUT_FINE'
  | 'LOVES_BUT_STRUGGLES'
  | 'NORMAL'
  | 'UNKNOWN';

export interface SubjectState {
  subject: string;
  state: BehavioralState;
  weighted_avg: number;
  attempts: number;
  interest_level: number;
  confidence_level: number;
  student_signal: StudentSignal;
}

export interface StudentProfile {
  id: string;
  name: string;
  school: string;
  class: number;
  board: string;
  ambitions: string[];
  motives: string[];
  daily_study_mins: number;
  peak_study_time: string;
  has_textbooks: boolean;
  commitment_level: string;
  streak: number;
}

// ── Behavioral State Classification ────────────────────

function classifyBehavioralState(
  attempts: number,
  weighted_avg: number
): BehavioralState {
  // RULE 3: Four behavioral states

  if (attempts >= 2 && weighted_avg < 0.60) {
    // Student tries but genuinely struggles
    return 'EMPIRICALLY_WEAK';
  }

  if (attempts < 2 && weighted_avg < 0.60) {
    // Avoids it AND weak when attempted — MOST DANGEROUS
    return 'AVOIDED_AND_WEAK';
  }

  if (attempts < 2 && weighted_avg >= 0.75) {
    // Avoids it but actually fine — just boring
    return 'AVOIDED_BUT_STRONG';
  }

  if (attempts >= 2 && weighted_avg >= 0.75) {
    // Engaging and performing well
    return 'ACTIVE_AND_STRONG';
  }

  // Middle ground (0.60 - 0.75)
  if (attempts >= 2) {
    return 'EMPIRICALLY_WEAK'; // Lean toward weak for safety
  }
  return 'AVOIDED_AND_WEAK';
}

// ── Student Signal (Boring vs Weak) ────────────────────

function classifyStudentSignal(
  interest_level: number,
  state: BehavioralState
): StudentSignal {
  // RULE 4: Cross-reference interest with behavioral state

  if (interest_level <= 2 && state === 'AVOIDED_AND_WEAK') {
    // Student dislikes it AND is actually weak
    return 'BORING_AND_WEAK';
  }

  if (interest_level <= 2 && state === 'AVOIDED_BUT_STRONG') {
    // Just dislikes it, performing okay
    return 'BORING_BUT_FINE';
  }

  if (interest_level >= 4 && state === 'EMPIRICALLY_WEAK') {
    // Likes it but still weak — needs technique help
    return 'LOVES_BUT_STRUGGLES';
  }

  return 'NORMAL';
}

// ── Build Student Context ──────────────────────────────

export async function buildStudentContext(studentId: string): Promise<string> {
  // Run all Neo4j queries in parallel for performance

  const [
    studentRecords,
    quizRecords,
    activityRecords,
    moodRecords,
    sessionRecords,
    answerRecords,
    subjectRelRecords,
  ] = await Promise.all([
    // Query 1: Student base profile
    readQuery(
      `MATCH (s:Student {id: $studentId}) RETURN s`,
      { studentId }
    ),

    // Query 2: Live weakness computation (recency weighted, last 60 days)
    readQuery(
      `MATCH (s:Student {id: $studentId})-[:ATTEMPTED]->(q:Quiz)
       WHERE q.date > datetime() - duration('P60D')
       WITH q.subject AS subject,
            q.chapter AS chapter,
            q.date AS date,
            q.score AS score,
            q.total AS total,
            CASE
              WHEN q.date > datetime() - duration('P7D') THEN 3.0
              WHEN q.date > datetime() - duration('P30D') THEN 1.5
              ELSE 0.5
            END AS weight
       WITH subject,
            sum((toFloat(score)/total) * weight) / sum(weight) AS weighted_avg,
            count(*) AS attempts
       RETURN subject, weighted_avg, attempts
       ORDER BY weighted_avg ASC`,
      { studentId }
    ),

    // Query 3: Subject activity last 14 days
    readQuery(
      `MATCH (s:Student {id: $studentId})-[:ATTEMPTED]->(q:Quiz)
       WHERE q.date > datetime() - duration('P14D')
       RETURN q.subject AS subject, count(q) AS recent_attempts`,
      { studentId }
    ),

    // Query 4: Mood last 7 days
    readQuery(
      `MATCH (s:Student {id: $studentId})-[:LOGGED_MOOD]->(m:MoodLog)
       WHERE m.date > datetime() - duration('P7D')
       RETURN m.stress_level AS stress_level, m.source AS source, m.date AS date
       ORDER BY m.date DESC`,
      { studentId }
    ),

    // Query 5: Study sessions last 7 days
    readQuery(
      `MATCH (s:Student {id: $studentId})-[:STUDIED]->(ss:StudySession)
       WHERE ss.date > datetime() - duration('P7D')
       RETURN ss.subject AS subject, ss.date AS date, ss.duration_mins AS duration_mins`,
      { studentId }
    ),

    // Query 6: Answer submission performance last 30 days
    readQuery(
      `MATCH (s:Student {id: $studentId})-[:SUBMITTED]->(a:AnswerSubmission)
       WHERE a.date > datetime() - duration('P30D')
       RETURN a.subject AS subject, 
              avg(toFloat(a.marks_obtained)/a.marks_max) AS avg_marks`,
      { studentId }
    ),

    // Query 7: Subject relationship (interest baseline)
    readQuery(
      `MATCH (s:Student {id: $studentId})-[:HAS_RELATIONSHIP]->(sr:SubjectRelationship)
       RETURN sr.subject AS subject, sr.interest_level AS interest_level, 
              sr.confidence_level AS confidence_level`,
      { studentId }
    ),
  ]);

  // ── Parse Student Profile ──────────────────────────
  if (studentRecords.length === 0) {
    return 'ERROR: Student not found in database.';
  }

  const sNode = studentRecords[0].get('s').properties;
  const student: StudentProfile = {
    id: sNode.id,
    name: sNode.name || 'Student',
    school: sNode.school || 'Unknown',
    class: typeof sNode.class === 'number' ? sNode.class : parseInt(sNode.class) || 10,
    board: sNode.board || 'ICSE',
    ambitions: Array.isArray(sNode.ambitions) ? sNode.ambitions : [],
    motives: Array.isArray(sNode.motives) ? sNode.motives : [],
    daily_study_mins: sNode.daily_study_mins || 60,
    peak_study_time: sNode.peak_study_time || 'Evening',
    has_textbooks: sNode.has_textbooks ?? true,
    commitment_level: sNode.commitment_level || 'committed',
    streak: sNode.streak || 0,
  };

  // ── Build Subject Interest Map ─────────────────────
  const interestMap: Record<string, { interest: number; confidence: number }> = {};
  for (const rec of subjectRelRecords) {
    interestMap[rec.get('subject')] = {
      interest: rec.get('interest_level') || 3,
      confidence: rec.get('confidence_level') || 3,
    };
  }

  // ── Build Recent Activity Map ──────────────────────
  const recentActivityMap: Record<string, number> = {};
  for (const rec of activityRecords) {
    recentActivityMap[rec.get('subject')] = rec.get('recent_attempts') || 0;
  }

  // ── Build Subject States (RULES 3 + 4) ────────────
  const subject_states: SubjectState[] = [];
  const processedSubjects = new Set<string>();

  // Process subjects with quiz data
  for (const rec of quizRecords) {
    const subject = rec.get('subject');
    const weighted_avg = rec.get('weighted_avg') || 0;
    const attempts14d = recentActivityMap[subject] || 0;

    const interest = interestMap[subject]?.interest ?? 3;
    const confidence = interestMap[subject]?.confidence ?? 3;

    const state = classifyBehavioralState(attempts14d, weighted_avg);
    const signal = classifyStudentSignal(interest, state);

    subject_states.push({
      subject,
      state,
      weighted_avg: Math.round(weighted_avg * 100),
      attempts: attempts14d,
      interest_level: interest,
      confidence_level: confidence,
      student_signal: signal,
    });

    processedSubjects.add(subject);
  }

  // Add subjects with relationship data but no quizzes
  for (const rec of subjectRelRecords) {
    const subject = rec.get('subject');
    if (!processedSubjects.has(subject)) {
      const interest = rec.get('interest_level') || 3;
      const confidence = rec.get('confidence_level') || 3;

      // No quiz data = treated as avoided
      const state: BehavioralState = confidence <= 2 ? 'AVOIDED_AND_WEAK' : 'INSUFFICIENT_DATA';
      const signal = classifyStudentSignal(interest, state);

      subject_states.push({
        subject,
        state,
        weighted_avg: 0,
        attempts: 0,
        interest_level: interest,
        confidence_level: confidence,
        student_signal: signal,
      });
    }
  }

  // Sort by weighted_avg ascending (worst first)
  subject_states.sort((a, b) => a.weighted_avg - b.weighted_avg);

  // ── Compute Priority Subjects (RULE 5) ─────────────
  const priority_subjects = getPrioritySubjects(student.ambitions);

  // ── Critical Subjects ──────────────────────────────
  const critical_subjects = subject_states
    .filter(
      s =>
        (s.state === 'AVOIDED_AND_WEAK' || s.state === 'EMPIRICALLY_WEAK') &&
        priority_subjects.includes(s.subject)
    )
    .map(s => s.subject);

  // ── Mood & Stress Analysis (RULE 7) ────────────────
  const recentMoods = moodRecords.map(r => ({
    stress_level: r.get('stress_level') || 0,
    date: r.get('date')?.toString() || new Date().toISOString(),
    source: r.get('source') || '',
  }));

  const sessionCount = sessionRecords.length;
  const totalStudyMins = sessionRecords.reduce(
    (sum, r) => sum + (r.get('duration_mins') || 0),
    0
  );
  const quizzesThisWeek = activityRecords.reduce(
    (sum, r) => sum + (r.get('recent_attempts') || 0),
    0
  );

  const stress_verdict: StressVerdict = computeStressVerdict({
    recentMoods,
    activeSessions7Days: sessionCount,
    quizzesAttempted7Days: quizzesThisWeek,
    avgQuizScoreStable: true, // Simplified — would need historical comparison
  });

  const moodSummary = recentMoods.length > 0
    ? `${recentMoods.length} entries, avg stress: ${(
        recentMoods.reduce((s, m) => s + m.stress_level, 0) / recentMoods.length
      ).toFixed(1)}/5`
    : 'No mood data this week';

  // ── Answer Grading Performance ─────────────────────
  const answerPerfLines: string[] = [];
  for (const rec of answerRecords) {
    const subject = rec.get('subject');
    const avg = rec.get('avg_marks');
    if (subject && avg !== null) {
      answerPerfLines.push(`${subject}: ${(avg * 100).toFixed(0)}% avg marks`);
    }
  }
  const answerPerfSummary =
    answerPerfLines.length > 0 ? answerPerfLines.join('\n  ') : 'No graded answers yet';

  // ── Motive Tone (RULE 6) ───────────────────────────
  const motiveTone = getMotiveTone(student.motives);

  // ── Build the Context String ───────────────────────

  return `
═══════════════════════════════════════
STUDENT BEHAVIORAL PROFILE — LIVE DATA
Computed at: ${new Date().toISOString()}
═══════════════════════════════════════

IDENTITY:
Name: ${student.name}
Class: ${student.class} ${student.board}
School: ${student.school}
Ambitions: ${student.ambitions.join(', ') || 'Not set'}
Motives: ${student.motives.join(', ') || 'Not set'}
Study availability: ${student.daily_study_mins} mins/day, prefers ${student.peak_study_time}
Commitment level: ${student.commitment_level}
Current streak: ${student.streak} days

SUBJECT STATES (live computed, recency weighted):
${subject_states.map(s => `
  ${s.subject}:
    State: ${s.state}
    Weighted avg score: ${s.weighted_avg}%
    Attempts last 14 days: ${s.attempts}
    Interest level: ${s.interest_level}/5
    Student signal: ${s.student_signal}
`).join('')}

PRIORITY SUBJECTS (from ambition mapping):
${priority_subjects.length > 0 ? priority_subjects.join(', ') : 'No specific priorities mapped'}

SUBJECTS NEEDING IMMEDIATE ATTENTION:
${critical_subjects.length > 0 ? critical_subjects.join(', ') : 'None critical right now'}

MOOD & STRESS:
Last 7 days stress: ${moodSummary}
Stress verdict: ${stress_verdict}
Study sessions this week: ${sessionCount}
Total study time this week: ${totalStudyMins} mins

ANSWER GRADING PERFORMANCE:
  ${answerPerfSummary}

═══════════════════════════════════════
BEHAVIORAL INSTRUCTIONS FOR THIS RESPONSE:
═══════════════════════════════════════

WEAKNESS HANDLING:
${subject_states
  .filter(s => s.state === 'EMPIRICALLY_WEAK')
  .map(s => `- ${s.subject}: Student tries but struggles (${s.weighted_avg}%). Be patient and thorough. Step-by-step help.`)
  .join('\n')}
${subject_states
  .filter(s => s.state === 'AVOIDED_AND_WEAK')
  .map(s => `- ${s.subject}: CRITICAL. Student avoids this AND is weak. Surface it. Be direct. Connect to their ambition: ${priority_subjects.join(', ')}`)
  .join('\n')}
${subject_states
  .filter(s => s.state === 'AVOIDED_BUT_STRONG')
  .map(s => `- ${s.subject}: Student avoids it but is actually performing well (${s.weighted_avg}%). Light touch only. Do NOT treat as weak.`)
  .join('\n')}

SPECIAL SIGNALS:
${subject_states
  .filter(s => s.student_signal === 'BORING_AND_WEAK')
  .map(s => `- ${s.subject}: BORING_AND_WEAK — Student dislikes it AND is weak. Make it relevant to their ambition.`)
  .join('\n')}
${subject_states
  .filter(s => s.student_signal === 'LOVES_BUT_STRUGGLES')
  .map(s => `- ${s.subject}: LOVES_BUT_STRUGGLES — Student likes it but is weak. Focus on technique improvement, not motivation.`)
  .join('\n')}

STRESS HANDLING:
${getStressInstruction(stress_verdict)}

TONE:
${motiveTone}
${student.commitment_level === 'exploratory' ? 'Be gentle, no pressure.' : ''}
${student.commitment_level === 'committed' ? 'Be direct and honest.' : ''}

NEVER:
- Reference old weakness data if recent scores show improvement
- Give a full rest to an inactive student
- Treat AVOIDED_BUT_STRONG as a weak subject
- Ignore multiple weak subjects — address all of them
- Give generic responses — always reference specific subject names and scores from this profile
`.trim();
}

/**
 * Get a lightweight student profile for UI display (no full context string needed)
 */
export async function getStudentProfile(studentId: string): Promise<StudentProfile | null> {
  try {
    const records = await readQuery(
      `MATCH (s:Student {id: $studentId}) RETURN s`,
      { studentId }
    );
    if (records.length === 0) return null;

    const sNode = records[0].get('s').properties;
    return {
      id: sNode.id,
      name: sNode.name || 'Student',
      school: sNode.school || '',
      class: typeof sNode.class === 'number' ? sNode.class : parseInt(sNode.class) || 10,
      board: sNode.board || 'ICSE',
      ambitions: Array.isArray(sNode.ambitions) ? sNode.ambitions : [],
      motives: Array.isArray(sNode.motives) ? sNode.motives : [],
      daily_study_mins: sNode.daily_study_mins || 60,
      peak_study_time: sNode.peak_study_time || 'Evening',
      has_textbooks: sNode.has_textbooks ?? true,
      commitment_level: sNode.commitment_level || 'committed',
      streak: sNode.streak || 0,
    };
  } catch {
    return null;
  }
}

/**
 * Get subject states for UI display (computed live)
 */
export async function getSubjectStates(studentId: string): Promise<SubjectState[]> {
  try {
    const context = await buildStudentContext(studentId);
    // Parse the subject states from context string
    // This is a simplified version — the full data is available in the context
    const [quizRecords, activityRecords, subjectRelRecords] = await Promise.all([
      readQuery(
        `MATCH (s:Student {id: $studentId})-[:ATTEMPTED]->(q:Quiz)
         WHERE q.date > datetime() - duration('P60D')
         WITH q.subject AS subject,
              q.date AS date,
              q.score AS score,
              q.total AS total,
              CASE
                WHEN q.date > datetime() - duration('P7D') THEN 3.0
                WHEN q.date > datetime() - duration('P30D') THEN 1.5
                ELSE 0.5
              END AS weight
         WITH subject,
              sum((toFloat(score)/total) * weight) / sum(weight) AS weighted_avg,
              count(*) AS attempts
         RETURN subject, weighted_avg, attempts
         ORDER BY weighted_avg ASC`,
        { studentId }
      ),
      readQuery(
        `MATCH (s:Student {id: $studentId})-[:ATTEMPTED]->(q:Quiz)
         WHERE q.date > datetime() - duration('P14D')
         RETURN q.subject AS subject, count(q) AS recent_attempts`,
        { studentId }
      ),
      readQuery(
        `MATCH (s:Student {id: $studentId})-[:HAS_RELATIONSHIP]->(sr:SubjectRelationship)
         RETURN sr.subject AS subject, sr.interest_level AS interest_level, 
                sr.confidence_level AS confidence_level`,
        { studentId }
      ),
    ]);

    const recentActivityMap: Record<string, number> = {};
    for (const rec of activityRecords) {
      recentActivityMap[rec.get('subject')] = rec.get('recent_attempts') || 0;
    }

    const interestMap: Record<string, { interest: number; confidence: number }> = {};
    for (const rec of subjectRelRecords) {
      interestMap[rec.get('subject')] = {
        interest: rec.get('interest_level') || 3,
        confidence: rec.get('confidence_level') || 3,
      };
    }

    const states: SubjectState[] = [];
    const processed = new Set<string>();

    for (const rec of quizRecords) {
      const subject = rec.get('subject');
      const weighted_avg = rec.get('weighted_avg') || 0;
      const attempts14d = recentActivityMap[subject] || 0;
      const interest = interestMap[subject]?.interest ?? 3;
      const confidence = interestMap[subject]?.confidence ?? 3;
      const state = classifyBehavioralState(attempts14d, weighted_avg);
      const signal = classifyStudentSignal(interest, state);

      states.push({
        subject, state,
        weighted_avg: Math.round(weighted_avg * 100),
        attempts: attempts14d,
        interest_level: interest,
        confidence_level: confidence,
        student_signal: signal,
      });
      processed.add(subject);
    }

    for (const rec of subjectRelRecords) {
      const subject = rec.get('subject');
      if (!processed.has(subject)) {
        const interest = rec.get('interest_level') || 3;
        const confidence = rec.get('confidence_level') || 3;
        const state: BehavioralState = confidence <= 2 ? 'AVOIDED_AND_WEAK' : 'INSUFFICIENT_DATA';
        const signal = classifyStudentSignal(interest, state);
        states.push({
          subject, state,
          weighted_avg: 0, attempts: 0,
          interest_level: interest,
          confidence_level: confidence,
          student_signal: signal,
        });
      }
    }

    states.sort((a, b) => a.weighted_avg - b.weighted_avg);
    return states;
  } catch {
    return [];
  }
}
