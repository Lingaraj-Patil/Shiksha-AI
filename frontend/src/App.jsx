import { useState, useEffect, useRef } from "react";
import { BookOpen, Trophy, FileText, Volume2, VolumeX, Pencil } from "lucide-react";
import MicButton from "./components/MicButton";
import Landing from "./components/Landing";
import GradeSelector from "./components/GradeSelector";
import ConceptDisplay from "./components/ConceptDisplay";
import QuizDisplay from "./components/QuizDisplay";
import LessonPlan from "./components/LessonPlan";
import { useSpeech } from "./hooks/useSpeech";
import { explainConcept, generateQuiz, generateLessonPlan, regenerateDiagram } from "./utils/api";

const SESSION_ID = `session_${Date.now()}`;

const TABS = [
  { id: "explain", label: "Explain", icon: BookOpen },
  { id: "quiz", label: "Quiz", icon: Trophy },
  { id: "lesson", label: "Lesson Plan", icon: FileText },
];

// ─── Voice Command Detection ───────────────────────────────────────────────────
// Web Speech API with an Indian English locale keeps English command words in
// Latin script, but people naturally mix in Hindi words too — sometimes
// transcribed phonetically, sometimes in Devanagari script if the engine
// guesses a Hindi-heavy utterance. We match on word boundaries (not raw
// substring) to avoid false positives, and check Devanagari equivalents too.
const COMMAND_PATTERNS = {
  quiz: [
    /\bquiz\b/i, /\bsawaal\b/i, /\bsawal\b/i, /\bquestion(s)?\b/i, /\bmcq\b/i,
    /क्विज/, /सवाल/, /प्रश्न/,
  ],
  lesson: [
    /\blesson\s*plan\b/i, /\bplan\s*banao\b/i, /\blesson\b/i,
    /पाठ\s*योजना/, /लेसन/,
  ],
  diagram: [
    /\bdiagram\b/i, /\bvisual\b/i, /\bpicture\s*banao\b/i,
    /डायग्राम/, /चित्र/,
  ],
  explain: [
    /\bexplain\b/i, /\bsamjhao\b/i, /\bsamjha\s*do\b/i, /\bbatao\b/i, /\bkya\s*hai\b/i,
    /समझाओ/, /बताओ/, /क्या\s*है/,
  ],
};

function matchesAny(text, patterns) {
  return patterns.some((p) => p.test(text));
}

// Returns a command, or null if nothing matched confidently — the caller
// decides the fallback using conversation context instead of us guessing.
function detectCommand(text) {
  if (matchesAny(text, COMMAND_PATTERNS.quiz)) return "quiz";
  if (matchesAny(text, COMMAND_PATTERNS.lesson)) return "lesson";
  if (matchesAny(text, COMMAND_PATTERNS.diagram)) return "diagram";
  if (matchesAny(text, COMMAND_PATTERNS.explain)) return "explain";
  return null;
}

// Strip command/filler words to isolate the topic, using the same pattern
// list so stripping stays in sync with detection (previously these drifted
// apart and left fragments like "create on photosynthesis").
const FILLER_PATTERNS = [
  // Multi-word conversational wrappers MUST run before any single-word
  // pattern that overlaps with part of them (e.g. "tell me" before a bare
  // "me" pattern) — otherwise the single-word pass breaks the phrase apart
  // first and the multi-word pattern never finds a match.
  /\bi\s*want\s*to\s*know\b/i, /\bi\s*want\b/i, /\bwant\s*to\b/i, /\btell\s*me\b/i,
  /\bwhat\s*is\b/i, /\bwhats\b/i, /\bhow\s*does\b/i, /\bcan\s*you\b/i, /\bcould\s*you\b/i,
  /\bke\s*liye\b/i, /\bke\s*baare\s*mein\b/i,
  /\blesson\s*plan\b/i, /\bplan\s*banao\b/i, /\bpicture\s*banao\b/i,
  /पाठ\s*योजना/, /के\s*लिए/,

  ...Object.values(COMMAND_PATTERNS).flat(),
  /\bcreate\b/i, /\bmake\b/i, /\bgenerate\b/i, /\bstart\b/i, /\bshuru\b/i, /\bkaro\b/i,
  /\babout\b/i, /\bon\b/i, /\bfor\b/i, /\bto\b/i,
  /\bclass\b/i, /\bgrade\b/i, /\bbanao\b/i, /\bdo\b/i, /\ba\b/i, /\ban\b/i, /\bthe\b/i,
  /बनाओ/, /पर/, /से/,
  // Single-word conversational fillers — safe to strip now that the
  // multi-word phrases above have already been matched and removed.
  /\bme\b/i, /\bmy\b/i, /\bplease\b/i, /\bhow\b/i, /\bdoes\b/i, /\bis\b/i,
  /\bplz\b/i, /\bhey\b/i, /\bhello\b/i, /\bok\b/i, /\bokay\b/i,
  /मुझे/, /मेरे/, /प्लीज़/,
];

function extractTopic(text) {
  let cleaned = text;
  FILLER_PATTERNS.forEach((p) => { cleaned = cleaned.replace(p, " "); });
  cleaned = cleaned.replace(/\s+/g, " ").trim();
  return cleaned;
}

export default function App() {
  const [showLanding, setShowLanding] = useState(true);
  const [activeTab, setActiveTab] = useState("explain");
  const [grade, setGrade] = useState("Class 6");
  const [topicInput, setTopicInput] = useState("");

  const [conceptData, setConceptData] = useState(null);
  const [conceptLoading, setConceptLoading] = useState(false);

  const [quizData, setQuizData] = useState(null);
  const [quizLoading, setQuizLoading] = useState(false);

  const [lessonData, setLessonData] = useState(null);
  const [lessonLoading, setLessonLoading] = useState(false);

  const [diagramRegenerating, setDiagramRegenerating] = useState(false);

  // Tracks which quiz question is currently being read aloud during the
  // full quiz readout: null = not reading, -1 = announcement, 0+ = question
  // index. Lets QuizDisplay highlight the active question for teachers/
  // students to follow along visually while listening.
  const [readingQuestionIdx, setReadingQuestionIdx] = useState(null);

  const [statusMsg, setStatusMsg] = useState("");
  const [lastTopic, setLastTopic] = useState("");

  // Ref mirrors lastTopic so async voice-driven calls never read a stale closure value
  const lastTopicRef = useRef("");
  // Mirrors conceptData for the same reason — lets processCommand check
  // "is there already an explanation on screen?" without a stale closure.
  const conceptDataRef = useRef(null);

  const {
    isListening,
    transcript,
    isSpeaking,
    supported,
    permissionDenied,
    currentWordIndex,
    currentSpeechText,
    startListening,
    stopListening,
    speak,
    speakSequence,
    stopSpeaking,
  } = useSpeech();

  // When transcript arrives, process it
  useEffect(() => {
    if (!transcript) return;
    setTopicInput(transcript);
    processCommand(transcript);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transcript]);

  function updateLastTopic(topic) {
    setLastTopic(topic);
    lastTopicRef.current = topic;
  }

  async function processCommand(text) {
    const command = detectCommand(text);
    const topic = extractTopic(text);

    // Prefer the topic just spoken — falls back to the last remembered topic
    // only if nothing new was said (e.g. "quiz shuru karo" with no topic).
    // Previously this was reversed, so a freshly named topic could be
    // silently overridden by whatever was discussed earlier.
    const effectiveTopic = topic || lastTopicRef.current;

    if (command === "quiz") {
      setActiveTab("quiz");
      await handleGenerateQuiz(effectiveTopic);
    } else if (command === "lesson") {
      setActiveTab("lesson");
      await handleLessonPlan(effectiveTopic);
    } else if (command === "diagram") {
      setActiveTab("explain");
      if (conceptDataRef.current && conceptDataRef.current.topic) {
        await handleRegenerateDiagram();
      } else {
        await handleExplain(effectiveTopic);
      }
    } else if (command === "explain") {
      setActiveTab("explain");
      await handleExplain(effectiveTopic);
    } else {
      // No command keyword recognized at all — don't silently guess.
      // Most likely the person just said a topic name on its own
      // ("photosynthesis"), so default to explaining it, but say so
      // clearly rather than pretending we understood a command.
      setActiveTab("explain");
      await handleExplain(effectiveTopic);
    }
  }

  async function handleExplain(topic) {
    if (!topic.trim()) {
      setStatusMsg("Koi topic bolo ya type karo.");
      speak("Koi topic bolo, jaise photosynthesis ya water cycle.");
      return;
    }
    setConceptLoading(true);
    setStatusMsg("Samjha raha hoon...");
    try {
      const data = await explainConcept({ topic, grade, sessionId: SESSION_ID });
      setConceptData(data);
      conceptDataRef.current = data;
      updateLastTopic(topic);
      setStatusMsg("");
      // Always speak the Hinglish version — TTS voice is tuned for hi-IN
      // and that's the assignment's primary spoken-classroom requirement.
      // English stays available to read/toggle but isn't the default voice.
      speak(data.hinglish || data.english);
    } catch (err) {
      setStatusMsg("Samjha nahi paya: " + err.message);
    } finally {
      setConceptLoading(false);
    }
  }

  async function handleGenerateQuiz(topic) {
    const quizTopic = (topic || lastTopicRef.current || "").trim();
    if (!quizTopic) {
      setStatusMsg("Pehle koi topic explain karo, phir quiz banao.");
      speak("Pehle koi topic explain karo, phir quiz banaunga.");
      return;
    }
    setQuizLoading(true);
    setStatusMsg("Quiz ban raha hai...");
    setReadingQuestionIdx(null);
    setReadingWordOffsets(null);
    try {
      const data = await generateQuiz({ topic: quizTopic, grade, count: 3, sessionId: SESSION_ID });
      setQuizData(data);
      setStatusMsg("");
      announceAndReadQuiz(data);
    } catch (err) {
      setStatusMsg("Quiz nahi bana: " + err.message);
    } finally {
      setQuizLoading(false);
    }
  }

  // Tracks word-offset metadata for the question currently being read aloud,
  // so QuizDisplay can highlight the right word inside the right question
  // text or option text — each spoken question script is its own self
  // contained string (see speakSequence), but it bundles the question AND
  // all 4 options together, so we still need to know where each piece
  // starts within that one script.
  const [readingWordOffsets, setReadingWordOffsets] = useState(null);

  function announceAndReadQuiz(data) {
    const announcement = `Quiz shuru! Topic hai ${data.topic}. ${data.questions.length} sawaal hain. Suno dhyan se!`;

    const questionScripts = [];
    const offsetsPerQuestion = [];

    data.questions.forEach((q, idx) => {
      const questionText = q.question?.hinglish || q.question?.english || "";
      const options = q.options?.hinglish || q.options?.english || [];

      const prefix = `Sawaal number ${idx + 1}. `;
      const prefixWords = (prefix.match(/\S+/g) || []).length;
      const questionWords = (questionText.match(/\S+/g) || []).length;

      let cursor = prefixWords + questionWords;
      const optionOffsets = [];
      const optionsSpoken = options
        .map((opt, i) => {
          const optionLabel = `Option ${String.fromCharCode(65 + i)}: `;
          const labelWords = (optionLabel.match(/\S+/g) || []).length;
          const offsetForThisOption = cursor + labelWords;
          optionOffsets.push(offsetForThisOption);
          cursor += labelWords + (opt.match(/\S+/g) || []).length;
          return `${optionLabel}${opt}`;
        })
        .join(". ");

      offsetsPerQuestion.push({ questionStart: prefixWords, optionStarts: optionOffsets });
      questionScripts.push(`${prefix}${questionText}. ${optionsSpoken}.`);
    });

    setReadingQuestionIdx(-1); // -1 = announcement, before any question
    setReadingWordOffsets(null);
    speakSequence([announcement, ...questionScripts], {
      onStepStart: (stepIdx) => {
        // stepIdx 0 is the announcement; question N is stepIdx N
        if (stepIdx === 0) {
          setReadingQuestionIdx(-1);
          setReadingWordOffsets(null);
        } else {
          setReadingQuestionIdx(stepIdx - 1);
          setReadingWordOffsets(offsetsPerQuestion[stepIdx - 1]);
        }
      },
      onComplete: () => {
        setReadingQuestionIdx(null);
        setReadingWordOffsets(null);
      },
    });
  }

  async function handleLessonPlan(topic) {
    const planTopic = (topic || lastTopicRef.current || "").trim();
    if (!planTopic) {
      setStatusMsg("Pehle koi topic batao — bolo ya type karo.");
      speak("Pehle koi topic batao, phir lesson plan banaunga.");
      return;
    }
    setLessonLoading(true);
    setStatusMsg("Lesson plan ban raha hai...");
    try {
      const data = await generateLessonPlan({ topic: planTopic, grade });
      setLessonData(data);
      setStatusMsg("");
      // Short spoken confirmation, not the full plan — keeps voice feedback
      // consistent with explain/quiz without turning into a long monologue.
      speak(`Lesson plan ready hai, topic hai ${data.topic}. Concept, example, activity, quiz, aur homework — sab kuch likha hai.`);
    } catch (err) {
      setStatusMsg("Lesson plan nahi bana: " + err.message);
    } finally {
      setLessonLoading(false);
    }
  }

  // Called from the "Quiz Shuru Karo" button inside ConceptDisplay (Lesson Flow Engine)
  function handleStartQuizFromConcept(topic) {
    setActiveTab("quiz");
    handleGenerateQuiz(topic);
  }

  async function handleRegenerateDiagram() {
    const current = conceptDataRef.current;
    if (!current) return;
    setDiagramRegenerating(true);
    try {
      const { diagram } = await regenerateDiagram({ topic: current.topic, grade: current.grade });
      setConceptData((prev) => {
        const next = prev ? { ...prev, diagram } : prev;
        conceptDataRef.current = next;
        return next;
      });
    } catch (err) {
      setStatusMsg("Diagram regenerate nahi hua: " + err.message);
    } finally {
      setDiagramRegenerating(false);
    }
  }

  function handleSubmit(e) {
    e?.preventDefault();
    if (!topicInput.trim()) return;
    processCommand(topicInput);
  }

  if (showLanding) {
    return <Landing onEnter={() => setShowLanding(false)} />;
  }

  return (
    <div className="min-h-screen bg-board flex flex-col font-body">
      {/* ── Header ── */}
      <header className="bg-board-light border-b border-green-900/50 px-6 py-4 flex items-center justify-between">
        <button
          onClick={() => setShowLanding(true)}
          className="flex items-center gap-3 text-left"
          aria-label="Go to home screen"
        >
          <div className="w-10 h-10 bg-saffron-500 rounded-xl flex items-center justify-center text-white font-display font-bold text-lg shadow-lg shadow-saffron-500/30" aria-hidden="true">
            श
          </div>
          <div>
            <h1 className="font-display font-bold text-chalk text-xl leading-none">Shiksha AI</h1>
            <p className="text-green-500 text-xs">Smart Classroom Assistant</p>
          </div>
        </button>

        <div className="flex items-center gap-4">
          <GradeSelector value={grade} onChange={setGrade} />
          {isSpeaking ? (
            <button onClick={stopSpeaking} className="text-blue-400 hover:text-blue-300 transition-colors" aria-label="Stop speaking">
              <VolumeX size={20} aria-hidden="true" />
            </button>
          ) : (
            <Volume2 size={20} className="text-green-700" aria-hidden="true" />
          )}
        </div>
      </header>

      {/* ── Tab Bar ── */}
      <nav className="bg-board-light border-b border-green-900/50 px-6 flex gap-1" role="tablist" aria-label="Main sections">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            role="tab"
            aria-selected={activeTab === id}
            className={`flex items-center gap-2 px-5 py-3.5 font-display font-semibold text-sm transition-all border-b-2 -mb-px ${
              activeTab === id
                ? "border-saffron-500 text-saffron-400"
                : "border-transparent text-green-600 hover:text-green-400"
            }`}
          >
            <Icon size={16} aria-hidden="true" />
            {label}
          </button>
        ))}
      </nav>

      {/* ── Main Content ── */}
      <main className="flex-1 flex flex-col lg:flex-row gap-0">
        {/* Left: Input Panel */}
        <aside className="lg:w-80 bg-board-light border-r border-green-900/40 p-5 flex flex-col gap-5">
          <div>
            <h2 className="font-display font-semibold text-green-400 text-xs uppercase tracking-widest mb-3">
              Command
            </h2>

            {/* Text input */}
            <div className="flex gap-2">
              <label htmlFor="topic-input" className="sr-only">Type a topic or command</label>
              <input
                id="topic-input"
                type="text"
                value={topicInput}
                onChange={(e) => setTopicInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
                placeholder='e.g. "Photosynthesis explain karo"'
                className="flex-1 bg-board border border-green-800 focus:border-saffron-500 text-chalk placeholder-green-800 font-body px-4 py-3 rounded-xl text-sm outline-none transition-colors"
              />
              <button
                onClick={handleSubmit}
                aria-label="Submit topic"
                className="bg-saffron-500 hover:bg-saffron-600 text-white px-4 py-3 rounded-xl transition-all active:scale-95"
              >
                <Pencil size={16} aria-hidden="true" />
              </button>
            </div>

            <div className="mt-3 flex items-center gap-2">
              <div className="flex-1 h-px bg-green-900/50" />
              <span className="text-green-700 text-xs font-display">ya</span>
              <div className="flex-1 h-px bg-green-900/50" />
            </div>

            {/* Mic Button */}
            <div className="mt-3">
              {supported ? (
                <MicButton
                  isListening={isListening}
                  isSpeaking={isSpeaking}
                  onStart={startListening}
                  onStop={stopListening}
                  onStopSpeaking={stopSpeaking}
                  disabled={conceptLoading || quizLoading || lessonLoading}
                />
              ) : (
                <p className="text-red-400 text-sm font-body" role="alert">
                  Voice aapke browser mein support nahi hai. Chrome use karo.
                </p>
              )}
            </div>

            {permissionDenied && (
              <p className="mt-2 text-red-400 text-xs font-body" role="alert">
                Mic permission denied hai. Browser settings mein mic allow karo.
              </p>
            )}

            {transcript && (
              <p className="mt-2 text-green-400 text-xs font-body italic" aria-live="polite">
                Suna: "{transcript}"
              </p>
            )}
          </div>

          {/* Quick commands */}
          <div>
            <h3 className="font-display font-semibold text-green-700 text-xs uppercase tracking-widest mb-2">
              Quick Commands
            </h3>
            <div className="flex flex-col gap-1.5">
              {[
                { label: "Water cycle samjhao", cmd: "Water cycle samjhao" },
                { label: "Photosynthesis quiz", cmd: "Photosynthesis quiz shuru karo" },
                { label: "Fractions lesson plan", cmd: "Fractions lesson plan banao" },
                { label: "Solar system explain", cmd: "Solar system explain karo" },
              ].map(({ label, cmd }) => (
                <button
                  key={cmd}
                  onClick={() => { setTopicInput(cmd); processCommand(cmd); }}
                  className="text-left px-3 py-2 text-green-500 hover:text-green-300 hover:bg-green-900/30 rounded-lg text-sm font-body transition-colors border border-transparent hover:border-green-800"
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Status */}
          {statusMsg && (
            <div className="bg-saffron-500/10 border border-saffron-500/30 rounded-xl px-4 py-3" role="status" aria-live="polite">
              <p className="text-saffron-300 font-display text-sm">{statusMsg}</p>
            </div>
          )}
        </aside>

        {/* Right: Smart Board Display */}
        <section className="flex-1 p-5 lg:p-8 overflow-y-auto" role="tabpanel">
          {activeTab === "explain" && (
            <ConceptDisplay
              data={conceptData}
              isLoading={conceptLoading}
              onStartQuiz={handleStartQuizFromConcept}
              onRegenerateDiagram={handleRegenerateDiagram}
              diagramRegenerating={diagramRegenerating}
              currentWordIndex={currentWordIndex}
              currentSpeechText={currentSpeechText}
              onSpeak={(text) => speak(text)}
              isSpeaking={isSpeaking}
              onStopSpeaking={stopSpeaking}
            />
          )}
          {activeTab === "quiz" && (
            <QuizDisplay
              quiz={quizData}
              isLoading={quizLoading}
              onRetry={() => handleGenerateQuiz(lastTopicRef.current)}
              readingQuestionIdx={readingQuestionIdx}
              readingWordOffsets={readingWordOffsets}
              onReadAloud={() => quizData && announceAndReadQuiz(quizData)}
              isSpeaking={isSpeaking}
              onStopSpeaking={stopSpeaking}
              currentWordIndex={currentWordIndex}
              currentSpeechText={currentSpeechText}
            />
          )}
          {activeTab === "lesson" && (
            <LessonPlan
              data={lessonData}
              isLoading={lessonLoading}
              onSpeak={(text) => speak(text)}
              currentWordIndex={currentWordIndex}
              currentSpeechText={currentSpeechText}
            />
          )}
        </section>
      </main>

      {/* ── Footer ── */}
      <footer className="bg-board-light border-t border-green-900/50 px-6 py-2.5 flex items-center justify-between text-xs text-green-800 font-display">
        <span>Shiksha AI · Haryana Government Schools</span>
        <span>Hinglish · Voice-First · Smart Board Ready</span>
      </footer>
    </div>
  );
}
