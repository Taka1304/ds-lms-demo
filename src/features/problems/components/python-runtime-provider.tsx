"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { PythonRunner, registerServiceWorker } from "../utils/python-runner";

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
  useEffect(() => {
    registerServiceWorker(); // 有効になるまで時間がかかるため、Python を使う画面より先に登録しておく
    return () => runner.stop();
  }, [runner]);
  return <PythonRunnerContext.Provider value={runner}>{children}</PythonRunnerContext.Provider>;
}

/** 演習画面を開く前に、Python と、text に出てくるパッケージの読み込みを始めておく */
export function PythonPreloader({ text = "" }: { text?: string }) {
  const runner = usePythonRunner();
  useEffect(() => {
    runner.start().catch((error) => console.error("Error loading Python:", error));
    runner.preload(text);
  }, [runner, text]);
  return null;
}
