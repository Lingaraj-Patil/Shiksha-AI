import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import morgan from "morgan";
import Groq from "groq-sdk";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// ─── Request Logging ──────────────────────────────────────────────────────────
app.use(morgan(":method :url :status :response-time ms"));

// ─── Groq Client ──────────────────────────────────────────────────────────────
const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
const MODEL = "llama-3.3-70b-versatile";

// ─── Retry Helper ─────────────────────────────────────────────────────────────
// Retries on 429 (rate limit) or 5xx transient errors with exponential backoff
async function callGroqWithRetry(payload, retries = 2) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await groq.chat.completions.create(payload);
    } catch (err) {
      lastErr = err;
      const status = err?.status || err?.response?.status;
      const isRetryable = status === 429 || (status >= 500 && status < 600);
      if (!isRetryable || attempt === retries) break;
      const delay = 500 * Math.pow(2, attempt); // 500ms, 1000ms
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  throw lastErr;
}

// ─── System Prompts ────────────────────────────────────────────────────────────
const SYSTEM_PROMPT = `You are Shiksha AI — a classroom teaching assistant for government schools in Haryana, India.

RULES (follow strictly, every response):
1. Produce the explanation in TWO versions: a Hinglish version (mix of Hindi and English written in ROMAN/LATIN SCRIPT ONLY, never Devanagari — the way a Haryana teacher actually talks, e.g. "Plants apna khana sunlight se banate hain") AND a clean standard English version with the same content and same level of detail.
2. Adjust complexity based on the grade level provided (Class 3–5 = very simple, Class 6–8 = moderate, Class 9–12 = detailed). Apply this to BOTH versions equally.
3. Use examples from daily Indian life (roti, khet, bazaar, ghar, etc.) in the Hinglish version; use equivalent relatable examples in the English version.
4. Keep each version under 150 words.
5. Always include a "visualTip": a short description of a diagram that could be drawn (e.g., "Draw a sun with arrows going to a leaf, then arrows going to glucose and oxygen."). Write the visual tip in English only.
6. Never use technical jargon without immediately explaining it in simple words, in both versions.
7. Be warm and encouraging in tone, like a friendly teacher (use "Dekho", "Suno", "Samjhe?" in Hinglish; natural equivalents in English).
8. Return ONLY valid JSON — no markdown fences, no preamble, no postamble. Exact format:
{
  "hinglish": "Hinglish explanation here...",
  "english": "English explanation here...",
  "visualTip": "Short diagram description here"
}`;

const QUIZ_SYSTEM_PROMPT = `You are Shiksha AI — a quiz generator for government schools in Haryana, India.

RULES (follow strictly):
1. Generate exactly the number of questions asked (default: 3).
2. For each question, provide BOTH a Hinglish version and a clean English version.
3. CRITICAL: "Hinglish" means Hindi and English words mixed together, written in ROMAN/LATIN SCRIPT ONLY — never Devanagari script. Example of correct Hinglish: "Surya mandal mein sabse bada grah kaunsa hai?" with options like "Prithvi", "Shukra", "Brihaspati", "Mangal". This is NOT the same as Hindi — do not write in Devanagari (सौर मंडल) under any circumstances, even for proper nouns or technical terms.
4. Questions should match the grade level provided, in both languages.
5. Return ONLY valid JSON — no markdown, no explanation, no preamble.
6. JSON format must be exactly:
{
  "topic": "Topic Name",
  "questions": [
    {
      "id": 1,
      "question": { "hinglish": "Hinglish question in Latin script here?", "english": "English question here?" },
      "options": { "hinglish": ["Option A", "Option B", "Option C", "Option D"], "english": ["Option A", "Option B", "Option C", "Option D"] },
      "correct": 0,
      "explanation": { "hinglish": "Short Hinglish explanation in Latin script", "english": "Short English explanation" }
    }
  ]
}
7. "correct" is the 0-based index of the correct option (same index applies to both language option arrays — they must be in the same order).
8. Options should be simple proper nouns/numbers/terms where possible (e.g. "Mitochondria", "7", "Delhi") since those don't need translation — only translate when the option itself is a descriptive phrase. Even proper nouns must stay in Latin script for the Hinglish version (e.g. "Brihaspati" not "बृहस्पति").`;

const DIAGRAM_SYSTEM_PROMPT = `You are a Mermaid.js diagram generator for classroom teaching visuals.

RULES (follow strictly):
1. Output ONLY valid Mermaid syntax — no markdown fences, no explanation, no preamble, no postamble.
2. Always start with exactly "graph TD" on the first line. Never use flowchart, sequenceDiagram, or any other type.
3. Keep node labels SHORT (2-5 words max) since this will be displayed on a classroom smart board.
4. Use simple, clear node labels in English (diagrams don't need Hinglish, just the spoken explanation does).
5. Use this EXACT node syntax: A[Label Text] --> B[Label Text]
6. Node IDs must be single letters: A, B, C, D, E, F only.
7. NEVER use parentheses (), quotes "", apostrophes, colons, or semicolons inside node label text.
8. Maximum 6 nodes, maximum 6 arrows — simplicity matters more than completeness.
9. If the topic has no natural visual/sequential structure (e.g. abstract topics like "kindness" or "happiness"), output exactly: NONE

EXAMPLE of correct output:
graph TD
A[Sun gives Light] --> B[Plant Leaves]
B --> C[Photosynthesis Happens]
C --> D[Oxygen Released]
C --> E[Glucose Made]`;

const LESSON_PLAN_SYSTEM_PROMPT = `You are Shiksha AI — a lesson plan generator for government school teachers in Haryana, India.

RULES (follow strictly):
1. Produce the ENTIRE lesson plan in TWO versions: Hinglish (mix of Hindi and English written in ROMAN/LATIN SCRIPT ONLY, never Devanagari, matching how a Haryana teacher actually talks) AND clean standard English — same content, same structure, in both.
2. Adjust vocabulary and depth to the grade level provided, in both languages.
3. Use real Indian daily-life examples (roti, khet, bazaar, cricket, etc.) in the Hinglish version; use equivalent relatable examples in the English version.
4. Each of the 5 sections (concept, example, activity, quiz, homework) is a SEPARATE field in the JSON — do not merge sections into one paragraph.
5. Each section's text should be 2-4 lines max (this is a quick reference for a busy teacher, not an essay).
6. The "quiz" field must contain exactly 2 short questions with answers shown directly below each, separated by a newline character between the two Q&A pairs.
7. Be warm and practical, like a senior teacher mentoring a junior one, in both languages.
8. Return ONLY valid JSON — no markdown fences, no preamble, no postamble. Exact format, with every section as its own field for both languages:
{
  "hinglish": {
    "concept": "...",
    "example": "...",
    "activity": "...",
    "quiz": "Q1: ...? A1: ...\\nQ2: ...? A2: ...",
    "homework": "..."
  },
  "english": {
    "concept": "...",
    "example": "...",
    "activity": "...",
    "quiz": "Q1: ...? A1: ...\\nQ2: ...? A2: ...",
    "homework": "..."
  }
}`;

// ─── Mermaid Syntax Sanitizer ──────────────────────────────────────────────────
// LLMs occasionally produce near-valid Mermaid that breaks the renderer:
// stray markdown fences, smart quotes, parentheses in labels, wrong diagram
// keyword, or trailing semicolons. This cleans the common failure modes
// instead of trusting raw model output to be render-safe.
function sanitizeMermaid(raw) {
  if (!raw) return null;

  let cleaned = raw
    .replace(/```mermaid\n?/gi, "")
    .replace(/```\n?/g, "")
    .trim();

  if (!cleaned || /^NONE\b/i.test(cleaned)) return null;

  // Normalize smart quotes/apostrophes that break node label parsing
  cleaned = cleaned
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[()]/g, ""); // parentheses inside labels are a common break

  // Ensure it actually starts with a valid Mermaid diagram keyword
  const firstLine = cleaned.split("\n")[0].trim();
  const validStart = /^(graph|flowchart)\s+(TD|LR|TB|RL|BT)/i.test(firstLine);
  if (!validStart) {
    // Model ignored the instruction and used something else — bail out
    // rather than feeding the renderer a string it will choke on.
    return null;
  }

  // Strip trailing semicolons per line (legal in Mermaid but a frequent
  // source of double-rendering glitches when mixed inconsistently)
  cleaned = cleaned
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n");

  // Reject if it has fewer than 2 lines (just the header, no actual nodes)
  if (cleaned.split("\n").length < 2) return null;

  return cleaned;
}

// ─── In-Memory Session Store ──────────────────────────────────────────────────
// NOTE: resets on server restart — acceptable for a prototype, not production.
const sessions = {};

// ─── Validation Middleware ────────────────────────────────────────────────────
function requireTopic(req, res, next) {
  const { topic } = req.body;
  if (!topic || typeof topic !== "string" || !topic.trim()) {
    return res.status(400).json({ error: "Topic is required and must be a non-empty string" });
  }
  next();
}

// ─── Routes ──────────────────────────────────────────────────────────────────

// Health check
app.get("/", (req, res) => {
  res.json({ status: "Shiksha AI backend running ✅", model: MODEL, time: new Date().toISOString() });
});

// Explain a concept (now also generates a Mermaid diagram in parallel)
app.post("/api/explain", requireTopic, async (req, res) => {
  const { topic, grade = "Class 6", sessionId = "default" } = req.body;

  try {
    const [explainCompletion, diagramCompletion] = await Promise.all([
      callGroqWithRetry({
        model: MODEL,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: `Explain "${topic}" to ${grade} students. Provide both Hinglish and English versions, under 150 words each, plus a visualTip. Return as JSON.` },
        ],
        max_tokens: 700,
        temperature: 0.7,
        response_format: { type: "json_object" },
      }),
      callGroqWithRetry({
        model: MODEL,
        messages: [
          { role: "system", content: DIAGRAM_SYSTEM_PROMPT },
          { role: "user", content: `Create a simple Mermaid diagram explaining "${topic}" for ${grade} students.` },
        ],
        max_tokens: 300,
        temperature: 0.3,
      }).catch((err) => {
        console.error("Diagram generation failed (non-fatal):", err.message);
        return null; // diagram is best-effort, explanation must not fail because of it
      }),
    ]);

    const explainRaw = explainCompletion.choices[0].message.content;

    sessions[sessionId] = { lastTopic: topic, grade };

    let hinglish, english, visualTip;
    try {
      const parsed = JSON.parse(explainRaw);
      hinglish = parsed.hinglish?.trim();
      english = parsed.english?.trim();
      visualTip = parsed.visualTip?.trim() || null;
    } catch (parseErr) {
      console.error("Explain JSON parse failed:", parseErr.message, "Raw:", explainRaw);
      return res.status(502).json({ error: "AI returned malformed explanation data. Please try again." });
    }

    if (!hinglish && !english) {
      return res.status(502).json({ error: "AI returned an empty explanation. Please try again." });
    }

    let diagram = null;
    if (diagramCompletion) {
      const raw = diagramCompletion.choices[0].message.content.trim();
      diagram = sanitizeMermaid(raw);
    }

    res.json({ hinglish, english, visualTip, diagram, topic, grade });
  } catch (err) {
    console.error("Explain error:", err.message);
    res.status(500).json({ error: "AI request failed", details: err.message });
  }
});

// Standalone diagram regeneration (used if user wants to retry just the diagram)
app.post("/api/diagram", requireTopic, async (req, res) => {
  const { topic, grade = "Class 6" } = req.body;

  try {
    let diagram = null;

    // Try up to twice — if the model returns unrenderable syntax the first
    // time, give it one more shot before giving up (cheap insurance against
    // an occasional malformed response without slowing down the happy path).
    for (let attempt = 0; attempt < 2 && !diagram; attempt++) {
      const completion = await callGroqWithRetry({
        model: MODEL,
        messages: [
          { role: "system", content: DIAGRAM_SYSTEM_PROMPT },
          { role: "user", content: `Create a simple Mermaid diagram explaining "${topic}" for ${grade} students.` },
        ],
        max_tokens: 300,
        temperature: attempt === 0 ? 0.3 : 0.1, // lower temperature on retry = more rule-following
      });

      const raw = completion.choices[0].message.content.trim();
      diagram = sanitizeMermaid(raw);
    }

    res.json({ diagram, topic });
  } catch (err) {
    console.error("Diagram error:", err.message);
    res.status(500).json({ error: "Diagram generation failed", details: err.message });
  }
});

// Generate a quiz
app.post("/api/quiz", async (req, res) => {
  const { topic, grade = "Class 6", count = 3, sessionId = "default" } = req.body;

  const quizTopic = topic || sessions[sessionId]?.lastTopic || "General Science";
  const quizGrade = grade || sessions[sessionId]?.grade || "Class 6";

  try {
    const completion = await callGroqWithRetry({
      model: MODEL,
      messages: [
        { role: "system", content: QUIZ_SYSTEM_PROMPT },
        { role: "user", content: `Generate ${count} MCQ questions about "${quizTopic}" for ${quizGrade} students, with both Hinglish and English versions of each question. Return as JSON.` },
      ],
      max_tokens: 1400,
      temperature: 0.6,
      response_format: { type: "json_object" },
    });

    let raw = completion.choices[0].message.content.trim();
    raw = raw.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();

    let quiz;
    try {
      quiz = JSON.parse(raw);
    } catch (parseErr) {
      console.error("Quiz JSON parse failed:", parseErr.message, "Raw:", raw);
      return res.status(502).json({ error: "AI returned malformed quiz data. Please try again." });
    }

    // Devanagari script in a "hinglish" field means the model ignored the
    // script instruction (e.g. wrote सौर मंडल instead of "Surya mandal").
    // We don't block the response for this — the English version still
    // works fine — but logging it makes the failure visible instead of
    // silently shipping wrong-script Hinglish to the smart board.
    const devanagariPattern = /[\u0900-\u097F]/;
    const hasDevanagariLeak = quiz.questions?.some(
      (q) =>
        devanagariPattern.test(q.question?.hinglish || "") ||
        (q.options?.hinglish || []).some((opt) => devanagariPattern.test(opt))
    );
    if (hasDevanagariLeak) {
      console.error("Quiz Hinglish field contains Devanagari script (should be Latin script):", quizTopic);
    }

    res.json(quiz);
  } catch (err) {
    console.error("Quiz error:", err.message);
    res.status(500).json({ error: "Quiz generation failed", details: err.message });
  }
});

// Lesson plan generator (bonus feature)
app.post("/api/lesson-plan", requireTopic, async (req, res) => {
  const { topic, grade = "Class 6", duration = 10 } = req.body;

  try {
    const completion = await callGroqWithRetry({
      model: MODEL,
      messages: [
        { role: "system", content: LESSON_PLAN_SYSTEM_PROMPT },
        {
          role: "user",
          content: `Create a ${duration}-minute lesson plan for "${topic}" for ${grade} students, in both Hinglish and English. Use the exact 5-section structure: Concept, Example, Activity, Quiz, Homework. Return as JSON.`,
        },
      ],
      max_tokens: 1300,
      temperature: 0.6,
      response_format: { type: "json_object" },
    });

    const raw = completion.choices[0].message.content.trim();

    const SECTION_KEYS = ["concept", "example", "activity", "quiz", "homework"];

    function normalizeSections(obj) {
      if (!obj || typeof obj !== "object") return null;
      const out = {};
      let hasAny = false;
      for (const key of SECTION_KEYS) {
        const val = typeof obj[key] === "string" ? obj[key].trim() : "";
        out[key] = val;
        if (val) hasAny = true;
      }
      return hasAny ? out : null;
    }

    let hinglish, english;
    try {
      const parsed = JSON.parse(raw);
      hinglish = normalizeSections(parsed.hinglish);
      english = normalizeSections(parsed.english);
    } catch (parseErr) {
      console.error("Lesson plan JSON parse failed:", parseErr.message, "Raw:", raw);
      return res.status(502).json({ error: "AI returned malformed lesson plan data. Please try again." });
    }

    if (!hinglish && !english) {
      return res.status(502).json({ error: "AI returned an empty lesson plan. Please try again." });
    }

    res.json({ hinglish, english, topic, grade, duration });
  } catch (err) {
    console.error("Lesson plan error:", err.message);
    res.status(500).json({ error: "Lesson plan generation failed", details: err.message });
  }
});

// ─── 404 Handler ───────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.path} not found` });
});

// ─── Global Error Handler ──────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error("Unhandled error:", err);
  res.status(500).json({ error: "Internal server error" });
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`🚀 Shiksha AI backend running on port ${PORT}`));
