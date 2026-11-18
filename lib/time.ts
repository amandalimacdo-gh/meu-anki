// Dia "lógico" como no Anki: o dia só vira às 4h da manhã (no fuso configurado).

export const TZ = process.env.APP_TZ || "America/Sao_Paulo";
export const ROLLOVER_HOUR = 4;
const DAY = 86_400_000;

function offsetMs(date: Date, tz: string): number {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const p: Record<string, string> = {};
  for (const part of dtf.formatToParts(date)) p[part.type] = part.value;
  const hour = Number(p.hour) === 24 ? 0 : Number(p.hour);
  const asUTC = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), hour, Number(p.minute), Number(p.second));
  return asUTC - Math.floor(date.getTime() / 1000) * 1000;
}

// Número do dia lógico (dias desde 1970, ajustado ao fuso e à virada das 4h).
export function dayNumber(date: Date = new Date(), tz: string = TZ): number {
  return Math.floor((date.getTime() + offsetMs(date, tz) - ROLLOVER_HOUR * 3_600_000) / DAY);
}

// Instante em que um dia lógico começa.
export function dayStart(day: number, tz: string = TZ): Date {
  const local = day * DAY + ROLLOVER_HOUR * 3_600_000;
  const guess = new Date(local);
  return new Date(local - offsetMs(guess, tz));
}

// "2026-11-18" a partir do nº do dia lógico
export function dayLabel(day: number): string {
  return new Date(day * DAY).toISOString().slice(0, 10);
}
