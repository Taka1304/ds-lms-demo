"use client";

import { PythonProvider } from "react-py";
import type { Packages } from "react-py/dist/types/Packages";

const packages: Packages = {
  official: ["numpy", "pandas"],
  micropip: [],
};

/**
 * ブラウザ内 Python の共通設定。
 * react-py は標準入力の通知を1つの PythonProvider でしか受け取れないため、1画面に1つだけ置く。
 */
export function PythonRuntimeProvider({ children }: { children: React.ReactNode }) {
  return <PythonProvider packages={packages}>{children}</PythonProvider>;
}
