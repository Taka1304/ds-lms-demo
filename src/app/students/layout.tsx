import { GradingProvider } from "@/features/problems/components/grading-provider";

export default function StudentsLayout({ children }: { children: React.ReactNode }) {
  return <GradingProvider>{children}</GradingProvider>;
}
