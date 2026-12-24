import { type OverviewSubmission, summarizeSubmissions } from "./summarize";

const problems = [{ id: "p1" }, { id: "p2" }];
const users = [{ id: "u1" }, { id: "u2" }, { id: "u3" }];

let nextId = 0;
const submit = (userId: string, problemId: string, minute: number, score: number | null): OverviewSubmission => ({
  id: `s${++nextId}`,
  userId,
  problemId,
  status: score === null ? "PENDING" : "EVALUATED",
  score,
  createdAt: new Date(2025, 5, 1, 10, minute),
});

describe("summarizeSubmissions", () => {
  it("一度でも満点なら、その後に不正解の提出があっても正解とする", () => {
    const perfect = submit("u1", "p1", 2, 100);
    const { learners, problems: summaries } = summarizeSubmissions({
      problems,
      users,
      submissions: [submit("u1", "p1", 3, 50), perfect, submit("u1", "p1", 1, 0)],
    });
    expect(learners[0].answers.p1).toEqual({ state: "correct", submitCount: 3, submissionId: perfect.id });
    expect(learners[0].lastSubmittedAt).toEqual(new Date(2025, 5, 1, 10, 3));
    // 順不同で渡しても、最も古い提出が初回になる
    expect(summaries[0]).toMatchObject({ submitCount: 3, correctCount: 1, evaluatedCount: 1, firstCorrectCount: 0 });
  });

  it("満点がなければ、最後に採点された提出を根拠に不正解とする", () => {
    const last = submit("u1", "p1", 2, 50);
    const pending = submit("u1", "p1", 3, null);
    const { learners, pendingSubmissionIds } = summarizeSubmissions({
      problems,
      users,
      submissions: [submit("u1", "p1", 1, 0), last, pending],
    });
    expect(learners[0].answers.p1).toEqual({ state: "incorrect", submitCount: 3, submissionId: last.id });
    expect(learners[0].incorrectCount).toBe(1);
    expect(pendingSubmissionIds).toEqual([pending.id]);
  });

  it("未採点だけの人は不正解に数えず、初回正解率の分母にも入れない", () => {
    const { learners, problems: summaries } = summarizeSubmissions({
      problems,
      users,
      submissions: [submit("u1", "p1", 1, null), submit("u2", "p1", 1, null), submit("u2", "p1", 2, 100)],
    });
    expect(learners[0].answers.p1).toMatchObject({ state: "pending", submissionId: null });
    expect(summaries[0]).toMatchObject({
      correctCount: 1,
      incorrectCount: 0,
      pendingCount: 1,
      evaluatedCount: 1,
      firstCorrectCount: 1,
    });
  });

  it("対象外の人と問題の提出は数えず、提出のない人と問題は0件で返す", () => {
    const result = summarizeSubmissions({
      problems,
      users,
      submissions: [submit("admin", "p1", 1, 100), submit("u1", "other", 1, null)],
    });
    expect(result.pendingSubmissionIds).toEqual([]);
    expect(result.problems.map((problem) => problem.submitCount)).toEqual([0, 0]);
    expect(result.learners).toHaveLength(3);
    expect(result.learners[2]).toMatchObject({ answers: {}, correctCount: 0, lastSubmittedAt: null });
  });
});
