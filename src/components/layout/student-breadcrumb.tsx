import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import Link from "next/link";
import { Fragment } from "react";

type Props = {
  course: { id: string; title: string };
  /** 問題以下の階層にいるときに渡す */
  problem?: { id: string; title: string };
  /** 問題より下の階層。最後の要素が現在のページになる */
  trail?: { label: string; href?: string }[];
  className?: string;
};

/** 学習者向け画面の「コース一覧 > コース > 問題 > …」のパンくずリスト */
export function StudentBreadcrumb({ course, problem, trail = [], className }: Props) {
  const ancestors = [
    { label: "コース一覧", href: "/students/courses" },
    { label: course.title, href: `/students/courses/${course.id}` },
    ...(problem ? [{ label: problem.title, href: `/students/problems/${problem.id}` }] : []),
    ...trail,
  ];
  const current = ancestors.pop();

  return (
    <Breadcrumb className={className}>
      <BreadcrumbList>
        {ancestors.map((item) => (
          <Fragment key={item.href ?? item.label}>
            <BreadcrumbItem>
              {item.href ? (
                <BreadcrumbLink asChild>
                  <Link href={item.href}>{item.label}</Link>
                </BreadcrumbLink>
              ) : (
                item.label
              )}
            </BreadcrumbItem>
            <BreadcrumbSeparator />
          </Fragment>
        ))}
        <BreadcrumbItem>
          <BreadcrumbPage>{current?.label}</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );
}
