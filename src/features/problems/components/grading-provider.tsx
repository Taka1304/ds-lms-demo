"use client";

import { client } from "@/lib/hono";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { usePythonTestRunner } from "../hooks/use-python-test-runner";
import type { TestResult } from "../types";
import { PythonRuntimeProvider } from "./python-runtime-provider";

type GradingContextValue = {
  /** 採点中の提出と、そこまでに終わったテストケースの結果 */
  current: { submissionId: string; results: TestResult[] } | null;
  failedIds: string[];
  /** 提出を採点待ちの先頭に加える */
  enqueue: (submissionId: string) => void;
};

const GradingContext = createContext<GradingContextValue | null>(null);

/** 学習者向け画面の外では null を返す */
export const useGrading = () => useContext(GradingContext);

/**
 * 未採点の提出をブラウザ内で採点し、結果を保存する。
 * 画面を移動しても採点が続くように、ページではなく共通レイアウトに置く。
 * タブを閉じて中断した提出は、次に学習者向け画面を開いたときに採点する。
 */
export function GradingProvider({ children }: { children: React.ReactNode }) {
  const [queue, setQueue] = useState<string[]>([]);
  const [failedIds, setFailedIds] = useState<string[]>([]);
  const [results, setResults] = useState<TestResult[]>([]);
  // 採点中の提出。先頭に割り込みがあっても、終わるまでは切り替えない
  const [currentId, setCurrentId] = useState<string | null>(null);
  const announceIdsRef = useRef(new Set<string>());
  const router = useRouter();
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  const enqueue = useCallback((submissionId: string) => {
    announceIdsRef.current.add(submissionId);
    setFailedIds((prev) => prev.filter((id) => id !== submissionId));
    setQueue((prev) => [submissionId, ...prev.filter((id) => id !== submissionId)]);
  }, []);

  // 前回までに採点されなかった提出を拾う
  useEffect(() => {
    const loadPendingSubmissions = async () => {
      const res = await client.api.submissions.$get({ query: { status: "PENDING", limit: "100", offset: "0" } });
      if (!res.ok) return;
      const ids = (await res.json()).map((submission) => submission.id);
      setQueue((prev) => [...prev, ...ids.filter((id) => !prev.includes(id))]);
    };
    loadPendingSubmissions().catch((error) => console.error("Error loading pending submissions:", error));
  }, []);

  useEffect(() => {
    if (currentId === null && queue.length > 0) {
      setResults([]);
      setCurrentId(queue[0]);
    }
  }, [currentId, queue]);

  const handleResult = useCallback((result: TestResult) => setResults((prev) => [...prev, result]), []);

  const handleFinish = useCallback(
    (submissionId: string, title: string | null) => {
      setQueue((prev) => prev.filter((id) => id !== submissionId));
      setCurrentId(null);
      if (title === null) {
        setFailedIds((prev) => [...prev, submissionId]);
        return;
      }

      const submissionPath = `/students/submissions/${submissionId}`;
      if (announceIdsRef.current.has(submissionId)) {
        toast.success(`「${title}」の採点が完了しました`, {
          id: "grading",
          action:
            pathnameRef.current === submissionPath
              ? undefined
              : { label: "結果を見る", onClick: () => router.push(submissionPath) },
        });
      }
      // 解答中の画面は、入力中の内容に影響しないように更新しない
      if (!pathnameRef.current.endsWith("/challenge")) router.refresh();
    },
    [router],
  );

  const value = useMemo(
    () => ({ current: currentId ? { submissionId: currentId, results } : null, failedIds, enqueue }),
    [currentId, results, failedIds, enqueue],
  );

  return (
    <PythonRuntimeProvider>
      <GradingContext.Provider value={value}>
        {children}
        {/* Python の読み込みは重いため、未採点の提出があるときだけ起動する */}
        {queue.length > 0 && (
          <SubmissionGrader submissionId={currentId} onResult={handleResult} onFinish={handleFinish} />
        )}
      </GradingContext.Provider>
    </PythonRuntimeProvider>
  );
}

/** 初回アクセスでは、Service Worker が有効になるまで少し時間がかかる */
const waitForServiceWorker = async () => {
  for (let i = 0; i < 50 && !navigator.serviceWorker.controller; i++) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return navigator.serviceWorker.controller !== null;
};

type SubmissionGraderProps = {
  submissionId: string | null;
  onResult: (result: TestResult) => void;
  /** 採点できなかったときは title が null になる */
  onFinish: (submissionId: string, title: string | null) => void;
};

/** 提出を1件ずつ採点する。画面には何も表示しない */
export function SubmissionGrader({ submissionId, onResult, onFinish }: SubmissionGraderProps) {
  const { isReady, runTestCases } = usePythonTestRunner();
  const startedIdRef = useRef<string | null>(null);

  const grade = async (id: string): Promise<string> => {
    const param = { submission_id: id };
    const res = await client.api.submissions[":submission_id"].$get({ param });
    if (res.status !== 200) throw new Error("Failed to fetch submission");
    const { code, problem, status } = await res.json();
    // 別のタブで採点済み
    if (status !== "PENDING") return problem.title;
    if (problem.testCases.length === 0) throw new Error("No test cases");
    // Service Worker を経由しないと標準入力を渡せず、誤って不正解になる
    if (!(await waitForServiceWorker())) throw new Error("Service Worker is not active");

    const results = await runTestCases({
      code,
      testCases: problem.testCases,
      timeLimit: problem.timeLimit * 1000,
      onResult,
    });

    const updateRes = await client.api.submissions[":submission_id"].$patch({
      param,
      json: {
        status: "EVALUATED",
        score: (results.filter((result) => result.status === "AC").length / results.length) * 100,
        TestResult: results.map((result) => ({
          testCaseId: result.id,
          status: result.status,
          output: result.actualOutput,
          error: result.errorLog ?? "",
        })),
      },
    });
    if (updateRes.status !== 200) throw new Error("Failed to update submission");
    return problem.title;
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: 提出ごとに1回だけ採点する
  useEffect(() => {
    if (!isReady || !submissionId || startedIdRef.current === submissionId) return;
    startedIdRef.current = submissionId;
    grade(submissionId)
      .catch((error) => {
        console.error("Error grading submission:", error);
        return null;
      })
      .then((title) => {
        startedIdRef.current = null; // 失敗した提出をもう一度採点できるようにする
        onFinish(submissionId, title);
      });
  }, [isReady, submissionId]);

  return null;
}
