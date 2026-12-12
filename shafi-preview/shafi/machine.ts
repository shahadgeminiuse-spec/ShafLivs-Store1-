export type Phase = "GREET" | "IDLE" | "CHECK_IN" | "CHAT_OPEN" | "MINIMIZED";
export type Event = "READY" | "QUIET" | "INACTIVE" | "OPEN" | "CLOSE" | "MINIMIZE" | "RESTORE";
export const GREET_MS = 3000;
export const IDLE_MS = 15000;
export const CHECK_MS = 4200;
export function transition(phase: Phase, event: Event): Phase {
  if (event === "OPEN") return "CHAT_OPEN";
  if (event === "MINIMIZE") return "MINIMIZED";
  if (event === "CLOSE") return phase === "CHAT_OPEN" ? "IDLE" : phase;
  if (event === "RESTORE") return phase === "MINIMIZED" ? "IDLE" : phase;
  if (event === "READY") return phase === "IDLE" ? "GREET" : phase;
  if (event === "QUIET") return phase === "GREET" || phase === "CHECK_IN" ? "IDLE" : phase;
  return event === "INACTIVE" && phase === "IDLE" ? "CHECK_IN" : phase;
}
