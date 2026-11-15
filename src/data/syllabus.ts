import { MLDayPlan, RustDayPlan } from "@/types/tracker";
import { ML_20_DAY_PLAN } from "./mlPlan";
import { RUST_20_DAY_PLAN } from "./rustPlan";

export { ML_20_DAY_PLAN } from "./mlPlan";
export { RUST_20_DAY_PLAN } from "./rustPlan";

export function getMLPlanForDay(day: number): MLDayPlan | undefined {
  const normalized = Math.min(20, Math.max(1, day));
  return ML_20_DAY_PLAN.find(p => p.day === normalized) || ML_20_DAY_PLAN[0];
}

export function getRustPlanForDay(day: number): RustDayPlan | undefined {
  const normalized = Math.min(20, Math.max(1, day));
  return RUST_20_DAY_PLAN.find(p => p.day === normalized) || RUST_20_DAY_PLAN[0];
}
