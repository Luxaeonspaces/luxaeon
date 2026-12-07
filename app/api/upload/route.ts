import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { storeFile } from "@/lib/fileStorage";
import { authorizeUpload } from "@/lib/uploadAuth";

export const runtime = "nodejs";

const DOCUMENT_EXTENSIONS = new Set(["pdf", "doc", "docx", "xls", "xlsx", "csv", "ppt", "pptx", "txt", "zip"]);
const IMAGE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "gif", "webp", "svg", "heic", "heif"]);
const VIDEO_EXTENSIONS = new Set(["mp4", "mov", "webm", "avi"]);
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

function extension(filename: string) {
  return filename.toLowerCase().split(".").pop() || "";
}

function validateUpload(file: File, kind: string) {
  if (file.size > MAX_UPLOAD_BYTES) {
    return "Files must be 25 MB or smaller";
  }
  const ext = extension(file.name);
  const supportsVideo = kind === "client" || kind === "project";
  if (!DOCUMENT_EXTENSIONS.has(ext) && !IMAGE_EXTENSIONS.has(ext) && !(supportsVideo && VIDEO_EXTENSIONS.has(ext))) {
    return supportsVideo
      ? "Supported files: documents, images, or videos"
      : "Supported files: documents or images";
  }
  return null;
}

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const file = form.get("file") as File | null;
    const kind = String(form.get("kind") || "project"); // project | client | employee | finance | outflow | procurement
    const category = String(form.get("category") || "General");
    const description = String(form.get("description") || "");
    const uploadedByRole = String(form.get("uploadedByRole") || "staff");
    const uploadedByName = String(form.get("uploadedBy") || "");

    if (!file) {
      return NextResponse.json({ error: "file required" }, { status: 400 });
    }
    const uploadError = validateUpload(file, kind);
    if (uploadError) {
      return NextResponse.json({ error: uploadError }, { status: 400 });
    }

    const procurementId = String(form.get("procurementId") || "").trim();
    const outflowId = String(form.get("outflowId") || "").trim();
    const transactionId = String(form.get("transactionId") || "").trim();
    const userId = String(form.get("userId") || "").trim();
    const projectCode = String(form.get("projectCode") || "").trim();

    const auth = await authorizeUpload({
      kind,
      procurementId,
      outflowId,
      transactionId,
      userId,
      projectCode,
      accessCode: String(form.get("accessCode") || ""),
      uploadedByRole,
    });
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const staffName = (auth.user as any)?.fullName as string | undefined;
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");

    if (kind === "procurement") {
      const safe = `PROC_${procurementId}_${Date.now()}_${safeName}`;
      await storeFile("procurement_docs", safe, Buffer.from(await file.arrayBuffer()));
      const doc = await prisma.procurementDocument.create({
        data: {
          procurementId,
          filename: safe,
          originalName: file.name,
          uploadedBy: staffName || "Staff",
        },
      });
      return NextResponse.json({ ok: true, id: doc.id, filename: safe });
    }

    if (kind === "outflow") {
      const safe = `OUT_${outflowId}_${Date.now()}_${safeName}`;
      await storeFile("outflow_docs", safe, Buffer.from(await file.arrayBuffer()));
      const doc = await prisma.outflowDocument.create({
        data: {
          outflowId,
          filename: safe,
          originalName: file.name,
          uploadedBy: staffName || "Staff",
        },
      });
      return NextResponse.json({ ok: true, id: doc.id, filename: safe });
    }

    // ---- Finance transaction documents ----
    if (kind === "finance") {
      const txn = auth.transaction!;
      const safe = `FIN_${transactionId}_${Date.now()}_${safeName}`;
      await storeFile("finance_docs", safe, Buffer.from(await file.arrayBuffer()));
      const doc = await prisma.transactionDocument.create({
        data: {
          transactionId,
          filename: safe,
          originalName: file.name,
          category,
          uploadedBy: staffName || "Finance",
        },
      });
      await prisma.transactionAudit.create({
        data: {
          transactionId,
          txnId: txn.txnId,
          action: "Document Uploaded",
          details: `${category}: ${file.name}`,
          performedBy: staffName || "Finance",
          role: auth.user?.role || null,
          department: auth.user?.department || null,
        },
      }).catch(() => {});
      return NextResponse.json({ ok: true, id: doc.id, filename: safe });
    }

    // ---- Employee HR documents ----
    if (kind === "employee") {
      const safe = `HR_${userId}_${Date.now()}_${safeName}`;
      await storeFile("hr_docs", safe, Buffer.from(await file.arrayBuffer()));

      const doc = await prisma.employeeDocument.create({
        data: {
          userId,
          filename: safe,
          originalName: file.name,
          category,
          description: description || null,
          uploadedBy: staffName || "HR",
        },
      });
      return NextResponse.json({ ok: true, id: doc.id, filename: safe });
    }

    // ---- Project / client documents ----
    const project = auth.project!;
    // Staff uploads are attributed to the signed-in user (not a name sent by the browser).
    const uploader = auth.isClient
      ? uploadedByName || project.clientName
      : staffName || "Staff";

    const subdir = kind === "client" ? "client_docs" : "uploads";
    const safe = `${projectCode}_${Date.now()}_${safeName}`;
    await storeFile(subdir, safe, Buffer.from(await file.arrayBuffer()));

    if (kind === "client") {
      const doc = await prisma.clientDocument.create({
        data: {
          projectCode,
          filename: safe,
          originalName: file.name,
          uploadedBy: uploader,
          uploadedByRole: auth.isClient ? "client" : uploadedByRole,
          description: description || null,
        },
      });
      return NextResponse.json({ ok: true, id: doc.id, filename: safe });
    }

    const doc = await prisma.projectFile.create({
      data: {
        projectCode,
        filename: safe,
        originalName: file.name,
        uploadedBy: uploader,
        category,
        description: description || null,
      },
    });
    return NextResponse.json({ ok: true, id: doc.id, filename: safe });
  } catch (e: any) {
    console.error(e);
    return NextResponse.json({ error: e.message || "Upload failed" }, { status: 500 });
  }
}
