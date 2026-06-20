// Small words that shouldn't be capitalized when title-casing a topic for
// display (e.g. "Laws Of Motion" should read "Laws of Motion"), unless they
// happen to be the very first word.
const TITLE_CASE_MINOR_WORDS = new Set(["of", "the", "a", "an", "and", "in", "on", "for", "to"]);

// Formats a raw extracted voice/text topic into a clean display headline.
// Voice command extraction can occasionally leave trailing noise words
// through (e.g. "photosynthesis work" instead of just "photosynthesis") —
// this doesn't try to fix that (that's extractTopic's job in App.jsx), it
// only handles capitalization so whatever topic string arrives reads like
// a proper headline instead of a raw lowercase transcript fragment.
export function formatTopicForDisplay(topic) {
  if (!topic) return "";
  return topic
    .trim()
    .split(/\s+/)
    .map((word, i) => {
      const lower = word.toLowerCase();
      if (i > 0 && TITLE_CASE_MINOR_WORDS.has(lower)) return lower;
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(" ");
}
