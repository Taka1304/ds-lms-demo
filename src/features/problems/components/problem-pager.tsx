import { Button } from "@/components/ui/button";
import { ArrowLeft, ArrowRight, List } from "lucide-react";
import Link from "next/link";
import { getProblemPosition } from "../utils";

type Props = {
  course: { id: string; problems: { id: string; title: string }[] };
  problemId: string;
  /** 「次の問題へ」を主ボタンとして強調する */
  emphasizeNext?: boolean;
};

/** 同じコース内の前後の問題へ移動する。最後の問題では問題一覧に戻る */
export function ProblemPager({ course, problemId, emphasizeNext = false }: Props) {
  const position = getProblemPosition(course.problems, problemId);
  if (!position) return null;
  const { number, total, prev, next } = position;
  const nextVariant = emphasizeNext ? "default" : "outline";

  return (
    <nav aria-label="コース内の問題" className="flex flex-wrap items-center justify-between gap-2">
      {prev ? (
        <Button asChild variant="outline">
          <Link href={`/students/problems/${prev.id}`} title={prev.title}>
            <ArrowLeft className="h-4 w-4" />
            前の問題
          </Link>
        </Button>
      ) : (
        <span />
      )}
      <span className="text-sm text-muted-foreground">
        {number} / {total}問
      </span>
      {next ? (
        <Button asChild variant={nextVariant} className="max-w-full">
          <Link href={`/students/problems/${next.id}`}>
            <span className="truncate">次の問題へ: {next.title}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      ) : (
        <Button asChild variant={nextVariant}>
          <Link href={`/students/courses/${course.id}`}>
            <List className="h-4 w-4" />
            問題一覧に戻る
          </Link>
        </Button>
      )}
    </nav>
  );
}
