"use client";

import { Button } from "@/components/ui/button";
import { TestResultItem } from "@/features/problems/components/test-result-item";
import { useEffect } from "react";
import { useGrading } from "./grading-provider";

type Props = {
  submissionId: string;
};

/** 未採点の提出の採点状況を表示する。採点は GradingProvider が行い、終わるとページが更新される */
const EvaluationResultContainer = ({ submissionId }: Props) => {
  const grading = useGrading();
  const enqueue = grading?.enqueue;

  useEffect(() => {
    enqueue?.(submissionId);
  }, [enqueue, submissionId]);

  if (grading?.failedIds.includes(submissionId)) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4">
        <p className="text-lg text-muted-foreground">採点できませんでした。</p>
        <Button variant="outline" onClick={() => enqueue?.(submissionId)}>
          もう一度採点する
        </Button>
      </div>
    );
  }

  const results = grading?.current?.submissionId === submissionId ? grading.current.results : [];

  return (
    <>
      {results.map((result) => (
        <TestResultItem
          key={result.id}
          index={result.index}
          result={result}
          testCase={{ input: result.input, output: result.expectedOutput, isHidden: result.isHidden }}
        />
      ))}
      <div className="flex h-full items-center justify-center">
        <p className="text-lg text-muted-foreground">採点中... 他のページに移動しても採点は続きます</p>
      </div>
    </>
  );
};

export default EvaluationResultContainer;
