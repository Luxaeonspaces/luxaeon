import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getPerms, type SessionUser } from "@/lib/rbac";
import { retrieveFile } from "@/lib/fileStorage";
import path from "path";

export const runtime = "nodejs";

const SUBDIRS: Record<string, string> = {
  client: "client_docs",
  uploads: "uploads",
  hr: "hr_docs",
  finance: "finance_docs",
  outflow: "outflow_docs",
  procurement: "procurement_docs",
};

/**
 * Who may download each kind of file. Mirrors who can see the link in the UI:
 * - hr:      HR / Founder (the HR pages), or the employee the document belongs to
 * - finance: anyone with finance access, or any staff member when the transaction is a
 *            project payment (those receipts are shown on every project page)
 * - others:  any signed-in staff member (project, client, outflow and procurement pages)
 */
async function canDownload(kind: string, filename: string, user: SessionUser) {
  const perms = getPerms(user);

  if (kind === "hr") {
    if (perms.canViewHr) return true;
    const doc = await prisma.employeeDocument.findFirst({
      where: { filename },
      select: { userId: true },
    });
    return !!doc && doc.userId === user.id;
  }

  if (kind === "finance") {
    if (perms.canSeeFinance) return true;
    const doc = await prisma.transactionDocument.findFirst({
      where: { filename },
      select: { transaction: { select: { projectCode: true } } },
    });
    return !!doc?.transaction?.projectCode;
  }

  return true;
}

export async function GET(
  _req: NextRequest,
  { params }: { params: { kind: string; filename: string } }
) {
  const session = await getServerSession(authOptions);
  const sessionUser = session?.user as (SessionUser & { active?: boolean }) | undefined;
  if (!sessionUser?.id || sessionUser.active === false) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sub = SUBDIRS[params.kind];
  if (!sub) return NextResponse.json({ error: "File not found" }, { status: 404 });

  const filename = path.basename(params.filename);

  if (!(await canDownload(params.kind, filename, sessionUser))) {
    return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  }

  try {
    const data = await retrieveFile(sub, filename);
    if (!data) return NextResponse.json({ error: "File not found" }, { status: 404 });
    const ext = filename.split(".").pop()?.toLowerCase();
    const types: Record<string, string> = {
      pdf: "application/pdf",
      png: "image/png",
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
      docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      zip: "application/zip",
      csv: "text/csv",
    };
    return new NextResponse(data, {
      headers: {
        "Content-Type": types[ext || ""] || "application/octet-stream",
        "Content-Disposition": `attachment; filename="${filename.replace(/"/g, "")}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }
}
