"use client";

import type React from "react";

import dayjs from "dayjs";
import { useState } from "react";
import { toast } from "sonner";
import { type TestCaseWithStringDate, usePythonTestRunner } from "../hooks/use-python-test-runner";
import type { ExecutionHistory, TestResult } from "../types";
import { PythonLoadError } from "../utils/python-runner";

interface PythonExecutionProviderProps {
  testCases: TestCaseWithStringDate[];
  timeLimit: number;
  children: (props: {
    isRunning: boolean;
    isReady: boolean;
    executionHistories: ExecutionHistory[];
    activeHistoryIndex: number;
    runCode: (code: string) => void;
    setActiveHistoryIndex: (index: number) => void;
  }) => React.ReactNode;
}

export function PythonExecutionProvider({ testCases, timeLimit, children }: PythonExecutionProviderProps) {
  const { isReady, runTestCases } = usePythonTestRunner();
  const [executionHistories, setExecutionHistories] = useState<ExecutionHistory[]>([]);
  const [activeHistoryIndex, setActiveHistoryIndex] = useState(0);
  const isRunning = executionHistories[0]?.isRunning || false;

  const runCode = async (code: string) => {
    if (isRunning) return; // 実行中の場合は何もしない

    // 新しい履歴を追加
    setExecutionHistories((prevHistories) =>
      [
        {
          id: (prevHistories[0]?.id ?? 0) + 1,
          timestamp: dayjs().format("HH:mm:ss"),
          results: [],
          isRunning: true,
          hasError: false,
        },
        ...prevHistories,
      ].slice(0, 5),
    ); // 履歴を5件に制限

    // 結果を履歴に追加
    const addResult = (result: TestResult) => {
      setExecutionHistories((prevHistories) => {
        const [currentHistory, ...rest] = prevHistories;
        return [
          {
            ...currentHistory,
            results: [...currentHistory.results, result],
            hasError: currentHistory.hasError || result.status !== "AC",
          },
          ...rest,
        ];
      });
    };

    try {
      await runTestCases({ code, testCases, timeLimit, onResult: addResult });
    } catch (error) {
      console.error("Error running test cases:", error);
      if (error instanceof PythonLoadError) toast.error("Pythonを読み込めませんでした。通信状況を確認してください");
    }

    // 実行終了後に履歴を更新
    setExecutionHistories(([currentHistory, ...rest]) => [{ ...currentHistory, isRunning: false }, ...rest]);
  };

  return children({
    isRunning,
    isReady,
    executionHistories,
    activeHistoryIndex,
    runCode,
    setActiveHistoryIndex,
  });
}
