import { Mic, MicOff, Square } from "lucide-react";

export default function MicButton({ isListening, isSpeaking, onStart, onStop, onStopSpeaking, disabled }) {
  if (isSpeaking) {
    return (
      <button
        onClick={onStopSpeaking}
        aria-label="AI is speaking. Tap to stop."
        className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-display font-semibold px-6 py-4 rounded-2xl transition-all duration-200 text-lg w-full justify-center"
      >
        <Square size={20} className="fill-white" aria-hidden="true" />
        Speaking... (tap to stop)
      </button>
    );
  }

  if (isListening) {
    return (
      <button
        onClick={onStop}
        aria-label="Listening. Tap to stop recording."
        className="flex items-center gap-2 bg-red-500 hover:bg-red-600 text-white font-display font-semibold px-6 py-4 rounded-2xl transition-all duration-200 text-lg mic-ring w-full justify-center"
      >
        <MicOff size={22} aria-hidden="true" />
        Sun raha hoon... (tap to stop)
      </button>
    );
  }

  return (
    <button
      onClick={onStart}
      disabled={disabled}
      aria-label="Start voice command"
      className="flex items-center gap-2 bg-saffron-500 hover:bg-saffron-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-display font-semibold px-6 py-4 rounded-2xl transition-all duration-200 active:scale-95 text-lg shadow-lg shadow-saffron-500/20 w-full justify-center"
    >
      <Mic size={22} aria-hidden="true" />
      Bolo... (Voice)
    </button>
  );
}
