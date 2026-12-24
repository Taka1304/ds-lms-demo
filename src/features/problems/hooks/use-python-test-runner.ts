"use client";

import type { ConvertDateToString } from "@/types/utils";
import type { TestCase } from "@prisma/client";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { usePythonRunner } from "../components/python-runtime-provider";
import type { TestResult } from "../types";
import { judge } from "../utils/judge";

export type TestCaseWithStringDate = ConvertDateToString<TestCase>;

type RunOptions = {
  code: string;
  testCases: TestCaseWithStringDate[];
  timeLimit: number; // ミリ秒
  onResult?: (result: TestResult) => void;
};

/**
 * ブラウザ内の Python でテストケースを順に実行するフック。
 * 実行中に画面を離れた場合は、残りを実行せずに例外を投げる。
 */
export function usePythonTestRunner() {
  const runner = usePythonRunner();
  const isReady = useSyncExternalStore(runner.subscribe, runner.getIsReady, () => false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    runner.start().catch((error) => console.error("Error loading Python:", error));
    return () => {
      mountedRef.current = false;
    };
  }, [runner]);

  const runTestCases = async ({ code, testCases, timeLimit, onResult }: RunOptions): Promise<TestResult[]> => {
    const results: TestResult[] = [];
    for (const [index, testCase] of testCases.entries()) {
      const run = await runner.run(code, testCase.input.split(/\r\n|\n/), timeLimit);
      if (!mountedRef.current) throw new Error("Execution was aborted");
      const result: TestResult = {
        id: testCase.id,
        index: index + 1,
        status: judge(run, testCase.output),
        input: testCase.input,
        expectedOutput: testCase.output,
        actualOutput: run.stdout.trim(),
        errorLog: run.isTimeout ? "Execution timed out" : run.stderr.trim(),
        isHidden: testCase.isHidden,
      };
      results.push(result);
      onResult?.(result);
    }
    return results;
  };

  return { isReady, runTestCases };
}
