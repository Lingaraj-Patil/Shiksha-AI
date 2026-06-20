import { useState, useEffect, useRef } from "react";
import { CheckCircle, XCircle, Trophy, RotateCcw, Clock, Volume2, Square } from "lucide-react";
import LanguageToggle from "./LanguageToggle";
import HighlightedText from "./HighlightedText";
import { formatTopicForDisplay } from "../utils/format";

export default function QuizDisplay({
  quiz,
  isLoading,
  onRetry,
  readingQuestionIdx,
  readingWordOffsets,
  onReadAloud,
  isSpeaking,
  onStopSpeaking,
  currentWordIndex,
  currentSpeechText,
}) {
  const [selected, setSelected] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(null);
  const [lang, setLang] = useState("hinglish");

  // Ref to always access current selected without stale closure in timer
  const selectedRef = useRef({});
  const submittedRef = useRef(false);

  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);

  // Reset when new quiz loads
  useEffect(() => {
    if (quiz) {
      setSelected({});
      selectedRef.current = {};
      setSubmitted(false);
      submittedRef.current = false;
      setScore(0);
      setTimeLeft(quiz.questions.length * 30);
      setLang("hinglish");
    }
  }, [quiz]);

  // Timer countdown — uses refs to avoid stale closure
  useEffect(() => {
    if (!quiz || submittedRef.current || timeLeft === null) return;
    if (timeLeft <= 0) {
      doSubmit(selectedRef.current);
      return;
    }
    const t = setTimeout(() => setTimeLeft((p) => p - 1), 1000);
    return () => clearTimeout(t);
  }, [timeLeft, quiz]);

  // Auto-scroll the question currently being read aloud into view so
  // teachers/students can follow along on a smart board without scrolling.
  useEffect(() => {
    if (readingQuestionIdx === null || readingQuestionIdx === undefined || readingQuestionIdx < 0) return;
    const el = document.getElementById(`quiz-question-card-${readingQuestionIdx}`);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [readingQuestionIdx]);

  function doSubmit(currentSelected) {
    if (!quiz || submittedRef.current) return;
    let correct = 0;
    quiz.questions.forEach((q) => {
      if (currentSelected[q.id] === q.correct) correct++;
    });
    setScore(correct);
    setSubmitted(true);
    submittedRef.current = true;
  }

  function handleSelect(qId, optIdx) {
    if (submitted) return;
    setSelected((prev) => {
      const next = { ...prev, [qId]: optIdx };
      selectedRef.current = next;
      return next;
    });
  }

  function handleSubmit() {
    doSubmit(selectedRef.current);
  }

  function handleReset() {
    setSelected({});
    selectedRef.current = {};
    setSubmitted(false);
    submittedRef.current = false;
    setScore(0);
    if (quiz) setTimeLeft(quiz.questions.length * 30);
    if (onRetry) onRetry();
  }

  if (isLoading) {
    return (
      <div className="card-board flex flex-col gap-4 min-h-48 justify-center items-center" role="status" aria-live="polite">
        <div className="w-8 h-8 border-4 border-saffron-400 border-t-transparent rounded-full animate-spin" aria-hidden="true" />
        <p className="text-green-400 font-display">Quiz ban raha hai...</p>
      </div>
    );
  }

  if (!quiz) {
    return (
      <div className="card-board flex flex-col items-center justify-center min-h-48 text-center gap-3 border-dashed border-2 border-green-800">
        <Trophy size={36} className="text-green-700" aria-hidden="true" />
        <p className="text-green-600 font-display text-lg">Quiz abhi tak nahi bana</p>
        <p className="text-green-800 text-sm">
          Pehle koi topic explain karo, phir "Quiz shuru karo" bolo
        </p>
      </div>
    );
  }

  const totalQ = quiz.questions.length;
  const answered = Object.keys(selected).length;
  const pct = Math.round((score / totalQ) * 100);
  const isReadingAloud = readingQuestionIdx !== null && readingQuestionIdx !== undefined;

  // Helper to read either language field with a graceful fallback if one
  // half of a bilingual pair came back empty from the model.
  function bi(field, q) {
    return q[field]?.[lang] || q[field]?.hinglish || q[field]?.english || "";
  }
  function biOptions(q) {
    return q.options?.[lang] || q.options?.hinglish || q.options?.english || [];
  }

  return (
    <div className="flex flex-col gap-5 animate-slide-up">
      {/* Quiz Header */}
      <div className="card-board flex items-center gap-4 flex-wrap">
        <div>
          <p className="text-green-400 font-display text-xs uppercase tracking-widest">Quiz</p>
          <h2 className="text-chalk font-display font-bold text-xl">{formatTopicForDisplay(quiz.topic)}</h2>
        </div>
        <div className="ml-auto flex items-center gap-3">
          <LanguageToggle lang={lang} onChange={setLang} />

          {isSpeaking ? (
            <button
              onClick={onStopSpeaking}
              aria-label="Stop reading quiz aloud"
              className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-display text-xs font-semibold px-3 py-1.5 rounded-lg transition-all active:scale-95"
            >
              <Square size={12} className="fill-white" aria-hidden="true" />
              Stop
            </button>
          ) : (
            onReadAloud && (
              <button
                onClick={onReadAloud}
                aria-label="Read all quiz questions aloud"
                className="flex items-center gap-1.5 bg-board-light hover:bg-green-900/40 border border-green-700 text-green-300 font-display text-xs font-semibold px-3 py-1.5 rounded-lg transition-all active:scale-95"
              >
                <Volume2 size={13} aria-hidden="true" />
                Sunao
              </button>
            )
          )}

          {!submitted && timeLeft !== null && (
            <div
              className={`flex items-center gap-1.5 font-display font-semibold text-sm ${timeLeft < 30 ? "text-red-400" : "text-green-400"}`}
              role="timer"
              aria-label={`${timeLeft} seconds remaining`}
            >
              <Clock size={15} aria-hidden="true" />
              {Math.floor(timeLeft / 60)}:{String(timeLeft % 60).padStart(2, "0")}
            </div>
          )}
          <span className="text-green-500 font-display text-sm" aria-live="polite">
            {answered}/{totalQ}
          </span>
        </div>
      </div>

      {isReadingAloud && (
        <div className="bg-saffron-500/10 border border-saffron-500/30 rounded-xl px-4 py-2.5 flex items-center gap-2" role="status" aria-live="polite">
          <Volume2 size={14} className="text-saffron-400 animate-pulse-soft" aria-hidden="true" />
          <p className="text-saffron-300 font-display text-xs">
            {readingQuestionIdx < 0 ? "Quiz announce kar raha hoon..." : `Sawaal ${readingQuestionIdx + 1} bol raha hoon...`}
          </p>
        </div>
      )}

      {/* Score Banner */}
      {submitted && (
        <div
          className={`rounded-2xl p-5 text-center ${pct >= 70 ? "bg-green-900/50 border border-green-600" : "bg-red-900/30 border border-red-800"}`}
          role="status"
          aria-live="assertive"
        >
          <Trophy size={28} className={`mx-auto mb-2 ${pct >= 70 ? "text-yellow-400" : "text-red-400"}`} aria-hidden="true" />
          <p className="font-display font-bold text-3xl text-chalk">{score}/{totalQ}</p>
          <p className={`font-display font-semibold text-lg ${pct >= 70 ? "text-green-300" : "text-red-300"}`}>
            {pct >= 70 ? "Shabash! Bahut achha! 🎉" : "Thoda aur padhai karo! 📚"}
          </p>
        </div>
      )}

      {/* Questions */}
      {quiz.questions.map((q, idx) => {
        const userAns = selected[q.id];
        const isCorrect = userAns === q.correct;
        const questionText = bi("question", q);
        const options = biOptions(q);
        const explanationText = bi("explanation", q);
        const isBeingRead = readingQuestionIdx === idx;

        return (
          <div
            key={q.id}
            id={`quiz-question-card-${idx}`}
            className={`card-board flex flex-col gap-4 transition-all duration-300 ${
              isBeingRead ? "ring-2 ring-saffron-500 shadow-lg shadow-saffron-500/20" : ""
            }`}
          >
            <p className="text-chalk font-display font-semibold text-lg leading-snug" id={`question-${q.id}`}>
              <span className="text-saffron-400 mr-2">Q{idx + 1}.</span>
              {isBeingRead && lang === "hinglish" && readingWordOffsets ? (
                <HighlightedText
                  text={questionText}
                  currentSpeechText={currentSpeechText}
                  currentWordIndex={currentWordIndex}
                  wordOffset={0}
                  labelWordCount={readingWordOffsets.questionStart}
                />
              ) : (
                questionText
              )}
              {isBeingRead && (
                <Volume2 size={15} className="inline-block ml-2 text-saffron-400 animate-pulse-soft" aria-hidden="true" />
              )}
            </p>

            <div className="grid grid-cols-1 gap-2.5" role="group" aria-labelledby={`question-${q.id}`}>
              {options.map((opt, optIdx) => {
                let cls = "flex items-center gap-3 p-4 rounded-xl border cursor-pointer transition-all duration-150 font-body text-base ";

                if (!submitted) {
                  cls +=
                    userAns === optIdx
                      ? "border-saffron-500 bg-saffron-500/20 text-chalk"
                      : "border-green-800 hover:border-green-600 hover:bg-green-900/30 text-green-200";
                } else {
                  if (optIdx === q.correct) {
                    cls += "border-green-500 bg-green-900/40 text-green-200";
                  } else if (optIdx === userAns && !isCorrect) {
                    cls += "border-red-500 bg-red-900/30 text-red-300";
                  } else {
                    cls += "border-green-900 text-green-700 opacity-60";
                  }
                }

                const label = String.fromCharCode(65 + optIdx);
                const isSelected = userAns === optIdx;
                const ariaLabel = submitted
                  ? `${label}: ${opt}${optIdx === q.correct ? " — Correct answer" : isSelected && !isCorrect ? " — Your wrong answer" : ""}`
                  : `${label}: ${opt}`;

                return (
                  <button
                    key={optIdx}
                    className={cls}
                    onClick={() => handleSelect(q.id, optIdx)}
                    aria-pressed={isSelected}
                    aria-label={ariaLabel}
                    disabled={submitted}
                  >
                    <span className="w-7 h-7 rounded-full border border-current flex items-center justify-center shrink-0 text-xs font-bold" aria-hidden="true">
                      {label}
                    </span>
                    <span className="text-left">
                      {isBeingRead && lang === "hinglish" && readingWordOffsets ? (
                        <HighlightedText
                          text={opt}
                          currentSpeechText={currentSpeechText}
                          currentWordIndex={currentWordIndex}
                          wordOffset={readingWordOffsets.optionStarts[optIdx]}
                          labelWordCount={0}
                        />
                      ) : (
                        opt
                      )}
                    </span>
                    {submitted && optIdx === q.correct && (
                      <CheckCircle size={18} className="ml-auto text-green-400 shrink-0" aria-hidden="true" />
                    )}
                    {submitted && optIdx === userAns && !isCorrect && (
                      <XCircle size={18} className="ml-auto text-red-400 shrink-0" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>

            {submitted && explanationText && (
              <div className="bg-board/60 rounded-xl p-3 border-l-4 border-saffron-500">
                <p className="text-saffron-200 font-body text-sm">{explanationText}</p>
              </div>
            )}
          </div>
        );
      })}

      {/* Submit / Retry */}
      <div className="flex gap-3">
        {!submitted ? (
          <button
            onClick={handleSubmit}
            disabled={answered === 0}
            aria-disabled={answered === 0}
            className="flex-1 bg-saffron-500 hover:bg-saffron-600 disabled:opacity-40 text-white font-display font-semibold py-4 rounded-2xl transition-all active:scale-95 text-lg"
          >
            Submit Quiz
          </button>
        ) : (
          <button
            onClick={handleReset}
            className="flex items-center gap-2 mx-auto bg-board-light hover:bg-green-900/40 border border-green-700 text-green-300 font-display font-semibold px-6 py-3 rounded-2xl transition-all active:scale-95"
          >
            <RotateCcw size={16} aria-hidden="true" />
            Dobara Karo
          </button>
        )}
      </div>
    </div>
  );
}
