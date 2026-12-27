// lib/storage.ts
// Tiny localStorage helpers for quiz results and study stats.
// Runs only in the browser ("use client" components import this).

export type QuizResult = {
  topic: string;
  score: number;
  total: number;
  date: string; // ISO date string
};

const QUIZ_KEY = "vidyaai-quiz-results";

function validResult(value: unknown): value is QuizResult {
  if (!value || typeof value !== "object") return false;
  const row = value as Partial<QuizResult>;
  return typeof row.topic === "string" && row.topic.trim().length > 0 &&
    typeof row.date === "string" && Number.isFinite(Date.parse(row.date)) &&
    typeof row.total === "number" && Number.isSafeInteger(row.total) && row.total > 0 &&
    typeof row.score === "number" && Number.isSafeInteger(row.score) &&
    row.score >= 0 && row.score <= row.total;
}

export function loadResults(): QuizResult[] {
  if (typeof window === "undefined") return [];
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(QUIZ_KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter(validResult) : [];
  } catch {
    return [];
  }
}

export function saveResult(result: QuizResult): QuizResult[] | null {
  if (!validResult(result) || typeof window === "undefined") return null;
  try {
    const all = [...loadResults(), result];
    localStorage.setItem(QUIZ_KEY, JSON.stringify(all));
    return all;
  } catch {
    return null;
  }
}

// Convert local calendar fields into day numbers. Consecutive calendar days
// may be 23 or 25 hours apart where clocks change.
function dayNumber(date: Date): number {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
}

export function studyStreak(today = new Date(), results = loadResults()): number {
  const dates = new Set(results.map((row) => dayNumber(new Date(row.date))));
  const now = dayNumber(today);
  const end = dates.has(now) ? now : now - 1;
  let streak = 0;
  while (dates.has(end - streak)) streak++;
  return streak;
}
