import { MLDayPlan, RustDayPlan } from "@/types/tracker";
import { ML_20_DAY_PLAN, TOTAL_ML_DAYS, NUMPY_PANDAS_DAYS, ML_START_DATE } from "./mlPlan";
import { RUST_20_DAY_PLAN } from "./rustPlan";
import { getDaysDiff } from "@/lib/dateUtils";

export { ML_20_DAY_PLAN, TOTAL_ML_DAYS, NUMPY_PANDAS_DAYS, ML_START_DATE } from "./mlPlan";
export { RUST_20_DAY_PLAN } from "./rustPlan";

export const POST_EXAM_START_DATE = ML_START_DATE; // "2026-12-27"

export function isPostExamDate(dateStr: string): boolean {
  return dateStr >= POST_EXAM_START_DATE;
}

export function isMLActiveOnDate(dateStr: string): boolean {
  return dateStr >= ML_START_DATE;
}

export function getMLDayForDate(dateStr: string): number {
  if (dateStr < ML_START_DATE) return 1;
  const mlDiff = getDaysDiff(ML_START_DATE, dateStr);
  return Math.min(TOTAL_ML_DAYS, Math.max(1, mlDiff + 1));
}

export function getRustDayForDate(dateStr: string): number {
  if (dateStr < POST_EXAM_START_DATE) return 1;
  const rustDiff = getDaysDiff(POST_EXAM_START_DATE, dateStr);
  return Math.min(20, Math.max(1, rustDiff + 1));
}

export function getMLPlanForDay(day: number): MLDayPlan | undefined {
  const normalized = Math.min(TOTAL_ML_DAYS, Math.max(1, day));
  return ML_20_DAY_PLAN.find(p => p.day === normalized) || ML_20_DAY_PLAN[0];
}

export function getRustPlanForDay(day: number): RustDayPlan | undefined {
  const normalized = Math.min(20, Math.max(1, day));
  return RUST_20_DAY_PLAN.find(p => p.day === normalized) || RUST_20_DAY_PLAN[0];
}
