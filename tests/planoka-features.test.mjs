import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  extractFeedSessionHeader,
  generateUuid,
  isValidUuid,
} from "../lib/feed-session.ts";
import {
  buildPlanMediaPayload,
  reorderMediaItems,
  sanitizePlanMediaForUpdate,
} from "../lib/media-builder.ts";
import {
  extractPlansArray,
  mapPlanMedia,
  normalizePlan,
  normalizeReelsFeedResponse,
} from "../lib/api-adapters.ts";
import { getPlayableVideoSource } from "../lib/utils.ts";

describe("Feed Session & Headers", () => {
  it("génère un UUID v4 valide et extrait X-Feed-Session-Id", () => {
    const id = generateUuid();
    assert.equal(isValidUuid(id), true);
    assert.equal(isValidUuid("not-a-uuid"), false);

    assert.equal(extractFeedSessionHeader({ "x-feed-session-id": id }), id);
    assert.equal(extractFeedSessionHeader({ "X-Feed-Session-Id": id }), id);
    assert.equal(extractFeedSessionHeader({ "x-feed-session-id": "invalid" }), null);
  });
});

describe("Mapping des médias ordonnés (création / édition de plan)", () => {
  it("refuse d'envoyer simultanément une vidéo et des photos", () => {
    assert.throws(
      () =>
        buildPlanMediaPayload(
          [{ url: "https://cdn.test/photo.jpg" }],
          { url: "https://cdn.test/video.mp4" }
        ),
      /jamais les deux/
    );
  });

  it("refuse plus de 10 photos", () => {
    const photos = Array.from({ length: 11 }, (_, i) => ({
      url: `https://cdn.test/p${i}.jpg`,
    }));
    assert.throws(() => buildPlanMediaPayload(photos), /Maximum 10 photos/);
  });

  it("réordonne les photos et génère des positions uniques à partir de 0", () => {
    const reordered = reorderMediaItems(
      [
        { url: "https://cdn.test/a.jpg", publicId: "a" },
        { url: "https://cdn.test/b.jpg", publicId: "b" },
        { url: "https://cdn.test/c.jpg", publicId: "c" },
      ],
      2,
      0
    );
    const media = buildPlanMediaPayload(reordered);
    assert.deepEqual(
      media.map((m) => ({ url: m.url, position: m.position, type: m.type })),
      [
        { url: "https://cdn.test/c.jpg", position: 0, type: "PHOTO" },
        { url: "https://cdn.test/a.jpg", position: 1, type: "PHOTO" },
        { url: "https://cdn.test/b.jpg", position: 2, type: "PHOTO" },
      ]
    );
  });

  it("construit un média vidéo avec durationMs, streamUrl et posterUrl", () => {
    const media = buildPlanMediaPayload([], {
      url: "https://cdn.test/video.mp4",
      publicId: "vid-1",
      width: 1080,
      height: 1920,
      streamUrl: "https://cdn.test/video.m3u8",
      posterUrl: "https://cdn.test/poster.jpg",
      durationMs: 12500,
    });
    assert.equal(media.length, 1);
    assert.equal(media[0].type, "VIDEO");
    assert.equal(media[0].position, 0);
    assert.equal(media[0].durationMs, 12500);
    assert.equal(media[0].streamUrl, "https://cdn.test/video.m3u8");
  });
});

describe("Adaptateurs API ({ success, data, timestamp })", () => {
  it("extrait les plans recommandés avec source et médias ordonnés", () => {
    const plans = extractPlansArray({
      success: true,
      timestamp: "2026-12-14T10:00:00Z",
      data: [
        {
          id: "plan-1",
          titre: "Brunch Bonanjo",
          description: "Super brunch dimanche",
          ville: "Douala",
          source: "INTEREST",
          showInReels: true,
          reelFormat: "PHOTOS",
          media: [
            { type: "PHOTO", position: 1, url: "https://cdn.test/2.jpg" },
            { type: "PHOTO", position: 0, url: "https://cdn.test/1.jpg" },
          ],
        },
      ],
    });

    assert.equal(plans.length, 1);
    assert.equal(plans[0].source, "INTEREST");
    assert.equal(plans[0].show_in_reels, true);
    assert.equal(plans[0].reel_format, "PHOTOS");
    assert.deepEqual(plans[0].images, ["https://cdn.test/1.jpg", "https://cdn.test/2.jpg"]);
  });

  it("reste compatible avec les réponses historiques sans champ media", () => {
    const legacy = normalizePlan({
      id: "legacy-1",
      titre: "Ancien plan",
      description: "Description legacy",
      ville: "Yaoundé",
      images: ["https://cdn.test/legacy.jpg"],
    });

    it("mappe media[] une seule fois et préfère la source vidéo originale au HLS", () => {
      const rawVideo = {
        type: "VIDEO",
        position: 0,
        url: "https://res.cloudinary.com/demo/video/upload/v1/plan.mp4",
        streamUrl: "https://res.cloudinary.com/demo/video/upload/v1/plan.m3u8",
        posterUrl: "https://res.cloudinary.com/demo/video/upload/v1/plan.jpg",
        processingStatus: "READY",
      };
      const media = mapPlanMedia([rawVideo]);
      const plan = normalizePlan({ id: "video-plan", media: [rawVideo], reelFormat: "VIDEO" });

      assert.equal(media?.[0].type, "VIDEO");
      assert.equal(plan.video_url, rawVideo.url);
      assert.equal(plan.media?.[0].streamUrl, rawVideo.streamUrl);
      assert.equal(
        getPlayableVideoSource(media?.[0]),
        "https://res.cloudinary.com/demo/video/upload/f_mp4,q_auto,vc_h264,w_720,c_limit/v1/plan.mp4"
      );
    });

    it("ne transmet jamais un HLS non pris en charge au lecteur vidéo natif", () => {
      assert.equal(
        getPlayableVideoSource({
          url: "https://cdn.test/reel.m3u8",
          streamUrl: "https://cdn.test/reel.mp4",
        }),
        "https://cdn.test/reel.mp4"
      );
      assert.equal(
        getPlayableVideoSource({ url: "https://cdn.test/reel.m3u8" }),
        undefined
      );
    });
    assert.equal(legacy.image_url, "https://cdn.test/legacy.jpg");
    assert.equal(legacy.media_type, "image");
  });

  it("normalise la réponse GET /api/reels/feed", () => {
    const sid = generateUuid();
    const res = normalizeReelsFeedResponse(
      {
        success: true,
        data: {
          page: 2,
          sessionId: sid,
          items: [
            {
              planId: "p-reel-1",
              reelFormat: "VIDEO",
              media: [
                {
                  url: "https://cdn.test/raw.mp4",
                  streamUrl: "https://cdn.test/hls.m3u8",
                  posterUrl: "https://cdn.test/poster.jpg",
                  type: "VIDEO",
                  durationMs: 15000,
                },
              ],
              title: "Soirée Kribi",
              ville: "Kribi",
              categories: [{ id: "cat-3", nomFr: "Sorties", slug: "sorties" }],
              counters: { boosts: 12, favorites: 4, comments: 2, shares: 1 },
              viewerState: { boosted: true, favorited: false },
              source: "DISCOVERY",
            },
          ],
        },
      },
      null
    );

    assert.equal(res.page, 2);
    assert.equal(res.sessionId, sid);
    assert.equal(res.items.length, 1);
    assert.equal(res.items[0].media[0].streamUrl, "https://cdn.test/hls.m3u8");
    assert.equal(res.items[0].viewerState.boosted, true);
    assert.equal(res.items[0].source, "DISCOVERY");
  });

  it("nettoie processingStatus et réindexe position lors d'une mise à jour de médias", () => {
    const cleaned = sanitizePlanMediaForUpdate([
      {
        type: "PHOTO",
        position: 5,
        url: "https://cdn.test/1.jpg",
        publicId: "planoka/u/1",
        processingStatus: "READY",
      },
      {
        type: "VIDEO",
        position: 9,
        url: "https://cdn.test/v.mp4",
        streamUrl: "https://cdn.test/v.m3u8",
        posterUrl: "https://cdn.test/v.jpg",
        processingStatus: "PROCESSING",
      },
    ]);

    assert.equal(cleaned.length, 2);
    assert.equal(cleaned[0].position, 0);
    assert.equal(cleaned[1].position, 1);
    assert.equal("processingStatus" in cleaned[0], false);
    assert.equal("processingStatus" in cleaned[1], false);
    assert.equal(cleaned[1].streamUrl, "https://cdn.test/v.m3u8");
  });
});
