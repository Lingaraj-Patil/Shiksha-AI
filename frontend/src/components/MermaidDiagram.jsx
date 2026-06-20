import { useEffect, useRef, useState } from "react";
import mermaid from "mermaid";
import { RotateCcw } from "lucide-react";

// Initialize mermaid once with dark theme matching our board colors
mermaid.initialize({
  startOnLoad: false,
  theme: "dark",
  themeVariables: {
    background: "#1a2e1a",
    primaryColor: "#f57c00",
    primaryTextColor: "#f5f0e8",
    primaryBorderColor: "#f57c00",
    lineColor: "#f5f0e8",
    secondaryColor: "#243524",
    tertiaryColor: "#2d4a2d",
    fontSize: "16px",
  },
  flowchart: { curve: "basis", htmlLabels: true },
  securityLevel: "loose",
});

let diagramCounter = 0;

export default function MermaidDiagram({ chart, title, onRegenerate, regenerating }) {
  const containerRef = useRef(null);
  const [error, setError] = useState(null);
  const [rendered, setRendered] = useState(false);

  useEffect(() => {
    if (!chart || !containerRef.current) {
      setRendered(false);
      setError(null);
      return;
    }

    setError(null);
    setRendered(false);

    const id = `mermaid-diagram-${++diagramCounter}`;
    let cancelled = false;

    mermaid
      .render(id, chart)
      .then(({ svg }) => {
        if (cancelled || !containerRef.current) return;
        containerRef.current.innerHTML = svg;
        const svgEl = containerRef.current.querySelector("svg");
        if (svgEl) {
          svgEl.style.maxWidth = "100%";
          svgEl.style.height = "auto";
        }
        setRendered(true);
      })
      .catch((err) => {
        if (cancelled) return;
        // Backend already sanitizes Mermaid syntax, but the renderer is the
        // final source of truth — if it still fails, show a friendly fallback
        // instead of a raw stack trace, and offer a one-tap regenerate.
        console.error("Mermaid render error:", err);
        setError("Diagram is renders mein dikkat aa rahi hai.");
      });

    return () => { cancelled = true; };
  }, [chart]);

  if (!chart && !regenerating) return null;

  return (
    <div className="flex flex-col gap-3">
      {title && (
        <p className="text-green-400 font-display text-xs uppercase tracking-widest">{title}</p>
      )}
      <div className="bg-board rounded-xl p-4 border border-green-800 overflow-x-auto min-h-[80px]">
        {regenerating ? (
          <div className="flex items-center gap-2 text-green-600 text-sm font-display py-2">
            <div className="w-4 h-4 border-2 border-green-600 border-t-transparent rounded-full animate-spin" />
            Diagram dobara ban raha hai...
          </div>
        ) : error ? (
          <div className="flex items-center justify-between gap-3">
            <p className="text-red-400 font-body text-sm">{error}</p>
            {onRegenerate && (
              <button
                onClick={onRegenerate}
                aria-label="Regenerate diagram"
                className="flex items-center gap-1.5 shrink-0 bg-board-light hover:bg-green-900/40 border border-green-700 text-green-300 font-display text-xs font-semibold px-3 py-1.5 rounded-lg transition-all active:scale-95"
              >
                <RotateCcw size={13} aria-hidden="true" />
                Dobara Try Karo
              </button>
            )}
          </div>
        ) : (
          <>
            <div
              ref={containerRef}
              aria-label={title || "Educational diagram"}
              role="img"
              className={`transition-opacity duration-300 ${rendered ? "opacity-100" : "opacity-0"}`}
            />
            {!rendered && (
              <div className="flex items-center gap-2 text-green-600 text-sm font-display">
                <div className="w-4 h-4 border-2 border-green-600 border-t-transparent rounded-full animate-spin" />
                Diagram ban raha hai...
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
