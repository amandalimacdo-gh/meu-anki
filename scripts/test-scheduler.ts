import assert from "node:assert/strict";
import { DEFAULT_OPTIONS as O, schedule, previewLabels, reviewIntervals, type SchedCard } from "../lib/scheduler.ts";
import { dayNumber, dayStart } from "../lib/time.ts";

const now = new Date("2026-11-18T21:00:00Z");
const today = 20000;
const fresh: SchedCard = { state: 0, step: 0, dueAt: null, dueDay: null, interval: 0, ease: 250, reps: 0, lapses: 0 };
const nofuzz = { fuzz: false };
const mins = (c: SchedCard) => (c.dueAt!.getTime() - now.getTime()) / 60000;

// --- card novo ---
let c = schedule(fresh, 3, O, now, today, nofuzz);
assert.equal(c.state, 1); assert.equal(c.step, 1); assert.equal(mins(c), 10);
c = schedule(fresh, 1, O, now, today, nofuzz);
assert.equal(c.step, 0); assert.equal(mins(c), 1);
c = schedule(fresh, 2, O, now, today, nofuzz);
assert.equal(c.step, 0); assert.equal(mins(c), 6); // média de 1 e 10 (≈5,5 → 6)
c = schedule(fresh, 4, O, now, today, nofuzz);
assert.equal(c.state, 2); assert.equal(c.interval, 4); assert.equal(c.dueDay, today + 4); assert.equal(c.ease, 250);

// --- graduação: Bom, Bom ---
c = schedule(schedule(fresh, 3, O, now, today, nofuzz), 3, O, now, today, nofuzz);
assert.equal(c.state, 2); assert.equal(c.interval, 1); assert.equal(c.dueDay, today + 1);

// --- revisão ---
const rev: SchedCard = { state: 2, step: 0, dueAt: null, dueDay: today, interval: 10, ease: 250, reps: 5, lapses: 0 };
const iv = reviewIntervals(rev, O, today);
assert.deepEqual(iv, { hard: 12, good: 25, easy: 33 }); // 10*1.2 ; 10*2.5 ; 10*2.5*1.3=32.5→33
let r = schedule(rev, 3, O, now, today, nofuzz);
assert.equal(r.interval, 25); assert.equal(r.ease, 250);
r = schedule(rev, 2, O, now, today, nofuzz);
assert.equal(r.interval, 12); assert.equal(r.ease, 235);
r = schedule(rev, 4, O, now, today, nofuzz);
assert.equal(r.interval, 33); assert.equal(r.ease, 265);

// --- erro em revisão -> reaprendizado ---
r = schedule(rev, 1, O, now, today, nofuzz);
assert.equal(r.state, 3); assert.equal(r.lapses, 1); assert.equal(r.ease, 230); assert.equal(r.interval, 1);
assert.equal(mins(r), 10);
// reaprendizado: Bom -> volta para revisão com o intervalo reduzido
const back = schedule(r, 3, O, now, today, nofuzz);
assert.equal(back.state, 2); assert.equal(back.interval, 1); assert.equal(back.ease, 230);

// --- ease nunca abaixo de 130 ---
let low = { ...rev, ease: 135 };
low = schedule(low, 2, O, now, today, nofuzz);
assert.equal(low.ease, 130);

// --- atraso: revisar com atraso aumenta o intervalo ---
const late = reviewIntervals({ ...rev, dueDay: today - 10 }, O, today);
assert.ok(late.good > iv.good);

// --- ordem sempre crescente em intervalos pequenos ---
const tiny: SchedCard = { ...rev, interval: 1, ease: 130 };
const t = reviewIntervals(tiny, O, today);
assert.ok(t.hard < t.good && t.good < t.easy, JSON.stringify(t));

// --- fuzz dentro da faixa ---
for (let k = 0; k < 200; k++) {
  const f = schedule(rev, 3, O, now, today, { fuzz: true, rng: Math.random });
  assert.ok(f.interval >= 22 && f.interval <= 28, String(f.interval));
}

// --- rótulos ---
assert.deepEqual(previewLabels(fresh, O, now, today), ["1 min", "6 min", "10 min", "4 d"]);
console.log("rótulos revisão:", previewLabels(rev, O, now, today).join(" | "));

// --- dia lógico (vira às 4h em São Paulo) ---
const d1 = dayNumber(new Date("2026-11-18T06:59:00Z"), "America/Sao_Paulo"); // 03:59 local
const d2 = dayNumber(new Date("2026-11-18T07:01:00Z"), "America/Sao_Paulo"); // 04:01 local
assert.equal(d2, d1 + 1);
assert.equal(dayNumber(dayStart(d2, "America/Sao_Paulo"), "America/Sao_Paulo"), d2);

console.log("todos os testes passaram");
