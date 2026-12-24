import { Card } from "@/components/ui/card";
import type { SubmissionOverview } from "../types";
import { BulkGrader } from "./bulk-grader";

export function SummaryTiles({ problems, learners, pendingSubmissionIds }: SubmissionOverview) {
  const submitted = learners.filter((learner) => learner.lastSubmittedAt !== null);
  const unsubmittedCount = learners.length - submitted.length;

  const tiles = [
    {
      label: "提出した人",
      value: submitted.length,
      unit: "人",
      note: unsubmittedCount > 0 ? `ほかに未提出 ${unsubmittedCount}人` : undefined,
    },
    {
      label: "全問正解した人",
      value: submitted.filter((learner) => learner.correctCount === problems.length).length,
      unit: "人",
      note: `全${problems.length}問`,
    },
    {
      label: "不正解のままの問題がある人",
      value: submitted.filter((learner) => learner.incorrectCount > 0).length,
      unit: "人",
    },
    {
      label: "未採点の提出",
      value: pendingSubmissionIds.length,
      unit: "件",
      action: <BulkGrader submissionIds={pendingSubmissionIds} />,
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {tiles.map((tile) => (
        <Card key={tile.label} className="gap-1 px-6 py-4">
          <p className="text-sm text-muted-foreground">{tile.label}</p>
          <p className="text-3xl font-semibold">
            {tile.value}
            <span className="ml-1 text-base font-normal">{tile.unit}</span>
          </p>
          {tile.note && <p className="text-xs text-muted-foreground">{tile.note}</p>}
          {tile.action}
        </Card>
      ))}
    </div>
  );
}
