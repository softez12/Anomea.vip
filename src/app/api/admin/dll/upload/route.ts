import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, ensureSchema } from "@/db";
import { dllUploadChunks, dllUploads } from "@/db/schema";
import { getSession, isOwner } from "@/lib/auth";
import {
  cleanupStaleUploads,
  DLL_CHUNK_SIZE,
  MAX_DLL_CHUNKS,
  MAX_DLL_SIZE,
  saveDllRelease,
  sanitizeDllFilename,
  toBuffer,
} from "@/lib/dll";

export const dynamic = "force-dynamic";

const MAX_ERROR = { error: "Некорректный запрос" };

/**
 * Chunked DLL upload (owner ShowYT only).
 * POST JSON: { uploadId?, filename, version?, size, totalChunks, index, data(base64) }
 * The first request (no uploadId) opens an upload session; every request stores
 * one chunk. When all chunks are present the server assembles the file, checks
 * the MZ header and stores it as the new active release.
 */
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!isOwner(session)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const raw = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!raw) {
    return NextResponse.json(MAX_ERROR, { status: 400 });
  }

  const index = Number(raw.index);
  const dataB64 = typeof raw.data === "string" ? raw.data : "";
  let uploadId = typeof raw.uploadId === "string" && raw.uploadId ? raw.uploadId : null;

  if (!Number.isInteger(index) || index < 0 || !dataB64) {
    return NextResponse.json({ error: "Некорректный фрагмент" }, { status: 400 });
  }

  const chunk = Buffer.from(dataB64, "base64");
  if (chunk.length === 0) {
    return NextResponse.json({ error: "Пустой фрагмент" }, { status: 400 });
  }
  if (chunk.length > DLL_CHUNK_SIZE) {
    return NextResponse.json({ error: "Фрагмент слишком большой" }, { status: 413 });
  }

  await ensureSchema();
  const db = await getDb();

  try {
    if (!uploadId) {
      const filename = sanitizeDllFilename(typeof raw.filename === "string" ? raw.filename : "");
      if (!filename) {
        return NextResponse.json({ error: "Выберите файл .dll" }, { status: 400 });
      }
      const size = Number(raw.size);
      const totalChunks = Number(raw.totalChunks);
      if (!Number.isInteger(size) || size <= 0) {
        return NextResponse.json({ error: "Пустой файл" }, { status: 400 });
      }
      if (size > MAX_DLL_SIZE) {
        return NextResponse.json(
          { error: `Файл больше ${Math.round(MAX_DLL_SIZE / 1024 / 1024)} МБ` },
          { status: 413 }
        );
      }
      if (!Number.isInteger(totalChunks) || totalChunks < 1 || totalChunks > MAX_DLL_CHUNKS) {
        return NextResponse.json({ error: "Некорректное число фрагментов" }, { status: 400 });
      }
      if (index !== 0) {
        return NextResponse.json({ error: "Первый фрагмент должен иметь индекс 0" }, { status: 400 });
      }

      await cleanupStaleUploads(db);

      const version =
        (typeof raw.version === "string" ? raw.version.trim().slice(0, 40) : "") || null;
      const [created] = await db
        .insert(dllUploads)
        .values({
          filename,
          version,
          size,
          totalChunks,
          uploadedBy: session!.userId,
        })
        .returning();
      uploadId = (created as { id: string }).id;
    }

    const activeUploadId: string = uploadId;
    const [upload] = await db
      .select()
      .from(dllUploads)
      .where(eq(dllUploads.id, activeUploadId));
    if (!upload) {
      return NextResponse.json({ error: "Сессия загрузки не найдена" }, { status: 404 });
    }
    if (upload.uploadedBy !== session!.userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (index >= upload.totalChunks) {
      return NextResponse.json({ error: "Индекс вне диапазона" }, { status: 400 });
    }

    await db
      .insert(dllUploadChunks)
      .values({ uploadId: activeUploadId, idx: index, data: chunk })
      .onConflictDoUpdate({
        target: [dllUploadChunks.uploadId, dllUploadChunks.idx],
        set: { data: chunk },
      });

    const received = await db
      .select({ idx: dllUploadChunks.idx })
      .from(dllUploadChunks)
      .where(eq(dllUploadChunks.uploadId, activeUploadId));

    if (received.length < upload.totalChunks) {
      return NextResponse.json({
        success: true,
        done: false,
        uploadId: activeUploadId,
        received: received.length,
        totalChunks: upload.totalChunks,
      });
    }

    const cleanup = async () => {
      await db.delete(dllUploadChunks).where(eq(dllUploadChunks.uploadId, activeUploadId));
      await db.delete(dllUploads).where(eq(dllUploads.id, activeUploadId));
    };

    const parts = await db
      .select()
      .from(dllUploadChunks)
      .where(eq(dllUploadChunks.uploadId, activeUploadId))
      .orderBy(dllUploadChunks.idx);

    const byIndex = new Map<number, Buffer>();
    for (const part of parts as { idx: number; data: Buffer | Uint8Array }[]) {
      byIndex.set(part.idx, toBuffer(part.data));
    }
    const buffers: Buffer[] = [];
    let total = 0;
    for (let i = 0; i < upload.totalChunks; i++) {
      const part = byIndex.get(i);
      if (!part) {
        await cleanup();
        return NextResponse.json({ error: "Не хватает фрагментов" }, { status: 400 });
      }
      buffers.push(part);
      total += part.length;
    }
    if (total !== upload.size) {
      await cleanup();
      return NextResponse.json({ error: "Размер файла не совпал" }, { status: 400 });
    }
    const data = Buffer.concat(buffers);
    if (data.length < 2 || data[0] !== 0x4d || data[1] !== 0x5a) {
      await cleanup();
      return NextResponse.json({ error: "Файл не является DLL (нет сигнатуры MZ)" }, { status: 400 });
    }

    const meta = await saveDllRelease(db, {
      filename: upload.filename,
      version: upload.version,
      data,
      uploadedBy: session!.userId,
    });
    await cleanup();

    return NextResponse.json({ success: true, done: true, dll: meta }, { status: 201 });
  } catch (err) {
    console.error("DLL upload error:", err);
    return NextResponse.json({ error: "Не удалось сохранить DLL" }, { status: 500 });
  }
}
