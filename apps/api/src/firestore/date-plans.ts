import type { FastifyInstance } from "fastify";
import { FirestoreContext, fail, hash, uid } from "./context.js";
import { enumString, object, str, uuid } from "../schemas.js";
import {
  assertMatchMember,
  encodePageCursor,
  pagination,
  requireActiveFirestoreMatch,
  requireTransactionSession,
} from "./matching.js";

function assertTimezone(tz: string) {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
  } catch {
    fail(400, "VALIDATION_ERROR", "timezone IANA không hợp lệ");
  }
}

function assertScheduledAt(value: string) {
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) {
    fail(400, "VALIDATION_ERROR", "scheduledAt phải là thời gian ISO 8601 hợp lệ");
  }
  return new Date(ms).toISOString();
}

function escapeIcsText(value: string) {
  return value
    .replaceAll("\\", "\\\\")
    .replaceAll("\r\n", "\\n")
    .replaceAll("\n", "\\n")
    .replaceAll(",", "\\,")
    .replaceAll(";", "\\;");
}

function formatIcsUtc(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(
    d.getUTCDate()
  )}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(
    d.getUTCSeconds()
  )}Z`;
}

function datePlanDto(plan: any) {
  return {
    id: plan.id,
    matchId: plan.matchId,
    proposerId: plan.proposerId,
    title: plan.title,
    scheduledAt: plan.scheduledAt,
    durationMinutes: plan.durationMinutes,
    timezone: plan.timezone,
    locationName: plan.locationName ?? null,
    locationLat:
      typeof plan.locationLat === "number" ? plan.locationLat : null,
    locationLng:
      typeof plan.locationLng === "number" ? plan.locationLng : null,
    locationImageUrl:
      typeof plan.locationImageUrl === "string" ? plan.locationImageUrl : null,
    notes: plan.notes ?? null,
    status: plan.status,
    createdAt: plan.createdAt,
    updatedAt: plan.updatedAt,
  };
}

export function registerFirestoreDatePlans(
  app: FastifyInstance,
  ctx: FirestoreContext
) {
  app.get("/v1/me/calendar/status", async () => ({
    data: {
      exportIcs: {
        mode: "real" as const,
        format: "text/calendar",
        notice: "Xuất tệp .ics một chiều theo chuẩn RFC 5545.",
      },
      googleCalendarSync: {
        mode: "unavailable" as const,
        reason: "Chưa cấu hình OAuth Google Calendar sync hai chiều.",
      },
      appleCalendarSync: {
        mode: "unavailable" as const,
        reason: "Đồng bộ Apple Calendar EventKit yêu cầu build iOS/macOS.",
      },
    },
  }));

  app.get("/v1/date-plans", async (req) => {
    const queryObj = (req.query ?? {}) as Record<string, unknown>;
    const matchId =
      typeof queryObj.matchId === "string" ? queryObj.matchId : undefined;
    if (
      matchId !== undefined &&
      !/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(
        matchId
      )
    ) {
      fail(400, "VALIDATION_ERROR", "matchId không hợp lệ");
    }
    const { limit, cursor } = pagination(req.query);
    if (matchId) {
      const match = (await ctx.ref("matches", matchId).get()).data();
      assertMatchMember(match, req.actor);
    }
    const snap = await (matchId
      ? ctx.collection("datePlans").where("matchId", "==", matchId).get()
      : ctx
          .collection("datePlans")
          .where("memberIds", "array-contains", req.actor)
          .get());
    let rows = snap.docs
      .map((doc) => doc.data())
      .sort(
        (a, b) =>
          String(a.createdAt ?? "").localeCompare(String(b.createdAt ?? "")) ||
          String(a.id ?? "").localeCompare(String(b.id ?? ""))
      );
    if (cursor) {
      const [cTime, cId] = cursor;
      rows = rows.filter(
        (r) =>
          String(r.createdAt ?? "") > String(cTime) ||
          (String(r.createdAt ?? "") === String(cTime) &&
            String(r.id ?? "") > String(cId))
      );
    }
    const page = rows.slice(0, limit);
    return {
      data: page.map(datePlanDto),
      meta: {
        nextCursor:
          rows.length > limit && page.length
            ? encodePageCursor(page.at(-1)!)
            : null,
      },
    };
  });

  app.post(
    "/v1/date-plans",
    {
      schema: {
        body: object(
          {
            matchId: uuid,
            title: str(120),
            scheduledAt: str(40),
            durationMinutes: { type: "integer", minimum: 15, maximum: 480 },
            timezone: str(64),
            locationName: str(160),
            locationLat: { type: "number", minimum: -90, maximum: 90 },
            locationLng: { type: "number", minimum: -180, maximum: 180 },
            locationImageUrl: str(500),
            notes: str(500),
            clientRequestId: uuid,
          },
          ["matchId", "title", "scheduledAt", "timezone"]
        ),
      },
    },
    async (req) => {
      const body = req.body as any;
      if (!body.title.trim()) {
        fail(400, "VALIDATION_ERROR", "Tiêu đề lịch hẹn không được trống");
      }
      assertTimezone(body.timezone);
      const scheduledAt = assertScheduledAt(body.scheduledAt);
      const durationMinutes = body.durationMinutes ?? 90;
      const normalized = {
        matchId: body.matchId,
        title: body.title.trim(),
        scheduledAt,
        durationMinutes,
        timezone: body.timezone,
        locationName: body.locationName?.trim() || null,
        locationLat:
          typeof body.locationLat === "number" &&
          Number.isFinite(body.locationLat)
            ? body.locationLat
            : null,
        locationLng:
          typeof body.locationLng === "number" &&
          Number.isFinite(body.locationLng)
            ? body.locationLng
            : null,
        locationImageUrl: body.locationImageUrl?.trim() || null,
        notes: body.notes?.trim() || null,
      };
      const contentKey = JSON.stringify(normalized);
      const keyDocId = body.clientRequestId
        ? hash(`${req.actor}:${body.clientRequestId}`)
        : null;
      const planId = uid();

      const saved = await ctx.db.runTransaction(async (tx) => {
        const match = await requireActiveFirestoreMatch(
          ctx,
          req.actor,
          body.matchId,
          tx
        );
        await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
        if (keyDocId) {
          const existingKey = (
            await tx.get(ctx.ref("datePlanKeys", keyDocId))
          ).data();
          if (existingKey) {
            if (existingKey.contentKey !== contentKey) {
              fail(
                409,
                "DATE_PLAN_RETRY_CONFLICT",
                "clientRequestId đã dùng cho nội dung lịch hẹn khác"
              );
            }
            const existingPlan = (
              await tx.get(ctx.ref("datePlans", existingKey.planId))
            ).data();
            if (existingPlan) return existingPlan;
          }
        }
        const nowIso = ctx.date();
        const plan = {
          id: planId,
          ...normalized,
          memberIds: match.memberIds,
          proposerId: req.actor,
          status: "proposed",
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        tx.create(ctx.ref("datePlans", planId), plan);
        if (keyDocId) {
          tx.create(ctx.ref("datePlanKeys", keyDocId), {
            planId,
            contentKey,
            actorId: req.actor,
            createdAt: nowIso,
          });
        }
        return plan;
      });

      return { data: datePlanDto(saved) };
    }
  );

  app.get<{ Params: { id: string } }>("/v1/date-plans/:id", async (req) => {
    const plan = (await ctx.ref("datePlans", req.params.id).get()).data();
    if (!plan || !plan.memberIds?.includes(req.actor)) {
      fail(404, "NOT_FOUND", "Không tìm thấy lịch hẹn");
    }
    return { data: datePlanDto(plan) };
  });

  app.patch<{ Params: { id: string } }>(
    "/v1/date-plans/:id",
    {
      schema: {
        body: object(
          {
            action: enumString(["accept", "decline", "cancel"]),
            title: str(120),
            scheduledAt: str(40),
            durationMinutes: { type: "integer", minimum: 15, maximum: 480 },
            timezone: str(64),
            locationName: str(160),
            locationLat: { type: "number", minimum: -90, maximum: 90 },
            locationLng: { type: "number", minimum: -180, maximum: 180 },
            locationImageUrl: str(500),
            notes: str(500),
          },
          []
        ),
      },
    },
    async (req) => {
      const body = req.body as any;
      const hasEdits = [
        "title",
        "scheduledAt",
        "durationMinutes",
        "timezone",
        "locationName",
        "locationLat",
        "locationLng",
        "locationImageUrl",
        "notes",
      ].some((key) => body[key] !== undefined);
      if (!body.action && !hasEdits) {
        fail(400, "VALIDATION_ERROR", "Cần action hoặc thông tin cập nhật");
      }
      if (body.action && hasEdits) {
        fail(
          400,
          "VALIDATION_ERROR",
          "Không kết hợp đổi trạng thái với sửa chi tiết cùng lúc"
        );
      }
      if (body.title !== undefined && !body.title.trim()) {
        fail(400, "VALIDATION_ERROR", "Tiêu đề lịch hẹn không được trống");
      }
      if (body.timezone !== undefined) assertTimezone(body.timezone);
      const nextScheduledAt =
        body.scheduledAt !== undefined
          ? assertScheduledAt(body.scheduledAt)
          : undefined;

      const updated = await ctx.db.runTransaction(async (tx) => {
        const ref = ctx.ref("datePlans", req.params.id);
        const plan = (await tx.get(ref)).data();
        if (!plan || !plan.memberIds?.includes(req.actor)) {
          return fail(404, "NOT_FOUND", "Không tìm thấy lịch hẹn");
        }
        await requireActiveFirestoreMatch(ctx, req.actor, plan.matchId, tx);
        await requireTransactionSession(ctx, tx, req.actor, req.sessionId);

        const nowIso = ctx.date();
        let nextPlan: Record<string, any> = { ...plan, updatedAt: nowIso };
        if (body.action === "accept" || body.action === "decline") {
          if (plan.status !== "proposed" || plan.proposerId === req.actor) {
            fail(
              422,
              "INVALID_STATE_TRANSITION",
              "Chỉ thành viên được mời mới có thể chấp nhận hoặc từ chối đề xuất đang chờ"
            );
          }
          nextPlan.status = body.action === "accept" ? "accepted" : "declined";
        } else if (body.action === "cancel") {
          if (plan.status !== "proposed" && plan.status !== "accepted") {
            fail(
              422,
              "INVALID_STATE_TRANSITION",
              "Lịch hẹn này đã kết thúc trước đó"
            );
          }
          nextPlan.status = "cancelled";
        } else {
          if (plan.status === "cancelled" || plan.status === "declined") {
            fail(
              422,
              "INVALID_STATE_TRANSITION",
              "Không thể sửa lịch hẹn đã hủy hoặc bị từ chối"
            );
          }
          if (body.title !== undefined) nextPlan.title = body.title.trim();
          if (nextScheduledAt !== undefined)
            nextPlan.scheduledAt = nextScheduledAt;
          if (body.durationMinutes !== undefined)
            nextPlan.durationMinutes = body.durationMinutes;
          if (body.timezone !== undefined) nextPlan.timezone = body.timezone;
          if (body.locationName !== undefined)
            nextPlan.locationName = body.locationName.trim() || null;
          if (body.locationLat !== undefined)
            nextPlan.locationLat =
              typeof body.locationLat === "number" &&
              Number.isFinite(body.locationLat)
                ? body.locationLat
                : null;
          if (body.locationLng !== undefined)
            nextPlan.locationLng =
              typeof body.locationLng === "number" &&
              Number.isFinite(body.locationLng)
                ? body.locationLng
                : null;
          if (body.locationImageUrl !== undefined)
            nextPlan.locationImageUrl = body.locationImageUrl.trim() || null;
          if (body.notes !== undefined)
            nextPlan.notes = body.notes.trim() || null;
          nextPlan.status = "proposed";
          nextPlan.proposerId = req.actor;
        }
        tx.update(ref, {
          title: nextPlan.title,
          scheduledAt: nextPlan.scheduledAt,
          durationMinutes: nextPlan.durationMinutes,
          timezone: nextPlan.timezone,
          locationName: nextPlan.locationName ?? null,
          locationLat: nextPlan.locationLat ?? null,
          locationLng: nextPlan.locationLng ?? null,
          locationImageUrl: nextPlan.locationImageUrl ?? null,
          notes: nextPlan.notes ?? null,
          status: nextPlan.status,
          proposerId: nextPlan.proposerId,
          updatedAt: nextPlan.updatedAt,
        });
        return nextPlan;
      });

      return { data: datePlanDto(updated) };
    }
  );

  app.get<{ Params: { id: string } }>(
    "/v1/date-plans/:id/calendar.ics",
    async (req, reply) => {
      const plan = (await ctx.ref("datePlans", req.params.id).get()).data();
      if (!plan || !plan.memberIds?.includes(req.actor)) {
        return fail(404, "NOT_FOUND", "Không tìm thấy lịch hẹn");
      }
      if (plan.status === "cancelled" || plan.status === "declined") {
        return fail(
          422,
          "DATE_PLAN_INACTIVE",
          "Không thể xuất lịch cho cuộc hẹn đã hủy hoặc bị từ chối"
        );
      }
      const startMs = Date.parse(plan.scheduledAt);
      const endIso = new Date(
        startMs + (plan.durationMinutes ?? 90) * 60_000
      ).toISOString();
      const lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Gap Dating App//Calendar Export//VI",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        `X-WR-TIMEZONE:${escapeIcsText(plan.timezone)}`,
        "BEGIN:VEVENT",
        `UID:${plan.id}@gap.local`,
        `DTSTAMP:${formatIcsUtc(plan.updatedAt ?? plan.createdAt)}`,
        `DTSTART:${formatIcsUtc(plan.scheduledAt)}`,
        `DTEND:${formatIcsUtc(endIso)}`,
        `SUMMARY:${escapeIcsText(plan.title)}`,
        ...(plan.locationName
          ? [`LOCATION:${escapeIcsText(plan.locationName)}`]
          : []),
        ...(plan.notes ? [`DESCRIPTION:${escapeIcsText(plan.notes)}`] : []),
        `STATUS:${plan.status === "accepted" ? "CONFIRMED" : "TENTATIVE"}`,
        "END:VEVENT",
        "END:VCALENDAR",
      ];
      reply
        .header("Content-Type", "text/calendar; charset=utf-8")
        .header(
          "Content-Disposition",
          `attachment; filename="gap-date-${plan.id}.ics"`
        )
        .header("Cache-Control", "private, no-store");
      return reply.send(`${lines.join("\r\n")}\r\n`);
    }
  );

  // F23: Post-date private review (S40)
  app.get<{ Params: { id: string } }>(
    "/v1/date-plans/:id/reviews/me",
    async (req) => {
      const plan = (await ctx.ref("datePlans", req.params.id).get()).data();
      if (!plan || !plan.memberIds?.includes(req.actor)) {
        fail(404, "NOT_FOUND", "Không tìm thấy lịch hẹn");
      }
      const doc = (
        await ctx.ref("dateReviews", `${req.params.id}_${req.actor}`).get()
      ).data();
      return { data: doc ?? null };
    }
  );

  app.post<{ Params: { id: string } }>(
    "/v1/date-plans/:id/reviews",
    {
      schema: {
        body: object(
          {
            punctual: { type: "boolean" },
            accuratePhotos: { type: "boolean" },
            respectful: { type: "boolean" },
            note: str(400),
          },
          ["punctual", "accuratePhotos", "respectful"]
        ),
      },
    },
    async (req) => {
      const body = req.body as {
        punctual: boolean;
        accuratePhotos: boolean;
        respectful: boolean;
        note?: string;
      };
      const saved = await ctx.db.runTransaction(async (tx) => {
        await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
        const plan = (await tx.get(ctx.ref("datePlans", req.params.id))).data();
        if (!plan || !plan.memberIds?.includes(req.actor)) {
          return fail(404, "NOT_FOUND", "Không tìm thấy lịch hẹn");
        }
        if (plan.status !== "accepted") {
          fail(
            422,
            "INVALID_STATE_TRANSITION",
            "Chỉ có thể đánh giá sau khi lịch hẹn đã được chấp nhận"
          );
        }
        const docId = `${req.params.id}_${req.actor}`;
        const ref = ctx.ref("dateReviews", docId);
        const existing = (await tx.get(ref)).data();
        if (existing) {
          fail(409, "ALREADY_REVIEWED", "Bạn đã đánh giá buổi hẹn này rồi");
        }
        const targetUserId =
          plan.memberIds.find((id: string) => id !== req.actor) ?? req.actor;
        const record = {
          id: uid(),
          datePlanId: req.params.id,
          reviewerId: req.actor,
          targetUserId,
          punctual: body.punctual,
          accuratePhotos: body.accuratePhotos,
          respectful: body.respectful,
          note: body.note?.trim() || null,
          createdAt: ctx.date(),
        };
        tx.create(ref, record);
        return record;
      });
      return { data: saved };
    }
  );
}
