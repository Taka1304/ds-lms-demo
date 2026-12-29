"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";

const grades = ["B1", "B2", "B3", "B4", "M1", "M2", "D1", "D2", "D3"];
const ALL_GRADES = "all";
// 指定しないと、年に6桁まで入力できてしまう
const MAX_DATE = "9999-12-31";

export type OverviewQuery = {
  course_id?: string;
  from?: string;
  to?: string;
  grade?: string;
  include_unsubmitted?: string;
};

type Props = {
  courses: { id: string; title: string }[];
  query: OverviewQuery;
};

/**
 * 絞り込み条件は URL に置き、同じ表示を共有できるようにする。
 * 日付は、入力の途中で画面が更新されても書きかけの値が戻らないように defaultValue を使う
 */
export function OverviewFilters({ courses, query }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  const update = (changes: OverviewQuery) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries({ ...query, ...changes })) {
      if (value) params.set(key, value);
    }
    startTransition(() => router.replace(`${pathname}?${params}`, { scroll: false }));
  };

  // 年を入力している途中の値（0020年など）では更新しない
  const updateDate = (key: "from" | "to", value: string) => {
    if (value === "" || /^[2-9]\d{3}-/.test(value)) update({ [key]: value });
  };

  return (
    <div
      className={cn("flex flex-wrap items-end gap-4 transition-opacity", isPending && "opacity-50")}
      aria-busy={isPending}
    >
      <div className="grid gap-1.5">
        <Label htmlFor="course">コース</Label>
        <Select value={query.course_id} onValueChange={(course_id) => update({ course_id })}>
          <SelectTrigger id="course" className="min-w-56">
            <SelectValue placeholder="コースを選択" />
          </SelectTrigger>
          <SelectContent>
            {courses.map((course) => (
              <SelectItem key={course.id} value={course.id}>
                {course.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="from">提出日</Label>
        <div className="flex items-center gap-2">
          <Input
            id="from"
            type="date"
            className="w-40"
            defaultValue={query.from}
            max={query.to ?? MAX_DATE}
            onChange={(e) => updateDate("from", e.target.value)}
          />
          <span className="text-muted-foreground">〜</span>
          <Input
            type="date"
            aria-label="提出日の終わり"
            className="w-40"
            defaultValue={query.to}
            min={query.from}
            max={MAX_DATE}
            onChange={(e) => updateDate("to", e.target.value)}
          />
        </div>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="grade">学年</Label>
        <Select
          value={query.grade ?? ALL_GRADES}
          onValueChange={(grade) => update({ grade: grade === ALL_GRADES ? undefined : grade })}
        >
          <SelectTrigger id="grade" className="w-28">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_GRADES}>すべて</SelectItem>
            {grades.map((grade) => (
              <SelectItem key={grade} value={grade}>
                {grade}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex h-9 items-center gap-2">
        <Checkbox
          id="include-unsubmitted"
          checked={query.include_unsubmitted === "true"}
          onCheckedChange={(checked) => update({ include_unsubmitted: checked === true ? "true" : undefined })}
        />
        <Label htmlFor="include-unsubmitted">未提出の人も表示</Label>
      </div>
    </div>
  );
}
