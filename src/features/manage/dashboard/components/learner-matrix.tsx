import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import Link from "next/link";
import type { LearnerSummary, ProblemSummary } from "../types";
import { AnswerStateIcon, answerStates } from "./answer-state";

type Props = {
  problems: ProblemSummary[];
  learners: LearnerSummary[];
};

// サーバーの時間帯によらず日本時間で表示する
const dateFormat = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

/** 声をかける相手を見つけやすいように、不正解のままの問題が多い人から並べる。未提出の人は最後に置く */
const compareLearners = (a: LearnerSummary, b: LearnerSummary) =>
  Number(a.lastSubmittedAt === null) - Number(b.lastSubmittedAt === null) ||
  b.incorrectCount - a.incorrectCount ||
  a.correctCount - b.correctCount;

export function LearnerMatrix({ problems, learners }: Props) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="sticky left-0 bg-neutral-50 dark:bg-neutral-900">名前</TableHead>
          <TableHead>学年</TableHead>
          {problems.map((problem, index) => (
            <TableHead key={problem.id} className="text-center" title={problem.title}>
              <span aria-hidden>{index + 1}</span>
              <span className="sr-only">{problem.title}</span>
            </TableHead>
          ))}
          <TableHead className="text-right">正解</TableHead>
          <TableHead className="text-right">最終提出</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody className="tabular-nums">
        {[...learners].sort(compareLearners).map((learner) => (
          <TableRow key={learner.id}>
            <TableCell className="sticky left-0 bg-white font-medium dark:bg-neutral-950">
              {learner.name || learner.displayName || "名前なし"}
            </TableCell>
            <TableCell className="text-muted-foreground">{learner.grade ?? "-"}</TableCell>
            {problems.map((problem) => (
              <TableCell key={problem.id} className="text-center">
                <AnswerCell problemTitle={problem.title} answer={learner.answers[problem.id]} />
              </TableCell>
            ))}
            <TableCell className="text-right">
              {learner.correctCount} / {problems.length}
            </TableCell>
            <TableCell className="text-right text-muted-foreground">
              {learner.lastSubmittedAt ? dateFormat.format(new Date(learner.lastSubmittedAt)) : "未提出"}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function AnswerCell({
  problemTitle,
  answer,
}: { problemTitle: string; answer: LearnerSummary["answers"][string] | undefined }) {
  if (!answer) {
    return (
      <span className="text-muted-foreground">
        <span aria-hidden>・</span>
        <span className="sr-only">未提出</span>
      </span>
    );
  }

  const label = `${problemTitle}: ${answerStates[answer.state].label}、提出${answer.submitCount}回`;
  // 未採点の提出を開くと、学習者のコードが管理者のブラウザで実行されるため、リンクにしない
  if (!answer.submissionId) {
    return (
      <span title={label}>
        <AnswerStateIcon state={answer.state} className="align-middle" />
        <span className="sr-only">{label}</span>
      </span>
    );
  }
  return (
    <Link
      href={`/students/submissions/${answer.submissionId}`}
      prefetch={false}
      title={label}
      aria-label={label}
      className="inline-block rounded-sm align-middle outline-offset-2 hover:opacity-80"
    >
      <AnswerStateIcon state={answer.state} className="block p-1" />
    </Link>
  );
}
