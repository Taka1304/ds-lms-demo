"use client";

import type { ConvertDateToString } from "@/types/utils";
import type { TestCase } from "@prisma/client";
import { useEffect, useRef } from "react";
import { usePython } from "react-py";
import type { TestResult } from "../types";
import { NETWORK_GUARD_READY, networkGuardCode } from "../utils/network-guard";

export type TestCaseWithStringDate = ConvertDateToString<TestCase>;

const READY_TIMEOUT_MS = 60_000;
const GUARD_TIMEOUT_MS = 5_000;

type RunOptions = {
  code: string;
  testCases: TestCaseWithStringDate[];
  timeLimit: number; // ミリ秒
  onResult?: (result: TestResult) => void;
};

/**
 * ブラウザ内の Python でテストケースを順に実行するフック。
 * 実行中に画面を離れた場合は、誤った結果を返さないように例外を投げる。
 */
export function usePythonTestRunner() {
  const { runPython, sendInput, isReady, isAwaitingInput, stderr, stdout, interruptExecution } = usePython();
  const nextInputRef = useRef<string[]>([]);
  const nextInputIndexRef = useRef(0);
  const stdoutRef = useRef<string>("");
  const stderrRef = useRef<string>("");
  const runPythonRef = useRef(runPython);
  const isReadyRef = useRef(isReady);
  const mountedRef = useRef(true);

  // 実行中の非同期処理から最新の値を参照する
  stdoutRef.current = stdout;
  stderrRef.current = stderr;
  runPythonRef.current = runPython;
  isReadyRef.current = isReady;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // initialize Python interpreter
  useEffect(() => {
    navigator.serviceWorker
      .register("/react-py-sw.js")
      .catch((err) => console.error("Service Worker registration failed: ", err));
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: <explanation>
  useEffect(() => {
    if (isAwaitingInput) {
      const inputText =
        nextInputRef.current.length < nextInputIndexRef.current ? "" : nextInputRef.current[nextInputIndexRef.current];

      sendInput(inputText);
      nextInputIndexRef.current += 1;
    }
  }, [isAwaitingInput, nextInputRef.current, sendInput]);

  const assertMounted = () => {
    if (!mountedRef.current) throw new Error("Execution was aborted");
  };

  // TLE で Worker を作り直した後は、読み込みが終わるまで次のテストケースを待たせる
  const waitUntilReady = async () => {
    const deadline = Date.now() + READY_TIMEOUT_MS;
    while (!isReadyRef.current) {
      assertMounted();
      if (Date.now() > deadline) throw new Error("Python runtime is not ready");
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  };

  // 通信の制限を確認できないまま提出されたコードを実行しないように、失敗したら例外を投げる
  const applyNetworkGuard = async () => {
    stdoutRef.current = "";
    await runPythonRef.current(networkGuardCode);
    const deadline = Date.now() + GUARD_TIMEOUT_MS;
    while (stdoutRef.current.trim() !== NETWORK_GUARD_READY) {
      assertMounted();
      if (Date.now() > deadline) throw new Error("Failed to apply the network guard");
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
  };

  const runTestCases = async ({ code, testCases, timeLimit, onResult }: RunOptions): Promise<TestResult[]> => {
    const results: TestResult[] = [];
    for (const [index, testCase] of testCases.entries()) {
      await waitUntilReady();
      // TLE で Worker が作り直されることがあるため、毎回実行する(適用済みなら何もしない)
      await applyNetworkGuard();

      // 入力を設定
      nextInputRef.current = testCase.input.split(/\r\n|\n/);
      nextInputIndexRef.current = 0;

      const result = await executeTestCase(code, testCase, index, timeLimit);
      assertMounted();
      results.push(result);
      onResult?.(result);
    }
    return results;
  };

  // テストケースを実行する関数
  const executeTestCase = async (
    code: string,
    testCase: TestCaseWithStringDate,
    index: number,
    timeLimit: number,
  ): Promise<TestResult> => {
    try {
      // 標準出力とエラーログをリセット
      stdoutRef.current = "";
      stderrRef.current = "";

      let timeoutId: NodeJS.Timeout | null = null;

      await Promise.race([
        runPythonRef.current(code),
        new Promise((_, reject) => {
          timeoutId = setTimeout(() => {
            // 画面を離れた後は、結果が破棄されるので Worker を作り直さない
            if (mountedRef.current) {
              isReadyRef.current = false;
              interruptExecution();
            }
            reject(new Error("Execution timed out", { cause: "TLE" }));
          }, timeLimit);
        }),
      ]);

      timeoutId && clearTimeout(timeoutId); // タイマーをキャンセル

      // 出力が終わるまで待機
      await waitForOutput();

      // 出力を評価
      let status: "AC" | "WA" | "CE" | "RE" | "TLE" = "RE";

      if (stderrRef.current.trim() !== "") {
        status = "RE"; // 実行エラー
      } else if (
        testCase.output.length > 0 &&
        stdoutRef.current.length > 0 &&
        stdoutRef.current.trim() === testCase.output.trim()
      ) {
        status = "AC"; // 正解
      } else if (
        testCase.output.length > 0 &&
        stdoutRef.current.length > 0 &&
        stdoutRef.current.trim() !== testCase.output.trim()
      ) {
        status = "WA"; // 不正解
      }

      return {
        id: testCase.id,
        index: index + 1,
        status: status,
        input: testCase.input,
        expectedOutput: testCase.output,
        actualOutput: stdoutRef.current.trim(),
        errorLog: stderrRef.current.trim(),
        isHidden: testCase.isHidden,
      };
    } catch (error) {
      if (error instanceof Error && error.message === "Execution timed out") {
        return {
          id: testCase.id,
          index: index + 1,
          status: "TLE" as const,
          input: testCase.input,
          expectedOutput: testCase.output,
          actualOutput: stdoutRef.current.trim(),
          errorLog: error.message,
          isHidden: testCase.isHidden,
        };
      }
      return {
        id: testCase.id,
        index: index + 1,
        status: "RE" as const,
        input: testCase.input,
        expectedOutput: testCase.output,
        actualOutput: stdoutRef.current.trim(),
        errorLog: error instanceof Error ? error.message : "Unknown error",
        isHidden: testCase.isHidden,
      };
    }
  };

  // 出力を待機する関数
  const waitForOutput = async (): Promise<string> => {
    return new Promise((resolve) => {
      let lastStdout = stdoutRef.current;
      let lastStderr = stderrRef.current;
      let stableTime = 0;

      const timeout = setTimeout(() => {
        resolve(stdoutRef.current.trim()); // タイムアウト時に現在の出力を返す
      }, 1000); // 1秒でタイムアウト

      const interval = setInterval(() => {
        // 出力が変化しているか確認
        if (stdoutRef.current !== lastStdout || stderrRef.current !== lastStderr) {
          lastStdout = stdoutRef.current;
          lastStderr = stderrRef.current;
          stableTime = 0; // 安定時間をリセット
        } else {
          stableTime += 100; // 安定時間を増加
        }

        // 出力が0.5秒間変化しなかった場合に終了
        if (stableTime >= 500) {
          clearInterval(interval);
          clearTimeout(timeout);
          resolve(stdoutRef.current.trim());
        }
      }, 100); // 100msごとにチェック
    });
  };

  return { isReady, runTestCases };
}
