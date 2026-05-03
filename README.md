<img width="4320" height="1440" alt="hh26 main poster 2 with sponsors 3x1 (4320 x 1440 px) (2)" src="https://github.com/user-attachments/assets/c698b2cd-da84-4cb0-9276-125c6a7244aa" />

# 🚀 StudyMate AI

> The adaptive study partner that actually knows you, built for the rigorous demands of the Indian curriculum.

---

## 📌 Problem & Domain

Current educational tools are generic and fail to identify when a student is actually avoiding subjects out of anxiety or struggling to focus. Students need a smart, adaptive ecosystem that monitors their real-time cognitive state, identifies their empirical weaknesses, and nudges them into active study patterns while detecting genuine stress versus avoidance.

**Themes Selected (at least one):**
- [x] Human Experience & Productivity  
- [x] Learning & Knowledge Systems  

---

## 🎯 Objective

StudyMate AI solves the problem of unstructured and unmonitored self-study for ICSE and CBSE students. 
- **The target users:** High school students (ICSE/CBSE).
- **The pain point:** Students avoiding weak subjects, experiencing burnout, and lacking objective grading for descriptive answers.
- **The value your solution provides:** An AI that acts as a strict but empathetic study partner. It forces focus, scores descriptive answers against board rubrics, and intelligently nudges the student to tackle avoided subjects, all while maintaining a graph-based behavioral profile.

---

## 🧠 Team & Approach

### Team Name:  
`TestingGuyz`

### Team Members:  
- Abhi (Full Stack Developer & AI Integration)

### Your Approach:
- **Why we chose this problem:** The immense pressure on Indian students requires more than just flashcards; it requires behavioral tracking and stress intervention.
- **Key challenges we addressed:** Extracting JSON reliably from LLMs for adaptive responses, maintaining a stateful behavior graph over time, and achieving real-time synced dark/light themes across web and mobile.
- **Breakthroughs:** Implementing the "Anti-Fake-Stress" algorithm which correlates mood logs with actual quiz activity in a Neo4j graph database to determine genuine burnout versus avoidance masked as stress.

---

## 🛠️ Tech Stack

### Core Technologies Used:
- **Frontend:** React Native (Expo) & Vanilla Web (HTML/JS/CSS)
- **Backend:** Expo Router (API routes & server-side logic)
- **Database:** Neo4j AuraDB (Primary graph store)
- **APIs:** Groq API (Llama-3), OpenRouter fallback
- **Hosting:** Vercel (Web), Expo Go (Mobile)

### Additional Technologies Used (Optional):
- [x] AI / ML  
- [ ] Web3 / Blockchain  
- [ ] Cyber Security 
- [ ] Cloud  

---

## 🏆 Sponsored Track (Optional)

Select if your project participates in any track:

- [x] **Expo Track** – Built using Expo (Universal React Native for Web and Mobile)
- [x] **Neo4j Track** – Uses AuraDB as primary database for a behavioral knowledge graph  
- [ ] **Base44 Track** – Prototype/Final Product built using Base44  

> _We utilized Neo4j AuraDB as our primary source of truth. Every student, study session, quiz, and mood check-in is a node. By querying relationships (e.g., `(Student)-[:LOGGED_MOOD]->(MoodLog)`), the Adaptive AI Engine calculates empirical weaknesses and triggers real-time nudges and stress alerts._

---

## ✨ Key Features

- ✅ **Syllabus Mapping:** AI strictly trained on ICSE/CBSE boundaries.
- ✅ **Cognitive Analytics:** Graph-based weakness detection and avoidance tracking.
- ✅ **Deep Work Mode:** Minimalist, distraction-free Pomodoro timer.
- ✅ **Stress Detection:** Correlates mood logs with study activity to detect burnout.
- ✅ **Answer Grader:** Vision-based grading of handwritten answers against board marking schemes.

---

## 📽️ Demo & Deliverables

- **Demo Video Link (Mandatory):** [Insert Link Here]  
- **Deployment Link (Recommended):** [Insert Link Here]  
- **Pitch Deck / PPT (Optional):** [Insert Link Here]  

---

## ✅ Tasks & Bonus Checklist

- [x] All team members completed the mandatory social task  
- [x] Bonus Task 1 – Badge sharing  
- [x] Bonus Task 2 – Blog/article  

---

## 🧪 How to Run the Project

### Requirements:
- Node.js (v18+)
- Expo CLI
- Neo4j AuraDB Instance
- Groq / OpenRouter API Key

### Local Setup:
```bash
# 1. Clone the repository
git clone https://github.com/TestingGuyz/StudyMate_v2.git
cd StudyMate_v2/app

# 2. Install dependencies
npm install

# 3. Setup Environment Variables
# Create a .env file in the `app` directory and add your keys:
# EXPO_PUBLIC_NEO4J_URI=neo4j+s://...
# EXPO_PUBLIC_NEO4J_USERNAME=...
# EXPO_PUBLIC_NEO4J_PASSWORD=...
# EXPO_PUBLIC_GROQ_API_KEY=gsk_...

# 4. Start the Expo Server
npx expo start --clear
```

*(Note: The static landing page is available in the `website` directory and can be opened directly in any browser.)*

---

## 🧬 Future Scope

- 📈 **More integrations:** Direct school CMS/LMS integrations for assignments.  
- 🛡️ **Parental Dashboard:** Providing read-only analytics for guardians without compromising student privacy.  
- 🌐 **Localization:** Support for Hindi and regional languages for state boards.  

---

## 📎 Resources / Credits

- **Llama 3:** Powered by Meta.
- **Icons:** Ionicons via Expo Vector Icons.
- **Design Inspiration:** Stitch Minimalist-Modern Guidelines.

---

## 🏁 Final Words

Building an AI that isn't just a "chatbot" but an actual behavioral coach was an incredible challenge. Designing the graph schema in Neo4j to perfectly map student psychology to database queries was the most rewarding breakthrough!
