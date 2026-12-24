import { cn } from "@/lib/utils";
import { CheckCircle2, Circle } from "lucide-react";
import Link from "next/link";

type Props = {
  problems: { id: string; title: string; submissions: { id: string }[] }[];
  currentProblemId: string;
};

/** 同じコースの問題の一覧。提出済みかどうかと、現在の問題を示す */
export function CourseProblemList({ problems, currentProblemId }: Props) {
  return (
    <ol className="space-y-1">
      {problems.map((problem) => {
        const isCurrent = problem.id === currentProblemId;
        const isSubmitted = problem.submissions.length > 0;
        const Icon = isSubmitted ? CheckCircle2 : Circle;

        return (
          <li key={problem.id}>
            <Link
              href={`/students/problems/${problem.id}`}
              aria-current={isCurrent ? "page" : undefined}
              className={cn(
                "flex items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-muted",
                isCurrent && "bg-muted font-bold",
              )}
            >
              <Icon
                aria-label={isSubmitted ? "提出済み" : "未提出"}
                className={cn("h-4 w-4 shrink-0", isSubmitted ? "text-green-600" : "text-muted-foreground")}
              />
              {problem.title}
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
