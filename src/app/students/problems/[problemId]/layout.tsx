import { PythonPreloader } from "@/features/problems/components/python-runtime-provider";

export default function ProblemLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PythonPreloader />
      {children}
    </>
  );
}
