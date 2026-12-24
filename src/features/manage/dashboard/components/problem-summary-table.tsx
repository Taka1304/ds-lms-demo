import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import Link from "next/link";
import type { ProblemSummary } from "../types";
import { answerStates } from "./answer-state";

type Props = {
  problems: ProblemSummary[];
  /** バーの全体の長さにあたる人数 */
  learnerCount: number;
};

export function ProblemSummaryTable({ problems, learnerCount }: Props) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-10 text-right">#</TableHead>
          <TableHead>問題</TableHead>
          <TableHead className="w-1/4 min-w-40">提出した人の内訳</TableHead>
          <TableHead className="text-right">正解</TableHead>
          <TableHead className="text-right">不正解のまま</TableHead>
          <TableHead className="text-right">未採点のみ</TableHead>
          <TableHead className="text-right">初回正解率</TableHead>
          <TableHead className="text-right">1人あたり提出</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody className="tabular-nums">
        {problems.map((problem, index) => {
          const segments = [
            { state: "correct", count: problem.correctCount },
            { state: "incorrect", count: problem.incorrectCount },
            { state: "pending", count: problem.pendingCount },
          ] as const;
          const answeredCount = problem.correctCount + problem.incorrectCount + problem.pendingCount;

          return (
            <TableRow key={problem.id}>
              <TableCell className="text-right text-muted-foreground">{index + 1}</TableCell>
              <TableCell className="font-medium">
                <Link href={`/manage/problems/${problem.id}`} className="hover:underline">
                  {problem.title}
                </Link>
              </TableCell>
              <TableCell>
                {/* 内訳の人数は右の列にあるので、読み上げの対象にしない */}
                <div
                  aria-hidden
                  title={segments.map(({ state, count }) => `${answerStates[state].label} ${count}人`).join("、")}
                  className="flex h-6 items-center"
                >
                  <div className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-muted">
                    {segments
                      .filter(({ count }) => count > 0)
                      .map(({ state, count }) => (
                        <div
                          key={state}
                          className={cn("h-full", answerStates[state].className)}
                          style={{ width: `${(count / learnerCount) * 100}%` }}
                        />
                      ))}
                  </div>
                </div>
              </TableCell>
              <TableCell className="text-right">{problem.correctCount}人</TableCell>
              <TableCell className="text-right">{problem.incorrectCount}人</TableCell>
              <TableCell className="text-right">{problem.pendingCount}人</TableCell>
              <TableCell className="text-right">
                {problem.evaluatedCount === 0 ? (
                  "-"
                ) : (
                  <>
                    {Math.round((problem.firstCorrectCount / problem.evaluatedCount) * 100)}%
                    <span className="ml-1 text-xs text-muted-foreground">
                      ({problem.firstCorrectCount}/{problem.evaluatedCount})
                    </span>
                  </>
                )}
              </TableCell>
              <TableCell className="text-right">
                {answeredCount === 0 ? "-" : `${(problem.submitCount / answeredCount).toFixed(1)}回`}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
