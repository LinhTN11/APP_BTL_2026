import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { createFirestoreApp } from "../src/firestore/app.js";
import { demoIds } from "../src/firestore/seed.js";
import type { AiCompletionRequest, AiProvider } from "../src/providers/openrouter.js";

const host = process.env.FIRESTORE_EMULATOR_HOST;
const opts = {
  skip: host
    ? false
    : "Actual Firestore emulator required: set FIRESTORE_EMULATOR_HOST explicitly.",
};

function mockAiProvider(calls: AiCompletionRequest[] = []): AiProvider {
  return {
    model: "mock/free-model:free",
    mode: "real",
    async complete(req) {
      calls.push(req);
      const system = req.messages[0]?.content ?? "";
      if (system.includes("phân loại rủi ro")) {
        return {
          content: JSON.stringify({
            flagged: true,
            severity: "high",
            reason: "Phát hiện yêu cầu chuyển tiền đáng ngờ",
          }),
          model: "mock/free-model:free",
          mode: "real",
        };
      }
      if (system.includes("mở lời") || system.includes("trả lời")) {
        return {
          content: JSON.stringify({
            suggestions: [
              "Gợi ý 1 từ AI",
              "Gợi ý 2 từ AI",
              "Gợi ý 3 từ AI",
            ],
          }),
          model: "mock/free-model:free",
          mode: "real",
        };
      }
      if (system.includes("thống kê mã lý do")) {
        return {
          content: JSON.stringify({
            insights: ["Bạn thường ưu tiên sự đồng điệu về mục đích hẹn hò."],
          }),
          model: "mock/free-model:free",
          mode: "real",
        };
      }
      return {
        content: "Chào bạn, mình là AI luyện tập đây!",
        model: "mock/free-model:free",
        mode: "real",
      };
    },
  };
}

async function fixture(extra: Record<string, any> = {}) {
  const dir = await mkdtemp(join(tmpdir(), "gap-firestore-ext-"));
  const namespace = `ext-${randomUUID().slice(0, 8)}`;
  const options = {
    projectId: "demo-app-cuoi-ky",
    emulatorHost: host,
    namespace,
    dataDir: dir,
    demoMode: true,
    seedDemo: true,
    ...extra,
  };
  const app = await createFirestoreApp(options);
  const call = (method: any, url: string, token?: string, payload?: any) =>
    app.inject({
      method,
      url,
      headers: token ? { authorization: `Bearer ${token}` } : {},
      ...(payload === undefined ? {} : { payload }),
    });
  const login = async (account: string) =>
    (await call("POST", "/v1/demo/sessions", undefined, { account })).json()
      .data;
  return {
    app,
    dir,
    options,
    call,
    login,
    close: async () => {
      await app.firestore.db.recursiveDelete(app.firestore.root);
      await app.close();
      await rm(dir, { recursive: true, force: true });
    },
  };
}

test(
  "F13 + F36: advanced filter entitlement, Gold curated picks, Super Like quota, and sent-likes privacy",
  opts,
  async () => {
    const f = await fixture();
    try {
      const a = await f.login("A");
      const b = await f.login("B");
      const c = await f.login("C");

      const plans = await f.call("GET", "/v1/plans", a.token);
      assert.equal(plans.statusCode, 200);
      assert.equal(plans.json().data.billingMode, "demo");
      assert.equal(plans.json().data.plans.length, 3);

      // Free plan cannot set non-null advanced filters, curated picks, super-likes, or sent-likes.
      assert.equal(
        (
          await f.call("PATCH", "/v1/me/preferences", a.token, {
            advancedFilters: { heightCm: undefined, minHeightCm: 165 },
          })
        ).statusCode,
        403
      );
      // Clearing advanced filters with null remains allowed on free.
      assert.equal(
        (
          await f.call("PATCH", "/v1/me/preferences", a.token, {
            advancedFilters: { minHeightCm: null },
          })
        ).statusCode,
        200
      );
      assert.equal(
        (await f.call("GET", "/v1/me/curated-picks", a.token)).statusCode,
        403
      );
      assert.equal(
        (await f.call("GET", "/v1/me/sent-likes", a.token)).statusCode,
        403
      );
      assert.equal(
        (
          await f.call("POST", "/v1/super-likes", a.token, {
            targetUserId: demoIds.B,
          })
        ).statusCode,
        403
      );

      // Upgrade A to Plus (idempotent + conflict check).
      const purchaseId = randomUUID();
      const plus1 = await f.call("POST", "/v1/demo/purchases", a.token, {
        plan: "plus",
        clientPurchaseId: purchaseId,
      });
      assert.equal(plus1.statusCode, 200);
      assert.equal(plus1.json().data.plan, "plus");
      const plusRetry = await f.call("POST", "/v1/demo/purchases", a.token, {
        plan: "plus",
        clientPurchaseId: purchaseId,
      });
      assert.equal(plusRetry.statusCode, 200);
      assert.equal(plusRetry.json().data.purchaseId, plus1.json().data.purchaseId);
      assert.equal(
        (
          await f.call("POST", "/v1/demo/purchases", a.token, {
            plan: "gold",
            clientPurchaseId: purchaseId,
          })
        ).statusCode,
        409
      );

      // Set all 6 advanced fields on B and C so F13 filtering is verified.
      await f.call("PATCH", "/v1/me/profile", b.token, {
        datingGoal: "relationship",
        interests: ["coffee", "books"],
        advanced: {
          children: "none",
          heightCm: 170,
          education: "Đại học",
          religion: "Không",
          hometown: "Hà Nội",
        },
      });
      await f.call("PATCH", "/v1/me/profile", c.token, {
        datingGoal: "casual",
        interests: ["music"],
        advanced: {
          children: "have",
          heightCm: 158,
          education: "Cao đẳng",
          religion: "Phật giáo",
          hometown: "Đà Nẵng",
        },
      });
      assert.equal(
        (
          await f.call("PATCH", "/v1/me/preferences", a.token, {
            genders: ["female", "male", "other"],
            advancedFilters: {
              datingGoal: "relationship",
              children: "none",
              minHeightCm: 165,
              maxHeightCm: 180,
              education: "đại học",
              religion: "không",
              hometown: "hà nội",
            },
          })
        ).statusCode,
        200
      );
      const discFiltered = await f.call("GET", "/v1/discovery", a.token);
      assert.equal(discFiltered.statusCode, 200);
      assert.deepEqual(
        discFiltered.json().data.map((p: any) => p.userId),
        [demoIds.B]
      );

      // Plus has 1 Super Like/day, still no Gold curated-picks/sent-likes.
      assert.equal(
        (await f.call("GET", "/v1/me/curated-picks", a.token)).statusCode,
        403
      );
      const sl1 = await f.call("POST", "/v1/super-likes", a.token, {
        targetUserId: demoIds.B,
      });
      assert.equal(sl1.statusCode, 200);
      assert.equal(sl1.json().data.superLikesRemaining, 0);
      // Idempotent retry does not consume quota again.
      const sl1Retry = await f.call("POST", "/v1/super-likes", a.token, {
        targetUserId: demoIds.B,
      });
      assert.equal(sl1Retry.statusCode, 200);
      assert.equal(sl1Retry.json().data.swipeId, sl1.json().data.swipeId);
      // Second different target exceeds Plus quota (1/day).
      assert.equal(
        (
          await f.call("POST", "/v1/super-likes", a.token, {
            targetUserId: demoIds.C,
          })
        ).statusCode,
        429
      );

      // Upgrade A to Gold.
      const goldRes = await f.call("POST", "/v1/demo/purchases", a.token, {
        plan: "gold",
        clientPurchaseId: randomUUID(),
      });
      assert.equal(goldRes.statusCode, 200);
      const ent = (await f.call("GET", "/v1/me/entitlements", a.token)).json()
        .data;
      assert.equal(ent.plan, "gold");
      assert.equal(ent.superLikesUsedToday, 1);
      assert.equal(ent.superLikesRemaining, 4);

      const picks = await f.call("GET", "/v1/me/curated-picks", a.token);
      assert.equal(picks.statusCode, 200);
      assert.ok(picks.json().data.length >= 1);

      // B likes A back -> matches A's super_like.
      const matchRes = await f.call("POST", "/v1/swipes", b.token, {
        targetUserId: demoIds.A,
        action: "like",
      });
      assert.equal(matchRes.statusCode, 200);
      assert.ok(matchRes.json().data.match);

      // A likes C and D, then blocks C -> sent-likes must exclude C.
      await f.call("POST", "/v1/swipes", a.token, {
        targetUserId: demoIds.C,
        action: "like",
      });
      await f.call("POST", "/v1/swipes", a.token, {
        targetUserId: demoIds.D,
        action: "like",
      });
      await f.call("POST", "/v1/blocks", a.token, { targetUserId: demoIds.C });
      const sentLikes = await f.call("GET", "/v1/me/sent-likes", a.token);
      assert.equal(sentLikes.statusCode, 200);
      const sentIds = sentLikes
        .json()
        .data.map((item: any) => item.targetProfile.userId);
      assert.ok(!sentIds.includes(demoIds.C));
      assert.ok(sentIds.includes(demoIds.B));
      assert.ok(sentIds.includes(demoIds.D));

      // Live mode rejects demo purchases (503) and unconfigured AI (503) for a real user.
      const { hash } = await import("../src/firestore/context.js");
      const live = await createFirestoreApp({
        ...f.options,
        demoMode: false,
        seedDemo: false,
        openRouter: { apiKey: "" },
      });
      try {
        const realUserId = randomUUID();
        const realToken = randomUUID();
        const realTargetId = randomUUID();
        const realTargetMediaId = randomUUID();
        const seedTargetProfile = (
          await live.firestore.ref("profiles", demoIds.B).get()
        ).data()!;
        await live.firestore.ref("users", realUserId).set({
          id: realUserId,
          accountStatus: "active",
          createdAt: new Date().toISOString(),
        });
        await live.firestore.ref("sessions", hash(realToken)).set({
          userId: realUserId,
          expiresAt: Date.now() + 60_000,
          revokedAt: null,
        });
        await live.firestore.ref("users", realTargetId).set({
          id: realTargetId,
          accountStatus: "active",
          createdAt: new Date().toISOString(),
        });
        await live.firestore.ref("profiles", realTargetId).set({
          ...seedTargetProfile,
          userId: realTargetId,
          mediaIds: [realTargetMediaId],
        });
        await live.firestore.ref("media", realTargetMediaId).set({
          id: realTargetMediaId,
          userId: realTargetId,
          scope: "profile",
          kind: "image",
          position: 0,
        });
        assert.equal(
          (
            await live.inject({
              method: "POST",
              url: "/v1/demo/purchases",
              headers: { authorization: `Bearer ${realToken}` },
              payload: { plan: "gold", clientPurchaseId: randomUUID() },
            })
          ).statusCode,
          503
        );
        assert.equal(
          (
            await live.inject({
              method: "POST",
              url: "/v1/ai/openers",
              headers: { authorization: `Bearer ${realToken}` },
              payload: { targetUserId: demoIds.B, consent: true },
            })
          ).statusCode,
          404
        );
        assert.equal(
          (
            await live.inject({
              method: "POST",
              url: "/v1/ai/openers",
              headers: { authorization: `Bearer ${realToken}` },
              payload: { targetUserId: realTargetId, consent: true },
            })
          ).statusCode,
          503
        );
      } finally {
        await live.close();
      }
    } finally {
      await f.close();
    }
  }
);

test(
  "F37: in-chat date plans, state machine, third-user deny, and RFC 5545 .ics export",
  opts,
  async () => {
    const f = await fixture();
    try {
      const a = await f.login("A");
      const b = await f.login("B");
      const c = await f.login("C");
      await f.call("POST", "/v1/swipes", a.token, {
        targetUserId: demoIds.B,
        action: "like",
      });
      const matchId = (
        await f.call("POST", "/v1/swipes", b.token, {
          targetUserId: demoIds.A,
          action: "like",
        })
      ).json().data.match.id;

      const calStatus = await f.call("GET", "/v1/me/calendar/status", a.token);
      assert.equal(calStatus.statusCode, 200);
      assert.equal(calStatus.json().data.exportIcs.mode, "real");
      assert.equal(calStatus.json().data.googleCalendarSync.mode, "unavailable");

      // Invalid timezone rejected.
      assert.equal(
        (
          await f.call("POST", "/v1/date-plans", a.token, {
            matchId,
            title: "Cà phê",
            scheduledAt: "2026-12-20T10:00:00.000Z",
            timezone: "Mars/Olympus",
          })
        ).statusCode,
        400
      );

      const reqId = randomUUID();
      const created = await f.call("POST", "/v1/date-plans", a.token, {
        matchId,
        title: "Cà phê chiều cuối tuần",
        scheduledAt: "2026-12-20T09:00:00.000Z",
        durationMinutes: 90,
        timezone: "Asia/Ho_Chi_Minh",
        locationName: "Quán Cà Phê Sài Gòn",
        notes: "Gặp ở bàn gần cửa sổ",
        clientRequestId: reqId,
      });
      assert.equal(created.statusCode, 200, created.body);
      const planId = created.json().data.id;
      assert.equal(created.json().data.status, "proposed");

      // Idempotent retry & conflict.
      const retry = await f.call("POST", "/v1/date-plans", a.token, {
        matchId,
        title: "Cà phê chiều cuối tuần",
        scheduledAt: "2026-12-20T09:00:00.000Z",
        durationMinutes: 90,
        timezone: "Asia/Ho_Chi_Minh",
        locationName: "Quán Cà Phê Sài Gòn",
        notes: "Gặp ở bàn gần cửa sổ",
        clientRequestId: reqId,
      });
      assert.equal(retry.statusCode, 200);
      assert.equal(retry.json().data.id, planId);
      assert.equal(
        (
          await f.call("POST", "/v1/date-plans", a.token, {
            matchId,
            title: "Đổi tiêu đề",
            scheduledAt: "2026-12-20T09:00:00.000Z",
            timezone: "Asia/Ho_Chi_Minh",
            clientRequestId: reqId,
          })
        ).statusCode,
        409
      );

      // Third user C is denied with 404.
      assert.equal(
        (await f.call("GET", `/v1/date-plans/${planId}`, c.token)).statusCode,
        404
      );
      assert.equal(
        (await f.call("GET", `/v1/date-plans?matchId=${matchId}`, c.token))
          .statusCode,
        404
      );

      // Proposer A cannot accept own proposal.
      assert.equal(
        (
          await f.call("PATCH", `/v1/date-plans/${planId}`, a.token, {
            action: "accept",
          })
        ).statusCode,
        422
      );

      // Invitee B accepts.
      const accepted = await f.call(
        "PATCH",
        `/v1/date-plans/${planId}`,
        b.token,
        { action: "accept" }
      );
      assert.equal(accepted.statusCode, 200);
      assert.equal(accepted.json().data.status, "accepted");

      // Export .ics works.
      const ics = await f.call(
        "GET",
        `/v1/date-plans/${planId}/calendar.ics`,
        b.token
      );
      assert.equal(ics.statusCode, 200);
      assert.match(ics.headers["content-type"] as string, /text\/calendar/);
      assert.match(ics.body, /BEGIN:VCALENDAR/);
      assert.match(ics.body, /STATUS:CONFIRMED/);
      assert.match(ics.body, /X-WR-TIMEZONE:Asia\/Ho_Chi_Minh/);

      // Cancel plan -> .ics returns 422.
      const cancelled = await f.call(
        "PATCH",
        `/v1/date-plans/${planId}`,
        a.token,
        { action: "cancel" }
      );
      assert.equal(cancelled.statusCode, 200);
      assert.equal(cancelled.json().data.status, "cancelled");
      assert.equal(
        (
          await f.call("GET", `/v1/date-plans/${planId}/calendar.ics`, b.token)
        ).statusCode,
        422
      );
    } finally {
      await f.close();
    }
  }
);

test(
  "F19, F22, F10, and AI (F29, F30, F31, F24): safety, contact-blocks, location metadata, and AI endpoints",
  opts,
  async () => {
    const aiCalls: AiCompletionRequest[] = [];
    const f = await fixture({ aiProvider: mockAiProvider(aiCalls) });
    try {
      const a = await f.login("A");
      const b = await f.login("B");
      const c = await f.login("C");

      // F19 resources & own reports.
      const resources = await f.call("GET", "/v1/safety/resources", a.token);
      assert.equal(resources.statusCode, 200);
      assert.ok(resources.json().data.guides.length > 0);

      await f.call("POST", "/v1/reports", a.token, {
        targetUserId: demoIds.C,
        reasonCode: "scam",
      });
      const reportsA = await f.call("GET", "/v1/reports", a.token);
      const reportsB = await f.call("GET", "/v1/reports", b.token);
      assert.equal(reportsA.json().data.length, 1);
      assert.equal(reportsB.json().data.length, 0);

      // F19 content-check rules + AI consent.
      const ruleCheck = await f.call(
        "POST",
        "/v1/safety/content-check",
        a.token,
        { text: "Bạn chuyển khoản giúp mình và gửi mã OTP nhé" }
      );
      assert.equal(ruleCheck.statusCode, 200);
      assert.equal(ruleCheck.json().data.flagged, true);
      assert.equal(ruleCheck.json().data.autoActionTaken, false);
      assert.equal(
        (
          await f.call("POST", "/v1/safety/content-check", a.token, {
            text: "Test AI",
            useAi: true,
          })
        ).statusCode,
        400
      );
      const aiCheck = await f.call(
        "POST",
        "/v1/safety/content-check",
        a.token,
        { text: "Chuyển khoản đầu tư nhanh", useAi: true, consent: true }
      );
      assert.equal(aiCheck.statusCode, 200);
      assert.equal(aiCheck.json().data.mode, "ai");

      // F22 contact-blocks with consent & one-way hash.
      const cb = await f.call("POST", "/v1/me/contact-blocks", a.token, {
        consent: true,
        contacts: [{ phone: "0912345678", label: "Đồng nghiệp" }],
      });
      assert.equal(cb.statusCode, 200);
      assert.equal(cb.json().data.added, 1);
      const cbId = cb.json().data.items[0].id;
      const listCb = await f.call("GET", "/v1/me/contact-blocks", a.token);
      assert.equal(listCb.json().data.length, 1);
      assert.ok(!JSON.stringify(listCb.json()).includes("0912345678"));
      assert.equal(
        (await f.call("DELETE", `/v1/me/contact-blocks/${cbId}`, b.token))
          .statusCode,
        404
      );
      assert.equal(
        (await f.call("DELETE", `/v1/me/contact-blocks/${cbId}`, a.token))
          .statusCode,
        200
      );

      // F10 location with consent + label, and F29/F30/F31/F24 AI flows.
      await f.call("POST", "/v1/swipes", a.token, {
        targetUserId: demoIds.B,
        action: "like",
      });
      const matchId = (
        await f.call("POST", "/v1/swipes", b.token, {
          targetUserId: demoIds.A,
          action: "like",
        })
      ).json().data.match.id;

      const locMsg = await f.call(
        "POST",
        `/v1/matches/${matchId}/messages`,
        a.token,
        {
          clientMessageId: randomUUID(),
          kind: "location",
          payload: {
            latitude: 10.77,
            longitude: 106.7,
            consent: true,
            label: "Hồ Con Rùa",
          },
        }
      );
      assert.equal(locMsg.statusCode, 200);
      assert.equal(locMsg.json().data.payload.label, "Hồ Con Rùa");
      assert.equal(
        (
          await f.call("POST", `/v1/matches/${matchId}/messages`, a.token, {
            clientMessageId: randomUUID(),
            kind: "location",
            payload: { latitude: 10.77, longitude: 106.7, consent: false },
          })
        ).statusCode,
        400
      );

      // Send text containing phone/email to verify redaction before AI call.
      await f.call("POST", `/v1/matches/${matchId}/messages`, a.token, {
        clientMessageId: randomUUID(),
        kind: "text",
        text: "Gọi mình số +84912345678 hoặc email test@example.com nhé",
      });
      const replySug = await f.call(
        "POST",
        "/v1/ai/reply-suggestions",
        b.token,
        { matchId, consent: true, tone: "friendly" }
      );
      assert.equal(replySug.statusCode, 200);
      assert.equal(replySug.json().data.autoSent, false);
      assert.equal(replySug.json().data.suggestions.length, 3);
      const lastPrompt = JSON.stringify(aiCalls.at(-1));
      assert.ok(!lastPrompt.includes("84912345678"));
      assert.ok(!lastPrompt.includes("test@example.com"));
      assert.equal(
        (
          await f.call("POST", "/v1/ai/reply-suggestions", c.token, {
            matchId,
            consent: true,
          })
        ).statusCode,
        404
      );

      // F29 openers
      const openers = await f.call("POST", "/v1/ai/openers", a.token, {
        targetUserId: demoIds.B,
        consent: true,
      });
      assert.equal(openers.statusCode, 200);
      assert.equal(openers.json().data.autoSent, false);

      // F31 practice session isolation & ownership.
      const personas = await f.call("GET", "/v1/ai/practice/personas", a.token);
      assert.equal(personas.statusCode, 200);
      assert.equal(personas.json().data.isAiSimulation, true);
      const session = await f.call("POST", "/v1/ai/practice/sessions", a.token, {
        personaId: "minh-an",
      });
      assert.equal(session.statusCode, 200);
      const sessionId = session.json().data.id;
      const practiceMsg = await f.call(
        "POST",
        `/v1/ai/practice/sessions/${sessionId}/messages`,
        a.token,
        { text: "Chào Minh An!" }
      );
      assert.equal(practiceMsg.statusCode, 200);
      assert.equal(practiceMsg.json().data.isAiSimulation, true);
      assert.equal(
        (
          await f.call(
            "POST",
            `/v1/ai/practice/sessions/${sessionId}/messages`,
            b.token,
            { text: "Hack" }
          )
        ).statusCode,
        404
      );
      assert.equal(
        (
          await f.call(
            "DELETE",
            `/v1/ai/practice/sessions/${sessionId}`,
            a.token
          )
        ).statusCode,
        200
      );

      // F24 unmatch + AI insights.
      await f.call("DELETE", `/v1/matches/${matchId}`, a.token, {
        reasonCode: "different_goals",
      });
      const insights = await f.call("POST", "/v1/ai/unmatch-insights", a.token, {
        consent: true,
      });
      assert.equal(insights.statusCode, 200);
      assert.equal(insights.json().data.sampleSize, 1);
      assert.equal(
        insights.json().data.topReasons[0].reasonCode,
        "different_goals"
      );
    } finally {
      await f.close();
    }
  }
);
