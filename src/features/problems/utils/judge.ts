import type { TestResult } from "../types";
import type { PythonRunResult } from "./python-runner";

/** 実行結果を、期待される出力と比べて判定する。前後の空白は無視する */
export const judge = (
  { stdout, stderr, isTimeout }: PythonRunResult,
  expectedOutput: string,
): Exclude<TestResult["status"], "CE"> => {
  if (isTimeout) return "TLE";
  if (stderr.trim() !== "") return "RE";
  if (expectedOutput.length === 0 || stdout.length === 0) return "RE";
  return stdout.trim() === expectedOutput.trim() ? "AC" : "WA";
};
