import { prisma } from "@/lib/prisma";
import { zValidator } from "@hono/zod-validator";
import { createFactory } from "hono/factory";
import type { Session } from "next-auth";
import { z } from "zod";
import { getSession } from "~/middleware/auth";
import { courseProblemOrderBy } from "~/utils/course-problems";

type Variables = {
  session: Session;
};

const factory = createFactory<{ Variables: Variables }>();

export const getCourse = factory.createHandlers(
  getSession,
  zValidator(
    "param",
    z.object({
      course_id: z.string().cuid(),
    }),
  ),
  async (c) => {
    const { course_id } = c.req.valid("param");

    const session = c.get("session");
    const isAdmin = session?.user.role === "ADMIN";

    try {
      const data = await prisma.course.findFirst({
        include: {
          problems: {
            orderBy: courseProblemOrderBy,
            include: {
              tags: true,
              submissions: {
                where: isAdmin
                  ? undefined
                  : {
                      userId: session?.user.id ?? "", // undefined だと全員の提出が返る
                    },
                omit: { code: true, description: true }, // 一覧では使わない
              },
            },
          },
        },
        where: {
          id: course_id,
        },
      });

      if (!data) {
        return c.json({ error: "指定されたコースが見つかりませんでした" }, 404);
      }
      return c.json(data);
    } catch (error) {
      console.error("データの取得中にエラーが発生しました:", error);
      return c.json({ error: "データの取得中にエラーが発生しました" }, 500);
    }
  },
);
