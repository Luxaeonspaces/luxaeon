import { NextResponse } from "next/server";
import { cloudinaryConfig, signParams } from "@/lib/fileStorage";
import { resolveUploadTarget } from "@/lib/uploadTarget";
import { authorizeUpload } from "@/lib/uploadAuth";

export const runtime = "nodejs";

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

const DOCUMENT_EXTENSIONS = new Set([
  "pdf",
  "doc",
  "docx",
  "xls",
  "xlsx",
  "csv",
  "ppt",
  "pptx",
  "txt",
  "zip",
]);

const IMAGE_EXTENSIONS = new Set([
  "png",
  "jpg",
  "jpeg",
  "gif",
  "webp",
  "svg",
  "heic",
  "heif",
]);

const VIDEO_EXTENSIONS = new Set(["mp4", "mov", "webm", "avi"]);

function extension(filename) {
  return (filename || "").toLowerCase().split(".").pop() || "";
}

function validateFileType(fileName, kind) {
  const ext = extension(fileName);
  const supportsVideo = kind === "client" || kind === "project";

  if (
    !DOCUMENT_EXTENSIONS.has(ext) &&
    !IMAGE_EXTENSIONS.has(ext) &&
    !(supportsVideo && VIDEO_EXTENSIONS.has(ext))
  ) {
    return supportsVideo
      ? "Supported files: documents, images, or videos"
      : "Supported files: documents or images";
  }

  return null;
}

export async function POST(req) {
  try {
    const body = await req.json();

    const {
      kind = "project",
      procurementId,
      outflowId,
      transactionId,
      userId,
      projectCode,
      accessCode,
      uploadedByRole,
      fileName,
      fileSize,
    } = body;

    if (!fileName) {
      return NextResponse.json({ error: "fileName required" }, { status: 400 });
    }

    if (typeof fileSize === "number" && fileSize > MAX_UPLOAD_BYTES) {
      return NextResponse.json({ error: "Files must be 25 MB or smaller" }, { status: 400 });
    }

    const typeError = validateFileType(fileName, kind);
    if (typeError) {
      return NextResponse.json({ error: typeError }, { status: 400 });
    }

    // Same permission rules as /api/upload and /api/upload-complete.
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

    const cfg = cloudinaryConfig();
    if (!cfg) {
      return NextResponse.json(
        {
          error:
            "Direct upload requires Cloudinary to be configured (CLOUDINARY_CLOUD_NAME/API_KEY/API_SECRET)",
        },
        { status: 500 }
      );
    }

    // Leave documents are always filed under the signed-in employee's own id.
    const { subdir, filename } = resolveUploadTarget({
      kind,
      procurementId,
      outflowId,
      transactionId,
      userId: kind === "leave" ? auth.user.id : userId,
      projectCode,
      fileName,
    });

    const folder = `${cfg.folder}/${subdir}`;
    const publicId = filename.replace(/\.[^./]+$/, "");
    const timestamp = Math.floor(Date.now() / 1000);

    const signature = signParams(
      {
        folder,
        public_id: publicId,
        overwrite: "true",
        timestamp: String(timestamp),
      },
      cfg.apiSecret
    );

    return NextResponse.json({
      cloudName: cfg.cloudName,
      apiKey: cfg.apiKey,
      timestamp,
      signature,
      folder,
      publicId,
      filename,
      subdir,
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: e.message || "Could not prepare upload" }, { status: 500 });
  }
}
