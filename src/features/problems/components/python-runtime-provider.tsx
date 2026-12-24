"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { PythonRunner } from "../utils/python-runner";

const PythonRunnerContext = createContext<PythonRunner | null>(null);

export const usePythonRunner = () => {
  const runner = useContext(PythonRunnerContext);
  if (!runner) throw new Error("usePythonRunner must be used within PythonRuntimeProvider");
  return runner;
};

/**
 * ブラウザ内 Python を、配下の画面で共有する。
 * 画面を移動しても読み込み直さないように、ページではなくレイアウトに置く。
 */
export function PythonRuntimeProvider({ children }: { children: React.ReactNode }) {
  const [runner] = useState(() => new PythonRunner());
  useEffect(() => () => runner.stop(), [runner]);
  return <PythonRunnerContext.Provider value={runner}>{children}</PythonRunnerContext.Provider>;
}

/** 演習画面を開く前に、Python の読み込みを始めておく */
export function PythonPreloader() {
  const runner = usePythonRunner();
  useEffect(() => {
    runner.start().catch((error) => console.error("Error loading Python:", error));
  }, [runner]);
  return null;
}
