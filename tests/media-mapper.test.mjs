import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizePlan } from "../lib/api-adapters.ts";
import { getPlayableVideoSource } from "../lib/utils.ts";

test("maps migrated PlanMedia video fields and selects a playable MP4 source", () => {
  const videoUrl =
    "https://res.cloudinary.com/demo/video/upload/v1712345678/planoka/demo.m3u8";
  const posterUrl =
    "https://res.cloudinary.com/demo/image/upload/v1712345678/planoka/demo.jpg";
  const plan = normalizePlan({
    id: "plan-video",
    media: [
      {
        type: "VIDEO",
        position: 0,
        url: videoUrl,
        posterUrl,
        streamUrl: "https://res.cloudinary.com/demo/video/upload/demo.m3u8",
        processingStatus: "READY",
      },
    ],
  });

  assert.equal(plan.video_url, videoUrl);
  assert.equal(plan.image_url, posterUrl);
  assert.equal(
    getPlayableVideoSource(plan.media?.[0]),
    "https://res.cloudinary.com/demo/video/upload/f_mp4,q_auto,vc_h264,w_720,c_limit/v1712345678/planoka/demo.mp4",
  );
});
