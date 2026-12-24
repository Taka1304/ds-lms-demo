import { summarizeSubmissions } from "@/features/manage/dashboard/utils/summarize";
import { prisma } from "@/lib/prisma";
import { zValidator } from "@hono/zod-validator";
import { $Enums, type Prisma } from "@prisma/client";
import { createFactory } from "hono/factory";
import { z } from "zod";
import { withAdmin } from "~/middleware/auth";

const factory = createFactory();

const DAY_MS = 24 * 60 * 60 * 1000;
/** 日本時間でその日が始まる時刻 */
const startOfDay = (date: string) => new Date(`${date}T00:00:00+09:00`);

export const submissionOverview = factory.createHandlers(
  withAdmin,
  zValidator(
    "query",
    z.object({
      course_id: z.string().cuid().optional(), // 省略時は最後に提出があったコース
      from: z.string().date().optional(),
      to: z.string().date().optional(), // この日の提出も含む
      grade: z.nativeEnum($Enums.Grade).optional(),
      include_unsubmitted: z.enum(["true"]).optional(),
    }),
  ),
  async (c) => {
    const { course_id, from, to, grade, include_unsubmitted } = c.req.valid("query");

    try {
      const courses = await prisma.course.findMany({
        select: { id: true, title: true },
        orderBy: { createdAt: "asc" },
      });

      // 動作確認の提出が混ざらないように、管理者は集計から除く
      const learnerWhere: Prisma.UserWhereInput = {
        OR: [{ role: null }, { role: { not: $Enums.SystemRole.ADMIN } }],
        grade,
      };

      let courseId = course_id;
      if (!courseId) {
        const latest = await prisma.submission.findFirst({
          where: { user: learnerWhere },
          orderBy: { createdAt: "desc" },
          select: { problem: { select: { courseId: true } } },
        });
        courseId = latest?.problem.courseId ?? courses[0]?.id;
      }
      const course = courses.find(({ id }) => id === courseId);
      if (!course) {
        if (course_id) return c.json({ error: "指定されたコースが見つかりませんでした" }, 404);
        return c.json({ courses, course: null, problems: [], learners: [], pendingSubmissionCount: 0 });
      }

      const submissionWhere: Prisma.SubmissionWhereInput = {
        problem: { courseId: course.id },
        createdAt: {
          gte: from ? startOfDay(from) : undefined,
          lt: to ? new Date(startOfDay(to).getTime() + DAY_MS) : undefined,
        },
      };

      const [problems, users, submissions] = await Promise.all([
        prisma.problem.findMany({
          // 非公開の問題は、学習者の提出があるときだけ表示する
          where: {
            courseId: course.id,
            OR: [{ isPublic: true }, { submissions: { some: { ...submissionWhere, user: learnerWhere } } }],
          },
          select: { id: true, title: true },
          orderBy: { createdAt: "asc" },
        }),
        prisma.user.findMany({
          where: {
            ...learnerWhere,
            submissions: include_unsubmitted ? undefined : { some: submissionWhere },
          },
          select: { id: true, name: true, displayName: true, grade: true },
          orderBy: { createdAt: "asc" },
        }),
        prisma.submission.findMany({
          where: { ...submissionWhere, user: learnerWhere },
          select: { id: true, userId: true, problemId: true, status: true, score: true, createdAt: true },
        }),
      ]);

      return c.json({ courses, course, ...summarizeSubmissions({ problems, users, submissions }) });
    } catch (error) {
      console.error("回答状況の取得中にエラーが発生しました:", error);
      return c.json({ error: "回答状況の取得中にエラーが発生しました" }, 500);
    }
  },
);
