import { useEffect, useState } from "react";
import { Mic, BookOpen, Trophy, FileText, ArrowRight } from "lucide-react";

const FEATURES = [
  {
    icon: BookOpen,
    title: "Concept Simplification",
    desc: "Bolo ek topic, AI samjhaye Hinglish mein — diagram ke saath.",
  },
  {
    icon: Trophy,
    title: "Voice-Triggered Quiz",
    desc: "\"Quiz shuru karo\" bolo, turant MCQs ban jaate hain.",
  },
  {
    icon: FileText,
    title: "Lesson Plan Generator",
    desc: "Pura 10-minute lesson plan, ek hi command mein.",
  },
];

export default function Landing({ onEnter }) {
  const [orbActive, setOrbActive] = useState(false);
  const [greeting, setGreeting] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setGreeting(true), 600);
    return () => clearTimeout(t);
  }, []);

  function handleOrbClick() {
    setOrbActive(true);
    setTimeout(() => onEnter(), 700);
  }

  return (
    <div className="min-h-screen bg-board flex flex-col items-center justify-center px-6 py-16 relative overflow-hidden font-body">
      {/* Ambient background glow — chalk-dust style, not a generic mesh gradient */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(ellipse 60% 50% at 50% 35%, rgba(245,124,0,0.16), transparent 70%)",
        }}
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 pointer-events-none opacity-40"
        style={{
          backgroundImage:
            "radial-gradient(circle at 20% 80%, rgba(99,153,34,0.12), transparent 50%), radial-gradient(circle at 85% 15%, rgba(245,124,0,0.10), transparent 45%)",
        }}
        aria-hidden="true"
      />

      {/* Eyebrow */}
      <p className="relative z-10 text-green-500 font-display text-xs uppercase tracking-[0.2em] mb-4 animate-fade-in">
        Haryana Government Schools
      </p>

      {/* Headline */}
      <h1 className="relative z-10 text-chalk font-display font-bold text-4xl sm:text-5xl text-center leading-tight mb-3 animate-fade-in">
        Bolo, aur classroom
        <br />
        <span className="text-saffron-400">khud sikhaye</span>
      </h1>
      <p className="relative z-10 text-green-400 font-body text-base text-center max-w-md mb-12 animate-fade-in">
        Shiksha AI — voice se chalne wala smart board co-pilot.
        Hinglish mein samjhao, quiz banao, lesson plan likho.
      </p>

      {/* The Orb — signature element, classroom chalk + voice glow */}
      <div className="relative z-10 mb-6">
        {greeting && !orbActive && (
          <div className="absolute -top-3 right-0 translate-x-[60%] bg-chalk text-ink font-display font-semibold text-sm px-4 py-1.5 rounded-2xl rounded-br-none shadow-lg animate-slide-up">
            Namaste, Teacher ji!
          </div>
        )}

        <button
          onClick={handleOrbClick}
          aria-label="Shiksha AI shuru karo — tap to enter the app"
          className="relative w-48 h-48 sm:w-56 sm:h-56 rounded-full grid place-items-center transition-transform duration-300 active:scale-95 group"
          style={{
            background:
              "radial-gradient(circle at 35% 30%, rgba(255,180,90,0.95), rgba(245,124,0,0.55) 45%, rgba(26,46,26,0.9) 80%)",
            boxShadow: orbActive
              ? "0 0 120px 40px rgba(245,124,0,0.55)"
              : "0 0 60px 12px rgba(245,124,0,0.25)",
            transition: "box-shadow 0.6s ease, transform 0.3s ease",
          }}
        >
          {/* Inner ring layers for depth — chalk-circle motif rather than a generic sphere */}
          <span
            className="absolute inset-3 rounded-full border-2 border-chalk/20 animate-pulse-soft"
            aria-hidden="true"
          />
          <span
            className="absolute inset-8 rounded-full border border-saffron-100/30"
            aria-hidden="true"
          />

          <Mic
            size={42}
            className={`relative text-white drop-shadow-lg transition-transform duration-300 ${orbActive ? "scale-110" : "group-hover:scale-105"}`}
            aria-hidden="true"
          />
        </button>
      </div>

      <button
        onClick={handleOrbClick}
        className="relative z-10 flex items-center gap-2 bg-saffron-500 hover:bg-saffron-600 text-white font-display font-semibold px-7 py-3.5 rounded-2xl transition-all active:scale-95 text-base shadow-lg shadow-saffron-500/20 mb-16"
      >
        Shiksha AI Shuru Karo
        <ArrowRight size={18} aria-hidden="true" />
      </button>

      {/* Feature chips — encode what the app actually does, not generic stats */}
      <div className="relative z-10 grid sm:grid-cols-3 gap-4 max-w-3xl w-full">
        {FEATURES.map(({ icon: Icon, title, desc }) => (
          <div
            key={title}
            className="bg-board-light/80 border border-green-900/50 rounded-2xl p-5 flex flex-col gap-3 backdrop-blur-sm"
          >
            <div className="w-10 h-10 rounded-xl bg-saffron-500/15 flex items-center justify-center">
              <Icon size={20} className="text-saffron-400" aria-hidden="true" />
            </div>
            <h3 className="text-chalk font-display font-semibold text-sm">{title}</h3>
            <p className="text-green-500 font-body text-xs leading-relaxed">{desc}</p>
          </div>
        ))}
      </div>

      <p className="relative z-10 text-green-800 font-display text-xs mt-12">
        Smart Board · Voice-First · Hinglish
      </p>
    </div>
  );
}
