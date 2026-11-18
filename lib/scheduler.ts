// Agendador estilo Anki (SM-2 modificado, como o agendador "v3" sem FSRS).
// Funções puras: não tocam no banco, então rodam igual no servidor e no navegador.

export type Rating = 1 | 2 | 3 | 4; // 1 = Errei, 2 = Difícil, 3 = Bom, 4 = Fácil
export type CardState = 0 | 1 | 2 | 3; // 0 novo, 1 aprendendo, 2 revisão, 3 reaprendendo

export interface Options {
  learningSteps: number[]; // minutos
  lapseSteps: number[]; // minutos (reaprendizado após errar uma revisão)
  graduatingInterval: number; // dias
  easyInterval: number; // dias
  startingEase: number; // porcentagem (250 = 2,5x)
  easyBonus: number; // 1.3
  hardInterval: number; // 1.2
  intervalModifier: number; // 1.0
  newInterval: number; // fração do intervalo mantida ao errar (0 = volta pra 1 dia)
  minimumInterval: number; // dias
  maximumInterval: number; // dias
  leechThreshold: number; // nº de erros para marcar como "sanguessuga"
}

export const DEFAULT_OPTIONS: Options = {
  learningSteps: [1, 10],
  lapseSteps: [10],
  graduatingInterval: 1,
  easyInterval: 4,
  startingEase: 250,
  easyBonus: 1.3,
  hardInterval: 1.2,
  intervalModifier: 1.0,
  newInterval: 0,
  minimumInterval: 1,
  maximumInterval: 36500,
  leechThreshold: 8,
};

export interface SchedCard {
  state: CardState;
  step: number;
  dueAt: Date | null; // usado em aprendendo/reaprendendo
  dueDay: number | null; // usado em revisão (nº do dia lógico)
  interval: number; // dias
  ease: number; // porcentagem
  reps: number;
  lapses: number;
}

const MIN_EASE = 130;
const MINUTE = 60_000;

function addMinutes(now: Date, minutes: number): Date {
  return new Date(now.getTime() + minutes * MINUTE);
}

// Atraso do botão "Difícil" nas etapas de aprendizado.
function hardDelay(steps: number[], i: number): number {
  if (i === 0) {
    if (steps.length >= 2) return Math.round((steps[0] + steps[1]) / 2);
    return Math.min(Math.round(steps[0] * 1.5), steps[0] + 1440);
  }
  return steps[i];
}

// "Fuzz" do Anki: espalha um pouco os intervalos para os cards não ficarem todos no mesmo dia.
export function fuzzInterval(ivl: number, min: number, max: number, rng: () => number): number {
  if (ivl < 2.5) return ivl;
  const ranges: [number, number, number][] = [
    [2.0, 7.0, 0.15],
    [7.0, 20.0, 0.1],
    [20.0, Infinity, 0.05],
  ];
  let delta = 1.0;
  for (const [start, end, factor] of ranges) {
    delta += factor * Math.max(Math.min(ivl, end) - start, 0);
  }
  let lo = Math.round(ivl - delta);
  let hi = Math.round(ivl + delta);
  lo = Math.max(lo, min);
  hi = Math.min(hi, max);
  if (hi < lo) hi = lo;
  return Math.floor(rng() * (hi - lo + 1)) + lo;
}

interface ReviewIntervals {
  hard: number;
  good: number;
  easy: number;
}

// Intervalos (em dias) possíveis para um card em revisão, antes do fuzz.
export function reviewIntervals(card: SchedCard, o: Options, today: number): ReviewIntervals {
  const ivl = Math.max(card.interval, 1);
  const daysLate = Math.max(0, today - (card.dueDay ?? today));
  const mod = o.intervalModifier;
  const ease = card.ease / 100;
  const cap = (n: number) => Math.min(Math.max(Math.round(n), o.minimumInterval), o.maximumInterval);

  let hard = cap((ivl + daysLate / 4) * o.hardInterval * mod);
  if (o.hardInterval > 1) hard = Math.max(hard, Math.min(ivl + 1, o.maximumInterval));
  let good = cap((ivl + daysLate / 2) * ease * mod);
  good = Math.max(good, Math.min(hard + 1, o.maximumInterval));
  let easy = cap((ivl + daysLate) * ease * mod * o.easyBonus);
  easy = Math.max(easy, Math.min(good + 1, o.maximumInterval));
  return { hard, good, easy };
}

export interface ScheduleOptions {
  fuzz?: boolean;
  rng?: () => number;
}

export function schedule(
  card: SchedCard,
  rating: Rating,
  o: Options,
  now: Date,
  today: number,
  so: ScheduleOptions = {},
): SchedCard {
  const rng = so.rng ?? Math.random;
  const useFuzz = so.fuzz ?? true;
  const next: SchedCard = { ...card, reps: card.reps + 1 };

  // ---------- Novo / aprendendo / reaprendendo ----------
  if (card.state === 0 || card.state === 1 || card.state === 3) {
    const relearning = card.state === 3;
    const steps = relearning ? o.lapseSteps : o.learningSteps;
    const i = card.state === 0 ? 0 : Math.min(card.step, Math.max(steps.length - 1, 0));

    const graduate = (days: number): SchedCard => ({
      ...next,
      state: 2,
      step: 0,
      dueAt: null,
      interval: days,
      ease: relearning ? card.ease : o.startingEase,
      dueDay: today + days,
    });

    const stay = (stepIndex: number, delayMin: number, st: CardState): SchedCard => ({
      ...next,
      state: st,
      step: stepIndex,
      dueAt: addMinutes(now, delayMin),
      dueDay: null,
    });

    const learnState: CardState = relearning ? 3 : 1;

    if (steps.length === 0) {
      // sem etapas: gradua direto
      const days = relearning ? Math.max(card.interval, o.minimumInterval) : rating === 4 ? o.easyInterval : o.graduatingInterval;
      return graduate(days);
    }

    switch (rating) {
      case 1:
        return stay(0, steps[0], learnState);
      case 2:
        return stay(i, hardDelay(steps, i), learnState);
      case 3: {
        if (i + 1 < steps.length) return stay(i + 1, steps[i + 1], learnState);
        const days = relearning ? Math.max(card.interval, o.minimumInterval) : o.graduatingInterval;
        return graduate(days);
      }
      case 4: {
        const days = relearning
          ? Math.min(Math.max(card.interval, o.minimumInterval) + 1, o.maximumInterval)
          : o.easyInterval;
        return graduate(days);
      }
    }
  }

  // ---------- Revisão ----------
  const iv = reviewIntervals(card, o, today);
  const finish = (days: number, min: number, ease: number): SchedCard => {
    const d = useFuzz ? fuzzInterval(days, min, o.maximumInterval, rng) : days;
    return { ...next, state: 2, step: 0, dueAt: null, interval: d, ease, dueDay: today + d };
  };

  switch (rating) {
    case 1: {
      const ease = Math.max(MIN_EASE, card.ease - 20);
      const newIvl = Math.min(
        Math.max(Math.round(card.interval * o.newInterval), o.minimumInterval),
        o.maximumInterval,
      );
      next.lapses = card.lapses + 1;
      if (o.lapseSteps.length === 0) {
        return { ...next, state: 2, step: 0, dueAt: null, interval: newIvl, ease, dueDay: today + newIvl };
      }
      return {
        ...next,
        state: 3,
        step: 0,
        interval: newIvl,
        ease,
        dueAt: addMinutes(now, o.lapseSteps[0]),
        dueDay: null,
      };
    }
    case 2:
      return finish(iv.hard, Math.min(card.interval + 1, o.maximumInterval), Math.max(MIN_EASE, card.ease - 15));
    case 3:
      return finish(iv.good, iv.hard + 1, card.ease);
    case 4:
      return finish(iv.easy, iv.good + 1, card.ease + 15);
  }
  return next;
}

// ---------- Texto dos botões ----------

export function formatDelay(minutes: number): string {
  if (minutes < 1) return "<1 min";
  if (minutes < 60) return `${Math.round(minutes)} min`;
  if (minutes < 1440) return `${trim(minutes / 60)} h`;
  return formatDays(minutes / 1440);
}

export function formatDays(days: number): string {
  if (days < 30) return `${Math.round(days)} d`;
  if (days < 365) {
    const m = days / 30;
    return `${trim(m)} ${m >= 1.95 ? "meses" : "mês"}`;
  }
  const y = days / 365;
  return `${trim(y)} ${y >= 1.95 ? "anos" : "ano"}`;
}

function trim(n: number): string {
  return (Math.round(n * 10) / 10).toString().replace(".", ",");
}

// Rótulos do próximo intervalo para os 4 botões.
export function previewLabels(card: SchedCard, o: Options, now: Date, today: number): string[] {
  return ([1, 2, 3, 4] as Rating[]).map((r) => {
    const n = schedule(card, r, o, now, today, { fuzz: false });
    if (n.dueAt) return formatDelay((n.dueAt.getTime() - now.getTime()) / MINUTE);
    return formatDays((n.dueDay ?? today) - today);
  });
}
