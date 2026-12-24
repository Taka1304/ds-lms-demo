export type OverviewSubmission = {
  id: string;
  userId: string;
  problemId: string;
  status: string;
  score: number | null;
  createdAt: Date;
};

/** correct: 1回でも満点を取った / incorrect: 採点済みだが満点がない / pending: 未採点の提出しかない */
export type AnswerState = "correct" | "incorrect" | "pending";

export type LearnerAnswer = {
  state: AnswerState;
  submitCount: number;
  /** 状態の根拠になる提出。未採点しかないときは null */
  submissionId: string | null;
};

const isEvaluated = (submission: OverviewSubmission) => submission.status === "EVALUATED";
const isPerfect = (submission: OverviewSubmission) => isEvaluated(submission) && submission.score === 100;

const summarizeAnswer = (submissions: OverviewSubmission[]): LearnerAnswer => {
  const submitCount = submissions.length;
  const perfect = submissions.find(isPerfect);
  if (perfect) return { state: "correct", submitCount, submissionId: perfect.id };
  const lastEvaluated = submissions.findLast(isEvaluated);
  if (lastEvaluated) return { state: "incorrect", submitCount, submissionId: lastEvaluated.id };
  return { state: "pending", submitCount, submissionId: null };
};

/**
 * 1つのコースの提出を、問題ごとと学習者ごとに集計する。
 * problems は表示順、submissions は順不同でよい。users と problems にない提出は数えない。
 */
export function summarizeSubmissions<P extends { id: string }, U extends { id: string }>({
  problems,
  users,
  submissions,
}: {
  problems: P[];
  users: U[];
  submissions: OverviewSubmission[];
}) {
  // userId -> problemId -> 古い順の提出
  const grouped = new Map(users.map((user) => [user.id, new Map<string, OverviewSubmission[]>()]));
  const problemIds = new Set(problems.map((problem) => problem.id));
  const targets = submissions
    .filter((submission) => grouped.has(submission.userId) && problemIds.has(submission.problemId))
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  for (const submission of targets) {
    const byProblem = grouped.get(submission.userId);
    byProblem?.set(submission.problemId, [...(byProblem.get(submission.problemId) ?? []), submission]);
  }

  const learners = users.map((user) => {
    const byProblem = grouped.get(user.id) ?? new Map<string, OverviewSubmission[]>();
    const answers: Record<string, LearnerAnswer> = {};
    for (const [problemId, list] of byProblem) answers[problemId] = summarizeAnswer(list);

    const states = Object.values(answers).map((answer) => answer.state);
    const times = [...byProblem.values()].flat().map((submission) => submission.createdAt.getTime());
    return {
      ...user,
      answers,
      correctCount: states.filter((state) => state === "correct").length,
      incorrectCount: states.filter((state) => state === "incorrect").length,
      lastSubmittedAt: times.length > 0 ? new Date(Math.max(...times)) : null,
    };
  });

  const problemSummaries = problems.map((problem) => {
    const lists = [...grouped.values()].flatMap((byProblem) => {
      const list = byProblem.get(problem.id);
      return list ? [list] : [];
    });
    const states = lists.map((list) => summarizeAnswer(list).state);
    // 初回正解率の分母は、1回でも採点された人
    const firstEvaluated = lists.flatMap((list) => list.find(isEvaluated) ?? []);
    return {
      ...problem,
      submitCount: lists.flat().length,
      correctCount: states.filter((state) => state === "correct").length,
      incorrectCount: states.filter((state) => state === "incorrect").length,
      pendingCount: states.filter((state) => state === "pending").length,
      evaluatedCount: firstEvaluated.length,
      firstCorrectCount: firstEvaluated.filter(isPerfect).length,
    };
  });

  return {
    problems: problemSummaries,
    learners,
    pendingSubmissionIds: targets.filter((submission) => !isEvaluated(submission)).map((submission) => submission.id),
  };
}
