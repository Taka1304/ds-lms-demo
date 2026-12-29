import { cn } from "@/lib/utils";
import { Check, Clock, X } from "lucide-react";
import type { AnswerState } from "../utils/summarize";

/** 色覚によらず区別できる青と橙を使い、色だけに頼らないようにアイコンと文字も添える */
export const answerStates = {
  correct: { label: "正解", icon: Check, className: "bg-[#257de0] dark:bg-[#338ced]" },
  incorrect: { label: "不正解のまま", icon: X, className: "bg-[#f47230] dark:bg-[#e76624]" },
  pending: { label: "未採点のみ", icon: Clock, className: "bg-neutral-500" },
} satisfies Record<AnswerState, unknown>;

export function AnswerStateIcon({ state, className }: { state: AnswerState; className?: string }) {
  const { icon: Icon, className: color } = answerStates[state];
  return (
    <span
      aria-hidden
      className={cn("inline-flex size-6 items-center justify-center rounded-sm text-white", color, className)}
    >
      <Icon className="size-4" strokeWidth={3} />
    </span>
  );
}

export function AnswerStateLegend() {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
      {(Object.keys(answerStates) as AnswerState[]).map((state) => (
        <li key={state} className="flex items-center gap-1.5">
          <AnswerStateIcon state={state} className="size-4 [&_svg]:size-3" />
          {answerStates[state].label}
        </li>
      ))}
    </ul>
  );
}
