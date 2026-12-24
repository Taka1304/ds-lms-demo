import { prisma } from "@/lib/prisma";
import { zValidator } from "@hono/zod-validator";
import { $Enums } from "@prisma/client";
import { createFactory } from "hono/factory";
import type { Session } from "next-auth";
import { z } from "zod";
import { withSession } from "~/middleware/auth";

type Variables = {
  session: Session;
};

const factory = createFactory<{ Variables: Variables }>();

export const updateSubmission = factory.createHandlers(
  withSession,
  zValidator(
    "param",
    z.object({
      submission_id: z.string().cuid(),
    }),
  ),
  zValidator(
    "json",
    z.object({
      TestResult: z.array(
        z.object({
          testCaseId: z.string().cuid(),
          status: z.enum([
            $Enums.ResultStatus.AC,
            $Enums.ResultStatus.WA,
            $Enums.ResultStatus.TLE,
            $Enums.ResultStatus.RE,
            $Enums.ResultStatus.CE,
          ]),
          output: z.string(),
          error: z.string().optional(),
        }),
      ),
      score: z.number().min(0).max(100),
      status: z.enum(["PENDING", "EVALUATED"]),
    }),
  ),
  async (c) => {
    const { submission_id } = c.req.valid("param");
    const { TestResult, ...json } = c.req.valid("json");
    const session = c.get("session");

    try {
      const where = {
        id: submission_id,
        userId: session.user.role === "ADMIN" ? undefined : session.user.id,
      };
      const submission = await prisma.submission.findFirst({ where, include: { problem: true } });
      if (!submission) {
        return c.json({ error: "指定された解答が見つかりませんでした" }, 404);
      }

      await prisma.$transaction(async (tx) => {
        // 複数のタブで同時に採点されても、結果の保存と進捗の加算は1回だけにする
        const { count } = await tx.submission.updateMany({
          where: { ...where, status: "PENDING" },
          data: { ...json, evaluatedAt: json.status === "EVALUATED" ? new Date() : null },
        });
        if (count === 0) return;

        await tx.testResult.deleteMany({ where: { submissionId: submission_id } });
        await tx.testResult.createMany({
          data: TestResult.map((result) => ({
            testCaseId: result.testCaseId,
            submissionId: submission_id,
            status: result.status,
            actualOutput: result.output,
            errorLog: result.error ?? null,
          })),
        });
        if (json.status !== "EVALUATED") return;

        const { userId, problemId } = submission;
        const { courseId } = submission.problem;

        // この問題で初めて採点された提出かどうか
        const isFirstEvaluation =
          (await tx.submission.count({ where: { userId, problemId, status: "EVALUATED" } })) === 1;
        if (!isFirstEvaluation) return;

        // course内の全ての問題が提出されたかどうか
        const isCompleted =
          (await tx.problem.count({
            where: { courseId, submissions: { some: { userId, status: "EVALUATED" } } },
          })) === (await tx.problem.count({ where: { courseId } }));

        // ユーザープログレスの更新
        await tx.userProgress.upsert({
          where: { userId_courseId: { userId, courseId } },
          create: { userId, courseId, progress: 1 },
          update: { progress: { increment: 1 }, isCompleted },
        });
      });

      const data = await prisma.submission.findUniqueOrThrow({
        where: { id: submission_id },
        include: { problem: true },
      });
      return c.json(data);
    } catch (error) {
      console.error("提出内容の更新中にエラーが発生しました:", error);
      return c.json(
        {
          error: "提出内容の更新中にエラーが発生しました",
        },
        500,
      );
    }
  },
);
