// Shared pill switcher used by ConceptDisplay, QuizDisplay, and LessonPlan
// to flip between Hinglish and English renderings of the same AI response.
export default function LanguageToggle({ lang, onChange }) {
  return (
    <div className="inline-flex bg-board rounded-lg border border-green-800 p-0.5 shrink-0" role="group" aria-label="Choose language">
      {["hinglish", "english"].map((l) => (
        <button
          key={l}
          onClick={() => onChange(l)}
          aria-pressed={lang === l}
          className={`px-3 py-1.5 rounded-md font-display text-xs font-semibold transition-all ${
            lang === l
              ? "bg-saffron-500 text-white"
              : "text-green-500 hover:text-green-300"
          }`}
        >
          {l === "hinglish" ? "Hinglish" : "English"}
        </button>
      ))}
    </div>
  );
}
