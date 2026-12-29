import type { client } from "@/lib/hono";
import type { InferResponseType } from "hono";

export type SubmissionOverview = InferResponseType<(typeof client.api.dashboard)["submission-overview"]["$get"], 200>;
export type ProblemSummary = SubmissionOverview["problems"][number];
export type LearnerSummary = SubmissionOverview["learners"][number];
