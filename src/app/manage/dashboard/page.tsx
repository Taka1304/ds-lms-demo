import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AnswerStateLegend } from "@/features/manage/dashboard/components/answer-state";
import { LearnerMatrix } from "@/features/manage/dashboard/components/learner-matrix";
import { OverviewFilters, type OverviewQuery } from "@/features/manage/dashboard/components/overview-filters";
import { ProblemSummaryTable } from "@/features/manage/dashboard/components/problem-summary-table";
import { SummaryTiles } from "@/features/manage/dashboard/components/summary-tiles";
import type { SubmissionOverview } from "@/features/manage/dashboard/types";
import { client } from "@/lib/hono-server";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

export const metadata: Metadata = {
  title: "回答状況",
};

export default async function ManageDashboardPage({ searchParams }: { searchParams: Promise<OverviewQuery> }) {
  const { course_id, from, to, grade, include_unsubmitted } = await searchParams;
  const query = { course_id, from, to, grade, include_unsubmitted };
  const cookieStore = await cookies();
  const allCookies = cookieStore.getAll();
  const headers: Record<string, string> = {};
  if (allCookies.length > 0) {
    headers.Cookie = allCookies.map((c) => `${c.name}=${c.value}`).join("; ");
  }

  // URL の値は API 側で検証する
  const res = await client.api.dashboard["submission-overview"].$get(
    { query: query as Parameters<(typeof client.api.dashboard)["submission-overview"]["$get"]>[0]["query"] },
    { headers },
  );
  if (400 <= res.status && res.status < 500) return notFound();
  if (!res.ok) throw new Error("Failed to fetch submission overview");
  const overview = (await res.json()) as SubmissionOverview;
  const { courses, course, problems, learners } = overview;

  return (
    <div className="container mx-auto space-y-6 px-4 py-8">
      <h1 className="text-2xl font-bold">回答状況</h1>
      <OverviewFilters courses={courses} query={{ ...query, course_id: course?.id }} />
      {learners.length === 0 || problems.length === 0 ? (
        <p className="py-16 text-center text-muted-foreground">この条件に当てはまる提出はありません</p>
      ) : (
        <>
          <SummaryTiles {...overview} />
          <Card>
            <CardHeader>
              <CardTitle>問題別</CardTitle>
              <CardDescription>
                バーの全長は表示中の{learners.length}
                人です。初回正解率は、最初に採点された提出が満点だった人の割合です。
              </CardDescription>
              <AnswerStateLegend />
            </CardHeader>
            <CardContent>
              <ProblemSummaryTable problems={problems} learnerCount={learners.length} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>学習者別</CardTitle>
              <CardDescription>
                不正解のままの問題が多い順です。印を押すと提出されたコードを確認できます。列の番号は上の表の #
                と同じです。
              </CardDescription>
              <AnswerStateLegend />
            </CardHeader>
            <CardContent>
              <LearnerMatrix problems={problems} learners={learners} />
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
