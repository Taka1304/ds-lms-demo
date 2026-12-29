import { Hono } from "hono";
import { activityHeatmap } from "~/dashboard/activityHeatmap";
import { submissionOverview } from "~/dashboard/submissionOverview";

export const dashboard = new Hono()
  .get("/activity-heatmap", ...activityHeatmap)
  .get("/submission-overview", ...submissionOverview);
