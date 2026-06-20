import { useState, useEffect } from "react";
import { Lightbulb, Eye, BookOpen, Trophy, ImageOff, Volume2, Square } from "lucide-react";
import MermaidDiagram from "./MermaidDiagram";
import LanguageToggle from "./LanguageToggle";
import HighlightedText from "./HighlightedText";
import { formatTopicForDisplay } from "../utils/format";

export default function ConceptDisplay({
  data,
  isLoading,
  onStartQuiz,
  onRegenerateDiagram,
  diagramRegenerating,
  currentWordIndex,
  currentSpeechText,
  onSpeak,
  isSpeaking,
  onStopSpeaking,
}) {
  const [lang, setLang] = useState("hinglish");

  // Reset to Hinglish whenever a new explanation arrives, so the default
  // view always matches the assignment's primary requirement.
  useEffect(() => {
    if (data) setLang("hinglish");
  }, [data?.topic]);

  if (isLoading) {
    return (
      <div className="card-board animate-pulse-soft flex flex-col gap-4 min-h-48 justify-center items-center" role="status" aria-live="polite">
        <div className="w-8 h-8 border-4 border-saffron-400 border-t-transparent rounded-full animate-spin" aria-hidden="true" />
        <p className="text-green-400 font-display">AI soch raha hai...</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="card-board flex flex-col items-center justify-center min-h-48 text-center gap-3 border-dashed border-2 border-green-800">
        <BookOpen size={36} className="text-green-700" aria-hidden="true" />
        <p className="text-green-600 font-display text-lg">
          Koi topic bolo ya type karo
        </p>
        <p className="text-green-800 text-sm">
          Example: "Explain photosynthesis" or "Water cycle kya hai"
        </p>
      </div>
    );
  }

  const text = lang === "hinglish" ? data.hinglish : data.english;
  const fallbackText = text || data.hinglish || data.english || "";

  return (
    <div className="card-board animate-slide-up flex flex-col gap-5">
      {/* Topic Header */}
      <div className="flex items-center gap-3">
        <div className="w-2 h-10 bg-saffron-500 rounded-full" aria-hidden="true" />
        <div>
          <p className="text-green-400 font-display text-xs uppercase tracking-widest">Topic</p>
          <h2 className="text-chalk font-display font-bold text-2xl leading-tight">
            {formatTopicForDisplay(data.topic)}
          </h2>
        </div>
        <span className="bg-green-900/60 text-green-300 text-xs font-display px-3 py-1 rounded-full">
          {data.grade}
        </span>
        <div className="ml-auto flex items-center gap-3">
          {isSpeaking ? (
            <button
              onClick={onStopSpeaking}
              aria-label="Stop reading aloud"
              className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-display text-xs font-semibold px-3 py-1.5 rounded-lg transition-all active:scale-95"
            >
              <Square size={12} className="fill-white" aria-hidden="true" />
              Stop
            </button>
          ) : (
            onSpeak && (
              <button
                onClick={() => onSpeak(data.hinglish || data.english)}
                aria-label="Read explanation aloud again"
                className="flex items-center gap-1.5 bg-board-light hover:bg-green-900/40 border border-green-700 text-green-300 font-display text-xs font-semibold px-3 py-1.5 rounded-lg transition-all active:scale-95"
              >
                <Volume2 size={13} aria-hidden="true" />
                Sunao
              </button>
            )
          )}
          <LanguageToggle lang={lang} onChange={setLang} />
        </div>
      </div>

      {/* Explanation — words highlight in sync with TTS playback (best-effort:
          depends on the browser firing the boundary event for hi-IN voices) */}
      <div className="bg-board/60 rounded-xl p-5" aria-live="polite">
        <p className="text-chalk font-body text-xl leading-relaxed">
          <HighlightedText text={fallbackText} currentSpeechText={currentSpeechText} currentWordIndex={currentWordIndex} />
        </p>
      </div>

      {/* Mermaid Diagram — real rendered diagram, with graceful fallback if generation failed */}
      {data.diagram || diagramRegenerating ? (
        <MermaidDiagram
          chart={data.diagram}
          title="Smart Board Diagram"
          onRegenerate={onRegenerateDiagram}
          regenerating={diagramRegenerating}
        />
      ) : (
        <div className="flex items-center justify-between gap-3 bg-board/40 rounded-xl p-4 border border-dashed border-green-900">
          <div className="flex items-center gap-2 text-green-700">
            <ImageOff size={16} aria-hidden="true" />
            <p className="font-body text-sm">Is topic ke liye diagram nahi bana.</p>
          </div>
          {onRegenerateDiagram && (
            <button
              onClick={onRegenerateDiagram}
              className="shrink-0 bg-board-light hover:bg-green-900/40 border border-green-700 text-green-300 font-display text-xs font-semibold px-3 py-1.5 rounded-lg transition-all active:scale-95"
            >
              Diagram Banao
            </button>
          )}
        </div>
      )}

      {/* Visual Tip — kept as a fallback / teacher's drawing cue even when a diagram renders */}
      {data.visualTip && (
        <div className="flex gap-3 bg-saffron-500/10 border border-saffron-500/30 rounded-xl p-4">
          <Eye size={20} className="text-saffron-400 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="text-saffron-400 font-display font-semibold text-sm uppercase tracking-wider mb-1">
              Visual Tip
            </p>
            <p className="text-saffron-100 font-body text-sm">{data.visualTip}</p>
          </div>
        </div>
      )}

      {/* Interactive follow-up — Lesson Flow Engine */}
      <div className="flex items-center gap-3 bg-board/40 rounded-xl p-4 border border-green-900/50">
        <Lightbulb size={18} className="text-green-500 shrink-0" aria-hidden="true" />
        <p className="text-green-400 font-display text-sm flex-1">
          Ready for a quick quiz on this?
        </p>
        <button
          onClick={() => onStartQuiz && onStartQuiz(data.topic)}
          className="flex items-center gap-2 bg-saffron-500 hover:bg-saffron-600 text-white font-display font-semibold px-4 py-2 rounded-xl transition-all active:scale-95 text-sm shrink-0"
        >
          <Trophy size={14} aria-hidden="true" />
          Quiz Shuru Karo
        </button>
      </div>
    </div>
  );
}
