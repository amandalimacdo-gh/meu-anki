import { body, fail, ok } from "@/lib/api";
import { getOptions, saveOptions } from "@/lib/queries";
import type { Options } from "@/lib/scheduler";

export async function GET() {
  return ok(await getOptions());
}

const num = (v: unknown, min: number, max: number): number | null => {
  const n = Number(v);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
};
const steps = (v: unknown): number[] | null => {
  if (!Array.isArray(v)) return null;
  const out = v.map(Number);
  return out.every((n) => Number.isFinite(n) && n > 0 && n < 1440) ? out : null;
};

export async function PUT(req: Request) {
  const b = await body<Record<string, unknown>>(req);
  const o: Partial<Options> = {};
  const set = <K extends keyof Options>(k: K, v: Options[K] | null, label: string) => {
    if (b[k] === undefined) return;
    if (v === null) throw new Error(`Valor inválido: ${label}`);
    o[k] = v;
  };
  try {
    set("learningSteps", steps(b.learningSteps), "etapas de aprendizado (minutos, menores que 1 dia)");
    set("lapseSteps", steps(b.lapseSteps), "etapas de reaprendizado");
    set("graduatingInterval", num(b.graduatingInterval, 1, 365), "intervalo de graduação");
    set("easyInterval", num(b.easyInterval, 1, 365), "intervalo fácil");
    set("startingEase", num(b.startingEase, 130, 500), "facilidade inicial");
    set("easyBonus", num(b.easyBonus, 1, 3), "bônus do fácil");
    set("hardInterval", num(b.hardInterval, 0.5, 2), "intervalo do difícil");
    set("intervalModifier", num(b.intervalModifier, 0.3, 3), "modificador de intervalo");
    set("newInterval", num(b.newInterval, 0, 1), "novo intervalo após erro");
    set("maximumInterval", num(b.maximumInterval, 1, 36500), "intervalo máximo");
    set("leechThreshold", num(b.leechThreshold, 1, 100), "limite de sanguessuga");
  } catch (e: any) {
    return fail(e.message);
  }
  return ok(await saveOptions(o));
}
