import { NavigationProgress } from "@/components/layout/navigation-progress";
import { GradingProvider } from "@/features/problems/components/grading-provider";

export default function StudentsLayout({ children }: { children: React.ReactNode }) {
  return (
    <GradingProvider>
      <NavigationProgress />
      {children}
    </GradingProvider>
  );
}
