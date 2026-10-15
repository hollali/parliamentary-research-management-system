import { Router, Request, Response, NextFunction } from "express";
import prisma from "../lib/prisma.js";
import { logger } from "../lib/logger.js";
import { createWithUniqueRequestNumber } from "../lib/requestUtils.js";

/**
 * MCP adapter — exposes PRRMS data in the shape Parliament_MCP's
 * `ExternalApiRepository` expects.
 *
 * Mounted at `/api/mcp`, so with the MCP server configured as:
 *   EXTERNAL_API_URL=http://127.0.0.1:3001/api/mcp
 *   EXTERNAL_API_KEY=<same value as PRRMS MCP_API_TOKEN>
 * every MCP tool (search_documents, search_members, search_research, …)
 * is served live from PRRMS instead of mock data.
 *
 * Domain mapping:
 * - members    <- User (any role; party = department name or "Independent")
 * - committees <- Committee
 * - research   <- ResearchRequest (status enum translated both ways)
 * - documents  <- ResearchReport + Attachment (all typed as "report")
 * - itinerary  <- ResearchRequest + Assignment deadlines (synthesised)
 *
 * Auth: static service token. Set MCP_API_TOKEN in PRRMS and
 * EXTERNAL_API_KEY to the same value in Parliament_MCP.
 * If MCP_API_TOKEN is unset (local dev), requests are allowed without auth.
 */

const router = Router();

function serviceToken(): string | undefined {
  const t = process.env.MCP_API_TOKEN;
  return t && t.trim() !== "" ? t : undefined;
}

let warnedNoToken = false;

function mcpAuth(req: Request, res: Response, next: NextFunction) {
  const expected = serviceToken();
  if (!expected) {
    if (!warnedNoToken) {
      warnedNoToken = true;
      logger.warn("MCP_API_TOKEN not set — /api/mcp accepts unauthenticated requests (dev only)", {
        route: "/api/mcp",
        method: req.method,
      });
    }
    return next();
  }
  const header = req.headers["authorization"] ?? "";
  const token = Array.isArray(header) ? header[0] : header;
  if (token === `Bearer ${expected}`) return next();
  return res.status(401).json({ error: { code: "UNAUTHORIZED", message: "Invalid MCP service token" } });
}

router.use(mcpAuth);

// ─── Status translation ─────────────────────────────────────

const PRRMS_TO_MCP_STATUS: Record<string, string> = {
  SUBMITTED: "requested",
  ASSIGNED: "in_progress",
  IN_PROGRESS: "in_progress",
  DRAFT_SUBMITTED: "draft",
  REVISION_REQUESTED: "draft",
  REVISED: "draft",
  APPROVED: "approved",
  DELIVERED: "published",
  MEMBER_CONFIRMED: "published",
  CLOSED: "published",
};

const MCP_TO_PRRMS_STATUS: Record<string, string> = {
  requested: "SUBMITTED",
  in_progress: "IN_PROGRESS",
  draft: "DRAFT_SUBMITTED",
  approved: "APPROVED",
  published: "DELIVERED",
};

const VALID_MCP_STATUS = new Set(["requested", "in_progress", "draft", "approved", "published"]);

function toMcpStatus(prrms: string): string {
  return PRRMS_TO_MCP_STATUS[prrms] ?? "requested";
}

function prrmsStatusesFor(mcpStatus: string): string[] {
  return Object.entries(PRRMS_TO_MCP_STATUS)
    .filter(([, v]) => v === mcpStatus)
    .map(([k]) => k);
}

// ─── Shape helpers (must satisfy Parliament_MCP zod schemas) ──

function fullName(u: { firstName: string; lastName: string }): string {
  return `${u.firstName} ${u.lastName}`.trim();
}

function toMcpMember(u: any) {
  return {
    id: String(u.id),
    name: fullName(u),
    party: u.department?.name ?? "Independent",
    constituency: u.constituency ?? "",
    role: u.title ?? u.role ?? "MP",
    parliament: "Parliament of Ghana",
    since: u.createdAt ? String(new Date(u.createdAt).getFullYear()) : "",
    active: u.isActive !== false,
  };
}

function toMcpCommittee(c: any) {
  return {
    id: String(c.id),
    name: c.name,
    chamber: c.committeeType ?? "STANDING",
    chairman: c.chairperson ?? c.clerk ?? "",
    members: [] as string[],
    purpose: c.jurisdiction ?? c.description ?? "",
  };
}

function toMcpResearch(r: any) {
  return {
    id: String(r.requestNumber ?? r.id),
    title: r.title,
    topic: r.subject ?? r.category?.name ?? "General",
    requesterId: String(r.submitterId),
    requesterName: r.submitter ? fullName(r.submitter) : "Unknown",
    ...(r.officer
      ? { assignedOfficer: fullName(r.officer) }
      : r.assignedOfficerId
        ? { assignedOfficer: String(r.assignedOfficerId) }
        : {}),
    status: toMcpStatus(r.status),
    created: new Date(r.dateSubmitted ?? r.createdAt).toISOString(),
    updated: new Date(r.updatedAt).toISOString(),
    ...(r.description ? { summary: String(r.description).slice(0, 1000) } : {}),
    relatedDocumentIds: [
      ...(r.reports ?? []).map((rep: any) => String(rep.id)),
      ...(r.attachments ?? []).map((a: any) => String(a.id)),
    ],
    accessLevel: ["DELIVERED", "MEMBER_CONFIRMED", "CLOSED", "APPROVED"].includes(r.status)
      ? "public"
      : "restricted",
  };
}

function reportToMcpDocument(rep: any) {
  const created: Date = rep.createdAt ? new Date(rep.createdAt) : new Date();
  const author = rep.author ? fullName(rep.author) : undefined;
  return {
    id: String(rep.id),
    title: rep.title,
    documentType: "report",
    ...(author ? { author } : {}),
    date: created.toISOString().slice(0, 10),
    year: created.getFullYear(),
    ...(rep.request
      ? {
          event: rep.request.requestNumber ?? undefined,
          theme: rep.request.subject ?? undefined,
          person: rep.request.submitter ? fullName(rep.request.submitter) : undefined,
          institution: rep.request.requestingOffice ?? undefined,
          parliament: "Parliament of Ghana",
        }
      : { parliament: "Parliament of Ghana" }),
    description: rep.title,
    ...(rep.content ? { excerpt: String(rep.content).slice(0, 1000) } : {}),
    ...(rep.filePath ? { fileLocation: rep.filePath } : {}),
    accessLevel: rep.isApproved ? "public" : "restricted",
    milestone: false,
  };
}

function attachmentToMcpDocument(a: any) {
  const created: Date = a.createdAt ? new Date(a.createdAt) : new Date();
  return {
    id: String(a.id),
    title: a.name,
    documentType: "report",
    date: created.toISOString().slice(0, 10),
    year: created.getFullYear(),
    parliament: "Parliament of Ghana",
    description: a.name,
    ...(a.filePath ? { fileLocation: a.filePath } : {}),
    accessLevel: "restricted",
    milestone: false,
  };
}

function clampPage(raw: unknown, fallback: number): number {
  const n = parseInt(String(raw ?? fallback), 10);
  return Number.isFinite(n) && n >= 1 ? n : fallback;
}

function clampPageSize(raw: unknown): number {
  const n = parseInt(String(raw ?? "20"), 10);
  if (!Number.isFinite(n) || n < 1) return 20;
  return Math.min(n, 100);
}

async function resolveUserByIdOrName(ref: string) {
  const byId = await prisma.user.findUnique({ where: { id: ref } });
  if (byId) return byId;
  const lowered = ref.toLowerCase();
  const candidates = await prisma.user.findMany({ where: { isActive: true }, take: 50 });
  return (
    candidates.find((u) => fullName(u).toLowerCase() === lowered) ??
    candidates.find((u) => fullName(u).toLowerCase().includes(lowered)) ??
    null
  );
}

// ─── Adapter info ───────────────────────────────────────────

router.get("/", (_req, res) => {
  res.json({
    service: "PRRMS MCP adapter",
    capabilities: ["documents", "members", "committees", "research", "itinerary"],
    endpoints: [
      "GET /documents",
      "GET /documents/:id",
      "GET /documents/:id/content",
      "GET /members",
      "GET /members/:id",
      "GET /committees",
      "GET /research",
      "GET /research/:id",
      "POST /research",
      "PATCH /research/:id/assign",
      "PATCH /research/:id/status",
      "GET /itinerary",
    ],
  });
});

// ─── Documents (reports + attachments) ──────────────────────

router.get("/documents", async (req, res) => {
  try {
    const { query, documentType, yearFrom, yearTo, accessLevel, page: rawPage, pageSize: rawSize } =
      req.query;
    if (documentType && documentType !== "report") {
      const page = clampPage(rawPage, 1);
      const pageSize = clampPageSize(rawSize);
      return res.json({ results: [], total: 0, page, pageSize });
    }
    const page = clampPage(rawPage, 1);
    const pageSize = clampPageSize(rawSize);

    const where: any = {};
    if (query) {
      where.OR = [
        { title: { contains: String(query), mode: "insensitive" } },
        { content: { contains: String(query), mode: "insensitive" } },
      ];
    }
    if (accessLevel === "public") where.isApproved = true;
    if (accessLevel === "restricted") where.isApproved = false;
    if (yearFrom || yearTo) {
      where.createdAt = {};
      if (yearFrom) where.createdAt.gte = new Date(`${parseInt(String(yearFrom), 10)}-01-01`);
      if (yearTo) where.createdAt.lte = new Date(`${parseInt(String(yearTo), 10)}-12-31T23:59:59.999Z`);
    }

    const [reports, total] = await Promise.all([
      prisma.researchReport.findMany({
        where,
        include: {
          author: { select: { firstName: true, lastName: true } },
          request: {
            select: {
              requestNumber: true,
              subject: true,
              requestingOffice: true,
              submitter: { select: { firstName: true, lastName: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.researchReport.count({ where }),
    ]);

    res.json({ results: reports.map(reportToMcpDocument), total, page, pageSize });
  } catch (error) {
    logger.requestError("GET", "/api/mcp/documents", error);
    res.status(500).json({ error: { code: "SERVICE_UNAVAILABLE", message: "Internal server error" } });
  }
});

router.get("/documents/:id", async (req, res) => {
  try {
    const report = await prisma.researchReport.findUnique({
      where: { id: req.params.id },
      include: {
        author: { select: { firstName: true, lastName: true } },
        request: {
          select: {
            requestNumber: true,
            subject: true,
            requestingOffice: true,
            submitter: { select: { firstName: true, lastName: true } },
          },
        },
      },
    });
    if (report) return res.json(reportToMcpDocument(report));
    const attachment = await prisma.attachment.findUnique({ where: { id: req.params.id } });
    if (!attachment) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Document not found" } });
    res.json(attachmentToMcpDocument(attachment));
  } catch (error) {
    logger.requestError("GET", "/api/mcp/documents/:id", error);
    res.status(500).json({ error: { code: "SERVICE_UNAVAILABLE", message: "Internal server error" } });
  }
});

router.get("/documents/:id/content", async (req, res) => {
  try {
    const report = await prisma.researchReport.findUnique({ where: { id: req.params.id } });
    if (report?.filePath) return res.json({ uri: report.filePath });
    const attachment = await prisma.attachment.findUnique({ where: { id: req.params.id } });
    if (attachment) return res.json({ uri: attachment.filePath });
    if (report) return res.json({ uri: `/api/reports/${report.id}` });
    res.status(404).json({ error: { code: "NOT_FOUND", message: "Document not found" } });
  } catch (error) {
    logger.requestError("GET", "/api/mcp/documents/:id/content", error);
    res.status(500).json({ error: { code: "SERVICE_UNAVAILABLE", message: "Internal server error" } });
  }
});

// ─── Members (users) ────────────────────────────────────────

router.get("/members", async (req, res) => {
  try {
    const { query, party, active } = req.query;
    const where: any = {};
    if (query) {
      where.OR = [
        { firstName: { contains: String(query), mode: "insensitive" } },
        { lastName: { contains: String(query), mode: "insensitive" } },
        { email: { contains: String(query), mode: "insensitive" } },
        { constituency: { contains: String(query), mode: "insensitive" } },
      ];
    }
    if (active !== undefined && active !== "") {
      where.isActive = String(active) === "true";
    }
    const users = await prisma.user.findMany({
      where,
      include: { department: { select: { name: true } } },
      orderBy: { firstName: "asc" },
      take: 500,
    });
    const rows = users
      .map(toMcpMember)
      .filter((m) => (!party ? true : m.party.toLowerCase() === String(party).toLowerCase()));
    res.json(rows);
  } catch (error) {
    logger.requestError("GET", "/api/mcp/members", error);
    res.status(500).json({ error: { code: "SERVICE_UNAVAILABLE", message: "Internal server error" } });
  }
});

router.get("/members/:id", async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.params.id },
      include: { department: { select: { name: true } } },
    });
    if (!user) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Member not found" } });
    res.json(toMcpMember(user));
  } catch (error) {
    logger.requestError("GET", "/api/mcp/members/:id", error);
    res.status(500).json({ error: { code: "SERVICE_UNAVAILABLE", message: "Internal server error" } });
  }
});

// ─── Committees ─────────────────────────────────────────────

router.get("/committees", async (_req, res) => {
  try {
    const committees = await prisma.committee.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    });
    res.json(committees.map(toMcpCommittee));
  } catch (error) {
    logger.requestError("GET", "/api/mcp/committees", error);
    res.status(500).json({ error: { code: "SERVICE_UNAVAILABLE", message: "Internal server error" } });
  }
});

// ─── Research (research requests) ───────────────────────────

router.get("/research", async (req, res) => {
  try {
    const { query, status, requesterId, assignedOfficer, page: rawPage, pageSize: rawSize } = req.query;
    const page = clampPage(rawPage, 1);
    const pageSize = clampPageSize(rawSize);
    const where: any = {};
    if (query) {
      where.OR = [
        { title: { contains: String(query), mode: "insensitive" } },
        { description: { contains: String(query), mode: "insensitive" } },
        { subject: { contains: String(query), mode: "insensitive" } },
      ];
    }
    if (status && VALID_MCP_STATUS.has(String(status))) {
      where.status = { in: prrmsStatusesFor(String(status)) };
    }
    if (requesterId) where.submitterId = String(requesterId);
    if (assignedOfficer) {
      where.OR = [
        ...(where.OR ? [] : []),
        { assignedOfficerId: String(assignedOfficer) },
        { officer: { firstName: { contains: String(assignedOfficer), mode: "insensitive" } } },
        { officer: { lastName: { contains: String(assignedOfficer), mode: "insensitive" } } },
      ];
      // When both query and assignedOfficer are present, keep both constraints.
      if (query) {
        where.AND = [
          {
            OR: [
              { title: { contains: String(query), mode: "insensitive" } },
              { description: { contains: String(query), mode: "insensitive" } },
              { subject: { contains: String(query), mode: "insensitive" } },
            ],
          },
          {
            OR: [
              { assignedOfficerId: String(assignedOfficer) },
              { officer: { firstName: { contains: String(assignedOfficer), mode: "insensitive" } } },
              { officer: { lastName: { contains: String(assignedOfficer), mode: "insensitive" } } },
            ],
          },
        ];
        delete where.OR;
      }
    }

    const include = {
      category: { select: { name: true } },
      submitter: { select: { id: true, firstName: true, lastName: true } },
      officer: { select: { id: true, firstName: true, lastName: true } },
      reports: { select: { id: true } },
      attachments: { select: { id: true } },
    };

    const [rows, total] = await Promise.all([
      prisma.researchRequest.findMany({
        where,
        include,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.researchRequest.count({ where }),
    ]);
    res.json({ results: rows.map(toMcpResearch), total, page, pageSize });
  } catch (error) {
    logger.requestError("GET", "/api/mcp/research", error);
    res.status(500).json({ error: { code: "SERVICE_UNAVAILABLE", message: "Internal server error" } });
  }
});

async function findRequestByIdOrNumber(id: string) {
  const byId = await prisma.researchRequest.findUnique({
    where: { id },
    include: {
      category: { select: { name: true } },
      submitter: { select: { id: true, firstName: true, lastName: true } },
      officer: { select: { id: true, firstName: true, lastName: true } },
      reports: { select: { id: true } },
      attachments: { select: { id: true } },
    },
  });
  if (byId) return byId;
  return prisma.researchRequest.findUnique({
    where: { requestNumber: id },
    include: {
      category: { select: { name: true } },
      submitter: { select: { id: true, firstName: true, lastName: true } },
      officer: { select: { id: true, firstName: true, lastName: true } },
      reports: { select: { id: true } },
      attachments: { select: { id: true } },
    },
  });
}

router.get("/research/:id", async (req, res) => {
  try {
    const row = await findRequestByIdOrNumber(req.params.id);
    if (!row) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Research not found" } });
    res.json(toMcpResearch(row));
  } catch (error) {
    logger.requestError("GET", "/api/mcp/research/:id", error);
    res.status(500).json({ error: { code: "SERVICE_UNAVAILABLE", message: "Internal server error" } });
  }
});

router.post("/research", async (req, res) => {
  try {
    const { title, topic, requesterId, summary, relatedDocumentIds } = req.body ?? {};
    if (!title || !requesterId) {
      return res
        .status(400)
        .json({ error: { code: "BAD_REQUEST", message: "title and requesterId are required" } });
    }
    const submitter = await prisma.user.findUnique({ where: { id: String(requesterId) } });
    if (!submitter) {
      return res
        .status(400)
        .json({ error: { code: "BAD_REQUEST", message: "requesterId does not match a PRRMS user" } });
    }
    const description = summary ?? `Research request: ${title}`;
    const deadline = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);

    const created = await createWithUniqueRequestNumber((requestNumber) =>
      prisma.researchRequest.create({
        data: {
          requestNumber,
          title: String(title),
          subject: topic ? String(topic) : null,
          description: String(description),
          deadline,
          submitterId: submitter.id,
        },
        include: {
          category: { select: { name: true } },
          submitter: { select: { id: true, firstName: true, lastName: true } },
          officer: { select: { id: true, firstName: true, lastName: true } },
          reports: { select: { id: true } },
          attachments: { select: { id: true } },
        },
      }),
    );

    logger.info("MCP created research request", { route: "/api/mcp/research", method: "POST" });
    res.status(201).json({
      ...toMcpResearch(created),
      ...(relatedDocumentIds ? { relatedDocumentIds } : {}),
    });
  } catch (error) {
    logger.requestError("POST", "/api/mcp/research", error);
    res.status(500).json({ error: { code: "SERVICE_UNAVAILABLE", message: "Internal server error" } });
  }
});

router.patch("/research/:id/assign", async (req, res) => {
  try {
    const row = await findRequestByIdOrNumber(req.params.id);
    if (!row) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Research not found" } });
    const { officer } = req.body ?? {};
    if (!officer) {
      return res
        .status(400)
        .json({ error: { code: "BAD_REQUEST", message: "officer (id or name) is required" } });
    }
    const user = await resolveUserByIdOrName(String(officer));
    if (!user) {
      return res
        .status(400)
        .json({ error: { code: "BAD_REQUEST", message: "officer does not match a PRRMS user" } });
    }
    const updated = await prisma.researchRequest.update({
      where: { id: row.id },
      data: {
        assignedOfficerId: user.id,
        status: row.status === "SUBMITTED" ? "ASSIGNED" : undefined,
        dateAssigned: row.dateAssigned ?? new Date(),
      },
      include: {
        category: { select: { name: true } },
        submitter: { select: { id: true, firstName: true, lastName: true } },
        officer: { select: { id: true, firstName: true, lastName: true } },
        reports: { select: { id: true } },
        attachments: { select: { id: true } },
      },
    });
    res.json(toMcpResearch(updated));
  } catch (error) {
    logger.requestError("PATCH", "/api/mcp/research/:id/assign", error);
    res.status(500).json({ error: { code: "SERVICE_UNAVAILABLE", message: "Internal server error" } });
  }
});

router.patch("/research/:id/status", async (req, res) => {
  try {
    const row = await findRequestByIdOrNumber(req.params.id);
    if (!row) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Research not found" } });
    const { status } = req.body ?? {};
    if (!status || !VALID_MCP_STATUS.has(String(status))) {
      return res.status(400).json({
        error: { code: "BAD_REQUEST", message: "status must be one of requested, in_progress, draft, approved, published" },
      });
    }
    const next = MCP_TO_PRRMS_STATUS[String(status)];
    const updated = await prisma.researchRequest.update({
      where: { id: row.id },
      data: { status: next as any },
      include: {
        category: { select: { name: true } },
        submitter: { select: { id: true, firstName: true, lastName: true } },
        officer: { select: { id: true, firstName: true, lastName: true } },
        reports: { select: { id: true } },
        attachments: { select: { id: true } },
      },
    });
    res.json(toMcpResearch(updated));
  } catch (error) {
    logger.requestError("PATCH", "/api/mcp/research/:id/status", error);
    res.status(500).json({ error: { code: "SERVICE_UNAVAILABLE", message: "Internal server error" } });
  }
});

// ─── Itinerary (synthesised from deadlines) ─────────────────

router.get("/itinerary", async (req, res) => {
  try {
    const { dateFrom, dateTo } = req.query;
    const where: any = {};
    if (dateFrom || dateTo) {
      where.deadline = {};
      if (dateFrom) where.deadline.gte = new Date(`${String(dateFrom)}T00:00:00.000Z`);
      if (dateTo) where.deadline.lte = new Date(`${String(dateTo)}T23:59:59.999Z`);
    }
    const requests = await prisma.researchRequest.findMany({
      where,
      select: { id: true, requestNumber: true, title: true, deadline: true, priority: true },
      orderBy: { deadline: "asc" },
      take: 200,
    });
    res.json(
      requests.map((r) => ({
        id: String(r.requestNumber ?? r.id),
        date: new Date(r.deadline).toISOString().slice(0, 10),
        title: `Research deadline: ${r.title}`,
        location: "Parliament House",
        kind: "committee",
        detail: `${r.requestNumber ?? r.id} · priority ${r.priority}`,
      })),
    );
  } catch (error) {
    logger.requestError("GET", "/api/mcp/itinerary", error);
    res.status(500).json({ error: { code: "SERVICE_UNAVAILABLE", message: "Internal server error" } });
  }
});

export default router;
