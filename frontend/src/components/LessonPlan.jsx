import { useState, useEffect } from "react";
import { FileText, Volume2, Lightbulb, BookOpen, Hand, HelpCircle, Home } from "lucide-react";
import LanguageToggle from "./LanguageToggle";
import HighlightedText from "./HighlightedText";
import { formatTopicForDisplay } from "../utils/format";

// Each section gets its own icon + label so the plan reads like a real
// structured lesson, not a wall of text — directly fixes sections merging
// into one paragraph.
const SECTIONS = [
  { key: "concept", label: "Concept", icon: Lightbulb },
  { key: "example", label: "Example", icon: BookOpen },
  { key: "activity", label: "Activity", icon: Hand },
  { key: "quiz", label: "Quiz", icon: HelpCircle },
  { key: "homework", label: "Homework", icon: Home },
];

export default function LessonPlan({ data, isLoading, onSpeak, currentWordIndex, currentSpeechText }) {
  const [lang, setLang] = useState("hinglish");

  useEffect(() => {
    if (data) setLang("hinglish");
  }, [data?.topic]);

  if (isLoading) {
    return (
      <div className="card-board flex flex-col gap-4 min-h-48 justify-center items-center" role="status" aria-live="polite">
        <div className="w-8 h-8 border-4 border-saffron-400 border-t-transparent rounded-full animate-spin" aria-hidden="true" />
        <p className="text-green-400 font-display">Lesson plan ban raha hai...</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="card-board flex flex-col items-center justify-center min-h-48 text-center gap-3 border-dashed border-2 border-green-800">
        <FileText size={36} className="text-green-700" aria-hidden="true" />
        <p className="text-green-600 font-display text-lg">Lesson plan nahi bana abhi tak</p>
        <p className="text-green-800 text-sm">"Lesson plan banao" bolo ya neeche type karo</p>
      </div>
    );
  }

  const planSections = data[lang] || data.hinglish || data.english || {};

  // Builds one continuous string for TTS, in reading order, from whichever
  // language is currently selected — same sections, just flattened. Also
  // records each section's starting word index within that combined string,
  // since the spoken text differs from what each card displays (the spoken
  // version includes the section label, e.g. "Concept. {text}.") — without
  // this offset, a per-card HighlightedText couldn't know which word in its
  // own short text corresponds to the global currentWordIndex.
  let wordCount = 0;
  const sectionWordOffsets = {};
  const segments = [];
  SECTIONS.forEach(({ key, label }) => {
    const text = planSections[key];
    if (!text) return;
    const segment = `${label}. ${text}`;
    sectionWordOffsets[key] = wordCount;
    wordCount += (segment.match(/\S+/g) || []).length;
    segments.push(segment);
  });
  const fullPlanText = segments.join(". ");

  return (
    <div className="card-board animate-slide-up flex flex-col gap-5">
      <div className="flex items-center gap-3 flex-wrap">
        <div className="w-2 h-10 bg-green-500 rounded-full" aria-hidden="true" />
        <div>
          <p className="text-green-400 font-display text-xs uppercase tracking-widest">Lesson Plan</p>
          <h2 className="text-chalk font-display font-bold text-2xl">{formatTopicForDisplay(data.topic)}</h2>
        </div>
        <span className="bg-green-900/60 text-green-300 text-xs font-display px-3 py-1 rounded-full">
          {data.grade} · {data.duration} min
        </span>
        <div className="ml-auto">
          <LanguageToggle lang={lang} onChange={setLang} />
        </div>
      </div>

      {/* Each section is its own card — fixes everything merging into one paragraph */}
      <div className="flex flex-col gap-3">
        {SECTIONS.map(({ key, label, icon: Icon }) => {
          const text = planSections[key];
          if (!text) return null;
          // "{Label}." is spoken before the section's own text — e.g.
          // "Concept." is 1 word — so the section's own content starts
          // after that many words within its segment.
          const labelWordCount = (`${label}.`.match(/\S+/g) || []).length;
          return (
            <div key={key} className="bg-board/60 rounded-xl p-4 flex gap-3" aria-live="polite">
              <div className="w-9 h-9 rounded-lg bg-green-900/60 flex items-center justify-center shrink-0">
                <Icon size={17} className="text-green-400" aria-hidden="true" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-green-400 font-display font-semibold text-xs uppercase tracking-wider mb-1">
                  {label}
                </p>
                <p className="text-chalk font-body text-base leading-relaxed whitespace-pre-line">
                  <HighlightedText
                    text={text}
                    currentSpeechText={currentSpeechText === fullPlanText ? currentSpeechText : null}
                    currentWordIndex={currentWordIndex}
                    wordOffset={sectionWordOffsets[key]}
                    labelWordCount={labelWordCount}
                  />
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <button
        onClick={() => onSpeak && onSpeak(fullPlanText)}
        aria-label="Read lesson plan aloud"
        className="flex items-center gap-2 self-start bg-board-light hover:bg-green-900/40 border border-green-700 text-green-300 font-display font-semibold px-5 py-2.5 rounded-xl transition-all active:scale-95 text-sm"
      >
        <Volume2 size={16} aria-hidden="true" />
        Sunao (TTS)
      </button>
    </div>
  );
}
