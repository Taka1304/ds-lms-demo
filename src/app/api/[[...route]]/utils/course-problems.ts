import type { Prisma } from "@prisma/client";

/** コース内の問題の並び順。問題一覧と「次の問題」の順序を揃えるため、必ずこれを使う */
export const courseProblemOrderBy = [
  { createdAt: "asc" },
  { id: "asc" },
] satisfies Prisma.ProblemOrderByWithRelationInput[];

/** パンくずリストと、同じコース内の問題への移動に使う項目 */
export const courseNavigationSelect = {
  id: true,
  title: true,
  problems: {
    select: { id: true, title: true },
    orderBy: courseProblemOrderBy,
  },
} satisfies Prisma.CourseSelect;
