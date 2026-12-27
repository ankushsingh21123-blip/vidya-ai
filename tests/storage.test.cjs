const test = require("node:test");
const assert = require("node:assert/strict");
const { loadResults, saveResult, studyStreak } = require("../.next/storage-tests/storage.js");

const record = date => ({ topic: "Sample", score: 4, total: 5, date });
const key = "vidyaai-quiz-results";
const store = new Map();

test.beforeEach(() => {
  store.clear();
  process.env.TZ = "Asia/Kolkata";
  global.window = {};
  Object.defineProperty(global, "localStorage", {
    configurable: true,
    value: { getItem: k => store.get(k) ?? null, setItem: (k, value) => store.set(k, value) },
  });
});

test("midnight in India separates two study days, even on the same UTC date", () => {
  saveResult(record("2026-04-01T18:29:00Z"));
  saveResult(record("2026-04-01T18:31:00Z"));
  assert.equal(studyStreak(new Date("2026-04-02T12:00:00+05:30")), 2);
});

test("duplicates, future days and a stale marker do not inflate the streak", () => {
  store.set("vidyaai-last-study-date", "2026-12-25");
  store.set(key, JSON.stringify(["05", "05", "04", "02", "22"].map(d => record("2026-07-" + d + "T12:00:00Z"))));
  assert.equal(studyStreak(new Date("2026-07-06T12:00:00Z")), 2);
  assert.equal(studyStreak(new Date("2026-07-07T12:00:00Z")), 0);
});

test("local days stay consecutive across a daylight saving change", () => {
  process.env.TZ = "America/Los_Angeles";
  store.set(key, JSON.stringify(["07", "08", "09"].map(d => record("2026-03-" + d + "T12:00:00-07:00"))));
  assert.equal(studyStreak(new Date("2026-03-09T13:00:00-07:00")), 3);
});

test("invalid rows do not crash the dashboard or poison averages", () => {
  const valid = record("2026-04-01T18:29:00Z");
  store.set(key, JSON.stringify([null, valid, record("invalid"), { ...valid, total: 0 }, { ...valid, score: 8 }]));
  assert.deepEqual(loadResults(), [valid]);
  store.set(key, "{}");
  assert.deepEqual(loadResults(), []);
});

test("blocked storage leaves the score visible and reports an unsaved result", () => {
  Object.defineProperty(global, "localStorage", {
    configurable: true,
    get() { throw Error("storage disabled"); },
  });
  assert.deepEqual(loadResults(), []);
  assert.equal(studyStreak(), 0);
  assert.equal(saveResult(record("2026-04-01T18:29:00Z")), null);
});
