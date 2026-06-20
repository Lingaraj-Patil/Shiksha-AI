// Renders `text`, wrapping the word currently being spoken (by index) in a
// highlight span. Two modes:
//
// 1. Exact mode (default): activates only when `currentSpeechText` exactly
//    equals `text` — used when the displayed text and spoken text are the
//    same string (e.g. ConceptDisplay's explanation).
//
// 2. Offset mode (pass `wordOffset` + `segmentWordCount`): used when this
//    component shows a SUBSET of a larger combined spoken string (e.g. one
//    lesson-plan section card, while TTS reads all sections as one
//    continuous string with labels prepended). `wordOffset` is this
//    segment's starting word index within the full spoken text;
//    `segmentWordCount` is how many words this segment's OWN spoken form
//    contains (including any label prefix that isn't shown in `text`, so
//    the caller must account for that when computing the local index).
//
// Splitting must match the same \S+ regex useSpeech used internally so word
// indices line up exactly between the two.
export default function HighlightedText({
  text,
  currentSpeechText,
  currentWordIndex,
  className = "",
  wordOffset,
  labelWordCount = 0,
}) {
  if (!text) return null;

  const hasWordIndex = currentWordIndex !== null && currentWordIndex !== undefined;
  const isOffsetMode = typeof wordOffset === "number";

  let isActive;
  let localWordIndex;

  if (isOffsetMode) {
    // Active if the global word index falls within this segment's range.
    // labelWordCount accounts for words spoken before `text` itself starts
    // (e.g. "Concept." counts as 1 word before the section's own content).
    const tokens = text.split(/(\s+)/);
    const ownWordCount = tokens.filter((t) => t && !/^\s+$/.test(t)).length;
    const rangeStart = wordOffset + labelWordCount;
    const rangeEnd = rangeStart + ownWordCount;
    isActive = hasWordIndex && currentSpeechText != null && currentWordIndex >= rangeStart && currentWordIndex < rangeEnd;
    localWordIndex = currentWordIndex - rangeStart;
  } else {
    isActive = currentSpeechText === text && hasWordIndex;
    localWordIndex = currentWordIndex;
  }

  if (!isActive) {
    return <span className={className}>{text}</span>;
  }

  const tokens = text.split(/(\s+)/);
  let wordCounter = -1;

  return (
    <span className={className}>
      {tokens.map((token, i) => {
        if (/^\s+$/.test(token) || token === "") return token;
        wordCounter += 1;
        const isCurrent = wordCounter === localWordIndex;
        return (
          <span
            key={i}
            className={isCurrent ? "bg-saffron-500 text-board rounded px-0.5 transition-colors" : ""}
          >
            {token}
          </span>
        );
      })}
    </span>
  );
}
