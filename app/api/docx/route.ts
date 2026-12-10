import { NextRequest, NextResponse } from "next/server";
import { getSessionUserWithPerms } from "@/lib/sessionUser";
import { canGenerateProjectDocument, FEE_DOCUMENT_DENIED } from "@/lib/feeAccess";
import { fillDocxTemplate, contextFromProjectCode } from "@/lib/docxFill";
import type { TemplateContext } from "@/lib/templateMap";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const auth = await getSessionUserWithPerms();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const type = String(body.type || "invoice");
    if (!canGenerateProjectDocument(auth.perms.canSeeFees, type)) {
      return NextResponse.json({ error: FEE_DOCUMENT_DENIED }, { status: 403 });
    }
    const projectCode = body.projectCode as string | undefined;

    if (!projectCode) {
      return NextResponse.json({ error: "projectCode required for live data fill" }, { status: 400 });
    }

    let ctx: TemplateContext = await contextFromProjectCode(projectCode, {
      invoiceNo: body.invoiceNo || undefined,
      dueDate: body.dueDate || undefined,
      phase: body.phase || undefined,
      lineItems: body.lineItems || undefined,
      designFee: body.amount != null ? Number(body.amount) : undefined,
      amountPaid: body.amountPaid != null ? Number(body.amountPaid) : undefined,
      clientName: body.clientName || undefined,
      extraDescription: body.extraDescription || undefined,
    });

    const { buffer, filename } = await fillDocxTemplate(type, ctx);
    const responseBody = new Uint8Array(buffer).buffer as ArrayBuffer;

    return new NextResponse(responseBody, {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (e: any) {
    console.error(e);
    return NextResponse.json({ error: e.message || "DOCX generation failed" }, { status: 500 });
  }
}

/** GET ?type=invoice&projectCode=LX-... for simple download links */
export async function GET(req: NextRequest) {
  try {
    const auth = await getSessionUserWithPerms();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const url = new URL(req.url);
    const type = url.searchParams.get("type") || "invoice";
    if (!canGenerateProjectDocument(auth.perms.canSeeFees, type)) {
      return NextResponse.json({ error: FEE_DOCUMENT_DENIED }, { status: 403 });
    }
    const projectCode = url.searchParams.get("projectCode");
    if (!projectCode) {
      return NextResponse.json({ error: "projectCode required" }, { status: 400 });
    }
    const ctx = await contextFromProjectCode(projectCode);
    const { buffer, filename } = await fillDocxTemplate(type, ctx);
    const body = new Uint8Array(buffer).buffer as ArrayBuffer;
    return new NextResponse(body, {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "DOCX failed" }, { status: 500 });
  }
}
