import { NextResponse } from "next/server";
import path from "path";
import { prisma } from "@/lib/prisma";
import { authorizeUpload, expectedFilenamePrefix } from "@/lib/uploadAuth";

export const runtime = "nodejs";

export async function POST(req) {
  try {
    const body = await req.json();

    const {
      kind = "project",
      originalName,
      category = "General",
      description,
      procurementId,
      outflowId,
      transactionId,
      userId,
      projectCode,
      accessCode,
      uploadedByRole,
      uploadedBy: uploadedByName,
    } = body;

    if (!body.filename || !originalName) {
      return NextResponse.json(
        { error: "filename and originalName required" },
        { status: 400 },
      );
    }

    // Same permission rules as /api/upload and /api/upload-signature.
    const auth = await authorizeUpload({
      kind,
      procurementId,
      outflowId,
      transactionId,
      userId,
      projectCode,
      accessCode,
      uploadedByRole,
    });
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    // The record must point at the file /api/upload-signature named for THIS target,
    // not at someone else's file.
    const filename = path.basename(String(body.filename));
    const prefix = expectedFilenamePrefix(
      { kind, procurementId, outflowId, transactionId, userId, projectCode },
      auth.user?.id,
    );
    if (!filename.startsWith(prefix)) {
      return NextResponse.json({ error: "Upload does not match this record" }, { status: 400 });
    }

    const staffName = auth.user?.fullName;

    /*
     * Leave document
     *
     * Nothing is written to Prisma yet.
     * requestLeave() will attach this filename to
     * the newly-created LeaveRequest.
     */
    if (kind === "leave") {
      return NextResponse.json({ ok: true, filename, originalName });
    }

    if (kind === "procurement") {
      const doc = await prisma.procurementDocument.create({
        data: {
          procurementId,
          filename,
          originalName,
          uploadedBy: staffName || "Staff",
        },
      });
      return NextResponse.json({ ok: true, id: doc.id, filename });
    }

    if (kind === "outflow") {
      const doc = await prisma.outflowDocument.create({
        data: {
          outflowId,
          filename,
          originalName,
          uploadedBy: staffName || "Staff",
        },
      });
      return NextResponse.json({ ok: true, id: doc.id, filename });
    }

    if (kind === "finance") {
      const txn = auth.transaction;
      const doc = await prisma.transactionDocument.create({
        data: {
          transactionId,
          filename,
          originalName,
          category,
          uploadedBy: staffName || "Finance",
        },
      });

      await prisma.transactionAudit
        .create({
          data: {
            transactionId,
            txnId: txn.txnId,
            action: "Document Uploaded",
            details: `${category}: ${originalName}`,
            performedBy: staffName || "Finance",
            role: auth.user?.role || null,
            department: auth.user?.department || null,
          },
        })
        .catch(() => {});

      return NextResponse.json({ ok: true, id: doc.id, filename });
    }

    if (kind === "employee") {
      const doc = await prisma.employeeDocument.create({
        data: {
          userId,
          filename,
          originalName,
          category,
          description: description || null,
          uploadedBy: staffName || "HR",
        },
      });
      return NextResponse.json({ ok: true, id: doc.id, filename });
    }

    /*
     * Project / client
     */
    const project = auth.project;
    // Staff uploads are attributed to the signed-in user (not a name sent by the browser).
    const uploader = auth.isClient
      ? uploadedByName || project.clientName
      : staffName || "Staff";

    if (kind === "client") {
      const doc = await prisma.clientDocument.create({
        data: {
          projectCode,
          filename,
          originalName,
          uploadedBy: uploader,
          uploadedByRole: auth.isClient ? "client" : uploadedByRole || "staff",
          description: description || null,
        },
      });
      return NextResponse.json({ ok: true, id: doc.id, filename });
    }

    const doc = await prisma.projectFile.create({
      data: {
        projectCode,
        filename,
        originalName,
        uploadedBy: uploader,
        category,
        description: description || null,
      },
    });
    return NextResponse.json({ ok: true, id: doc.id, filename });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { error: e.message || "Could not save upload record" },
      { status: 500 },
    );
  }
}
