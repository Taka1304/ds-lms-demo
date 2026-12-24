"use client";

import { Button } from "@/components/ui/button";
import { SubmissionGrader } from "@/features/problems/components/grading-provider";
import { PythonRuntimeProvider } from "@/features/problems/components/python-runtime-provider";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

type Props = {
  submissionIds: string[];
};

type Progress = {
  ids: string[];
  finishedCount: number;
  failedCount: number;
};

const ignoreResult = () => {};

/** 学習者が画面を離れて未採点のまま残った提出を、管理者のブラウザでまとめて採点する */
export function BulkGrader({ submissionIds }: Props) {
  const router = useRouter();
  const [progress, setProgress] = useState<Progress | null>(null);

  if (!progress) {
    if (submissionIds.length === 0) return null;
    return (
      <Button
        size="sm"
        variant="outline"
        className="mt-2 w-fit"
        onClick={() => setProgress({ ids: submissionIds, finishedCount: 0, failedCount: 0 })}
      >
        まとめて採点する
      </Button>
    );
  }

  const { ids, finishedCount } = progress;

  const handleFinish = (_submissionId: string, title: string | null) => {
    const next = {
      ids,
      finishedCount: finishedCount + 1,
      failedCount: progress.failedCount + (title === null ? 1 : 0),
    };
    if (next.finishedCount < ids.length) {
      setProgress(next);
      return;
    }
    setProgress(null);
    if (next.failedCount > 0) toast.error(`${ids.length}件のうち${next.failedCount}件を採点できませんでした`);
    else toast.success(`${ids.length}件の採点が完了しました`);
    router.refresh();
  };

  return (
    <>
      <p className="text-xs text-muted-foreground" aria-live="polite">
        採点中 {finishedCount} / {ids.length}件(このページを開いたままにしてください)
      </p>
      <PythonRuntimeProvider>
        {/* 前の人のコードが残した変数などの影響を受けないように、提出ごとに Python を起動し直す */}
        <SubmissionGrader
          key={ids[finishedCount]}
          submissionId={ids[finishedCount]}
          onResult={ignoreResult}
          onFinish={handleFinish}
        />
      </PythonRuntimeProvider>
    </>
  );
}
