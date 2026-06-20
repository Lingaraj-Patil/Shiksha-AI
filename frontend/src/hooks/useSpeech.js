import { useState, useEffect, useRef, useCallback } from "react";

export function useSpeech() {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [supported, setSupported] = useState(true);
  const [permissionDenied, setPermissionDenied] = useState(false);
  // Index of the word currently being spoken, within whatever text is
  // active right now (null when not speaking or no boundary info available
  // — some hi-IN voices/OSes don't fire the boundary event at all, so this
  // is best-effort highlighting, not guaranteed).
  const [currentWordIndex, setCurrentWordIndex] = useState(null);
  // The exact text string currently being spoken — lets a component split
  // it into words the same way speakOne did, and highlight by index.
  const [currentSpeechText, setCurrentSpeechText] = useState(null);

  const recognitionRef = useRef(null);
  const synthRef = useRef(window.speechSynthesis);
  const voicesRef = useRef([]);
  // Incrementing token identifies the "current" speak sequence. Any
  // in-flight chained callback checks this before advancing — if the user
  // hit stop (or a new sequence started), the token has moved on and the
  // stale callback does nothing. This is necessary because cancel() does
  // NOT reliably fire onend across browsers (Safari fires onerror instead,
  // Chrome is inconsistent for long utterances) — without this guard, a
  // canceled multi-step readout could still try to speak "the next question."
  const speechTokenRef = useRef(0);

  // Cache voices once they load (fixes Chrome async race condition)
  useEffect(() => {
    function loadVoices() {
      voicesRef.current = window.speechSynthesis.getVoices();
    }
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => { window.speechSynthesis.onvoiceschanged = null; };
  }, []);

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSupported(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = "en-IN"; // Indian English locale: keeps English command words
    // ("quiz", "explain", "lesson plan") in Latin script for reliable keyword
    // matching, while still picking up common Hindi words phonetically.
    // hi-IN was tried first but transcribes English loanwords into Devanagari
    // or phonetic spellings, silently breaking command detection.
    recognition.maxAlternatives = 1;

    recognition.onresult = (e) => {
      const text = e.results[0][0].transcript;
      setTranscript(text);
    };

    recognition.onend = () => setIsListening(false);

    recognition.onerror = (e) => {
      console.error("Speech recognition error:", e.error);
      setIsListening(false);
      if (e.error === "not-allowed" || e.error === "permission-denied") {
        setPermissionDenied(true);
      }
    };

    recognitionRef.current = recognition;
  }, []);

  const startListening = useCallback(() => {
    if (!recognitionRef.current) return;
    setTranscript("");
    setPermissionDenied(false);
    setIsListening(true);
    try {
      recognitionRef.current.start();
    } catch (e) {
      // Already started guard
      setIsListening(false);
    }
  }, []);

  const stopListening = useCallback(() => {
    if (!recognitionRef.current) return;
    recognitionRef.current.stop();
    setIsListening(false);
  }, []);

  function speakOne(text, onEnd, onErr) {
    const synth = synthRef.current;
    if (!synth || !text) {
      if (onEnd) onEnd();
      return null;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "hi-IN";
    utterance.rate = 0.9;
    utterance.pitch = 1;
    utterance.volume = 1;

    const voices = voicesRef.current;
    const hindiVoice = voices.find(
      (v) => v.lang.startsWith("hi") || v.name.toLowerCase().includes("hindi")
    );
    if (hindiVoice) utterance.voice = hindiVoice;

    // Precompute each word's starting character offset once, so the
    // boundary event (which only gives a raw charIndex) can be mapped to
    // "which word is this" with a simple lookup instead of re-scanning the
    // string on every event.
    const wordStarts = [];
    const wordRe = /\S+/g;
    let m;
    while ((m = wordRe.exec(text)) !== null) {
      wordStarts.push(m.index);
    }

    utterance.onstart = () => {
      setIsSpeaking(true);
      setCurrentSpeechText(text);
      setCurrentWordIndex(wordStarts.length > 0 ? 0 : null);
    };

    // Not all voices/platforms fire this — hi-IN support varies by OS.
    // When it does fire, charIndex tells us which word just started.
    utterance.onboundary = (e) => {
      if (e.name && e.name !== "word") return; // ignore sentence boundaries
      let idx = wordStarts.findIndex((start, i) => {
        const next = wordStarts[i + 1] ?? Infinity;
        return e.charIndex >= start && e.charIndex < next;
      });
      if (idx === -1) idx = 0;
      setCurrentWordIndex(idx);
    };

    utterance.onend = () => {
      setCurrentWordIndex(null);
      setCurrentSpeechText(null);
      if (onEnd) onEnd();
    };
    utterance.onerror = (e) => {
      setCurrentWordIndex(null);
      setCurrentSpeechText(null);
      // "canceled"/"interrupted" errors are expected when we stop on
      // purpose — only treat anything else as a real failure.
      if (onErr) onErr(e);
    };

    synth.speak(utterance);
    return utterance;
  }

  // Speaks a single string — used for one-off announcements (explanation,
  // quiz-ready confirmation, lesson-plan confirmation, etc).
  const speak = useCallback((text, onEnd) => {
    const synth = synthRef.current;
    if (!synth) return;

    speechTokenRef.current += 1; // invalidate any in-flight sequence
    synth.cancel();

    speakOne(
      text,
      () => { setIsSpeaking(false); if (onEnd) onEnd(); },
      () => setIsSpeaking(false)
    );
  }, []);

  // Speaks an array of strings back-to-back, waiting for each to finish
  // before starting the next (proper queued reading, not all at once).
  // Used for reading every quiz question + its options aloud in order.
  const speakSequence = useCallback((texts, { onStepStart, onComplete } = {}) => {
    const synth = synthRef.current;
    if (!synth || !texts || texts.length === 0) {
      if (onComplete) onComplete();
      return;
    }

    speechTokenRef.current += 1;
    const myToken = speechTokenRef.current;
    synth.cancel();

    let i = 0;
    function speakNext() {
      // Token changed (stop pressed, or a newer sequence/speak call
      // started) — abandon this chain instead of continuing to talk.
      if (speechTokenRef.current !== myToken) return;

      if (i >= texts.length) {
        setIsSpeaking(false);
        if (onComplete) onComplete();
        return;
      }

      const idx = i;
      i += 1;
      if (onStepStart) onStepStart(idx);

      speakOne(
        texts[idx],
        () => speakNext(),
        () => {
          // On error mid-sequence (including "canceled"), stop advancing
          // rather than risk speaking out of order or looping.
          if (speechTokenRef.current === myToken) setIsSpeaking(false);
        }
      );
    }

    speakNext();
  }, []);

  const stopSpeaking = useCallback(() => {
    speechTokenRef.current += 1; // abandon any in-flight sequence
    synthRef.current.cancel();
    setIsSpeaking(false);
    setCurrentWordIndex(null);
    setCurrentSpeechText(null);
  }, []);

  return {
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
    setTranscript,
  };
}
