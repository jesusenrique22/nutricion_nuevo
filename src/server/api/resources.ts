import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { detectBufferMimeType } from "@/lib/detect-buffer-mime";
import { isPublicMediaFolder } from "@/lib/media-access-policy";
import { revalidatePublicSiteMediaCache } from "@/lib/public-site-media";
import {
  CHUNKED_UPLOAD_PART_BYTES,
  type UploadKind,
  resolveUploadMime,
  validateUploadMetadata,
} from "@/lib/upload-policy";
import { limitUploadByKey } from "@/lib/ratelimit";
import {
  cancelChunkedUpload,
  completeChunkedUpload,
  initChunkedUpload,
  storeChunkedUploadPart,
} from "@/server/services/chunked-upload.service";
import { processAdminMediaUpload } from "@/server/services/admin-media-upload.service";
import { registerMediaAsset } from "@/server/services/media-library.service";
import {
  canAccessResourceContent,
  canAccessResourceVideo,
} from "@/server/services/media-access.service";
import {
  openStoredFileUrl,
  storedFileToResponse,
} from "@/lib/stored-file";
import { isServableContentUrl } from "@/lib/stored-file-label";
import { prisma } from "@/server/db/prisma";


type RouteContext = { params: Promise<{ path: string[] }> };

async function requireAdmin() {
  const session = await auth();
  if (session?.user?.role !== "ADMIN" || !session.user.id) return null;
  return session;
}

async function handleDirectUpload(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const rl = await limitUploadByKey(`admin:${session.user.id}`);
  if (!rl.success) {
    return NextResponse.json(
      { error: "Demasiadas subidas. Esperá unos segundos." },
      { status: 429 },
    );
  }

  const formData = await req.formData();
  const file = formData.get("file");
  const folder = formData.get("folder");
  const kindRaw = formData.get("kind");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Archivo requerido" }, { status: 400 });
  }

  const safeFolder =
    typeof folder === "string" && /^[\w-]+$/.test(folder)
      ? folder
      : "resources";

  const kind =
    kindRaw === "pdf" ||
    kindRaw === "image" ||
    kindRaw === "video" ||
    kindRaw === "proof" ||
    kindRaw === "any"
      ? (kindRaw as UploadKind)
      : "any";

  const result = await processAdminMediaUpload(file, {
    folder: safeFolder,
    kind,
    ownerId: session.user.id,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.message }, { status: 400 });
  }

  return NextResponse.json({
    url: result.url,
    mimeType: result.mimeType,
    fileName: result.fileName,
    id: result.id,
  });
}

async function handleInit(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const rl = await limitUploadByKey(`admin-chunk-init:${session.user.id}`);
  if (!rl.success) {
    return NextResponse.json(
      { error: "Demasiadas subidas. Esperá unos segundos." },
      { status: 429 },
    );
  }

  const body = (await req.json()) as {
    fileName?: string;
    mimeType?: string;
    folder?: string;
    kind?: UploadKind;
    totalSize?: number;
  };

  const fileName = body.fileName?.trim();
  const totalSize = body.totalSize;
  const folder =
    typeof body.folder === "string" && /^[\w-]+$/.test(body.folder)
      ? body.folder
      : "resources";
  const kind =
    body.kind === "pdf" ||
    body.kind === "image" ||
    body.kind === "video" ||
    body.kind === "proof"
      ? body.kind
      : "any";

  if (!fileName || typeof totalSize !== "number" || totalSize <= 0) {
    return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
  }

  const mimeType =
    body.mimeType?.trim() || resolveUploadMime(new File([], fileName));

  const validation = validateUploadMetadata(
    fileName,
    mimeType,
    totalSize,
    kind,
  );
  if (!validation.ok) {
    return NextResponse.json({ error: validation.message }, { status: 400 });
  }

  const totalChunks = Math.ceil(totalSize / CHUNKED_UPLOAD_PART_BYTES);
  const uploadSession = await initChunkedUpload({
    ownerId: session.user.id,
    fileName,
    mimeType: validation.mime,
    folder,
    kind,
    totalSize,
    totalChunks,
  });

  return NextResponse.json(uploadSession);
}

async function handleChunk(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const rl = await limitUploadByKey(`admin-chunk:${session.user.id}`);
  if (!rl.success) {
    return NextResponse.json(
      { error: "Demasiadas subidas. Esperá unos segundos." },
      { status: 429 },
    );
  }

  const formData = await req.formData();
  const sessionId = formData.get("sessionId");
  const chunkIndexRaw = formData.get("chunkIndex");
  const chunk = formData.get("chunk");

  if (
    typeof sessionId !== "string" ||
    typeof chunkIndexRaw !== "string" ||
    !(chunk instanceof Blob)
  ) {
    return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
  }

  const chunkIndex = Number(chunkIndexRaw);
  if (!Number.isInteger(chunkIndex) || chunkIndex < 0) {
    return NextResponse.json({ error: "Índice inválido." }, { status: 400 });
  }

  // Antes de leer el cuerpo: el tope de tamaño (UPLOAD_LIMITS) se comprueba sobre el tamaño
  // declarado y sobre el archivo ya ensamblado, pero sin esto cada fragmento
  // podía traer lo que quisiera y meter mucho más en memoria entremedio.
  if (chunk.size > CHUNKED_UPLOAD_PART_BYTES) {
    return NextResponse.json(
      { error: "Fragmento demasiado grande." },
      { status: 413 },
    );
  }

  const buffer = Buffer.from(await chunk.arrayBuffer());
  if (buffer.length === 0) {
    return NextResponse.json({ error: "Fragmento vacío." }, { status: 400 });
  }

  const progress = await storeChunkedUploadPart({
    sessionId,
    ownerId: session.user.id,
    chunkIndex,
    data: buffer,
  });

  return NextResponse.json(progress);
}

async function handleComplete(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const rl = await limitUploadByKey(`admin-chunk-complete:${session.user.id}`);
  if (!rl.success) {
    return NextResponse.json(
      { error: "Demasiadas subidas. Esperá unos segundos." },
      { status: 429 },
    );
  }

  const body = (await req.json()) as { sessionId?: string };
  if (!body.sessionId?.trim()) {
    return NextResponse.json({ error: "Sesión inválida." }, { status: 400 });
  }

  const stored = await completeChunkedUpload({
    sessionId: body.sessionId.trim(),
    ownerId: session.user.id,
  });

  // Registrar SIEMPRE, no solo imágenes: el MediaAsset es lo que permite
  // resolver el nombre del archivo en el panel y recuperar la ruta local de
  // subidas antiguas. Sin él, un PDF subido por fragmentos quedaba huérfano.
  const asset = await registerMediaAsset(stored, {
    folder: stored.folder,
    fileName: stored.fileName,
    ownerId: session.user.id,
  });
  const assetId = asset.id;

  if (isPublicMediaFolder("resources")) {
    revalidatePublicSiteMediaCache();
    revalidatePath("/");
    revalidatePath("/login");
    revalidatePath("/register");
    revalidatePath("/dashboard/admin/personalizar");
  }

  revalidatePath("/dashboard/admin/resources");

  return NextResponse.json({
    url: stored.url,
    mimeType: stored.mimeType,
    id: assetId,
  });
}

async function handleCancel(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const body = (await req.json()) as { sessionId?: string };
  if (!body.sessionId?.trim()) {
    return NextResponse.json({ error: "Sesión inválida." }, { status: 400 });
  }

  await cancelChunkedUpload({
    sessionId: body.sessionId.trim(),
    ownerId: session.user.id,
  });

  return NextResponse.json({ ok: true });
}

async function streamToBuffer(stream: NodeJS.ReadableStream): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

async function handleContent(id: string) {
  const allowed = await canAccessResourceContent(id);
  if (!allowed) {
    const session = await auth();
    return new Response(session?.user ? "No autorizado" : "Inicia sesión", {
      status: session?.user ? 403 : 401,
    });
  }

  const resource = await prisma.resource.findUnique({
    where: { id },
    select: { contentUrl: true, type: true, title: true },
  });
  if (!resource?.contentUrl) {
    return new Response("Sin contenido", { status: 404 });
  }

  // Sin normalizar: un PDF alojado en otro dominio pierde el host y deja de
  // poder abrirse. openStoredFileUrl ya normaliza para los casos internos.
  const contentUrl = resource.contentUrl.trim();

  // Una ruta local del equipo de la nutricionista no existe para nadie más.
  if (!isServableContentUrl(contentUrl)) {
    console.warn("[resources/content] contentUrl no servible", contentUrl);
    return new Response(
      "El archivo de este recurso no está subido a la plataforma. Volvé a cargarlo desde Admin → Recursos con «Subir PDF».",
      { status: 404 },
    );
  }

  // Un solo open: leer el buffer y quedarse con el mime del mismo stream.
  // Abrirlo dos veces dejaba un descargador de GridFS colgado por request.
  const file = await openStoredFileUrl(contentUrl);
  if (!file) {
    console.warn("[resources/content] archivo no encontrado", contentUrl);
    return new Response(
      "Archivo no encontrado. Volvé a subir el PDF o archivo desde Admin → Recursos.",
      { status: 404 },
    );
  }

  const buffer = await streamToBuffer(file.stream);
  if (buffer.length === 0) {
    console.warn("[resources/content] archivo vacío", contentUrl);
    return new Response(
      "El archivo quedó vacío en el almacenamiento. Volvé a subirlo desde Admin → Recursos.",
      { status: 404 },
    );
  }

  const mimeType = detectBufferMimeType(buffer, file.mimeType);
  const kind = contentKindFromMime(mimeType);

  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": mimeType,
      "Content-Length": String(buffer.length),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Content-Kind": kind,
      "Content-Disposition": "inline",
    },
  });
}

async function handleVideo(id: string) {
  const resource = await prisma.resource.findUnique({
    where: { id },
    select: { videoUrl: true },
  });
  if (!resource?.videoUrl) {
    return new Response("Sin video", { status: 404 });
  }

  const allowed = await canAccessResourceVideo(id, resource.videoUrl);
  if (!allowed) {
    const session = await auth();
    return new Response(session?.user ? "No autorizado" : "Inicia sesión", {
      status: session?.user ? 403 : 401,
    });
  }

  const file = await openStoredFileUrl(resource.videoUrl);
  if (!file) {
    return new Response("Video no encontrado", { status: 404 });
  }

  return storedFileToResponse(file, { inline: true });
}

/** Nombre de archivo legible: el del recurso, no el aleatorio del almacenamiento. */
function downloadFileName(title: string, storedName?: string): string {
  const ext = storedName?.includes(".")
    ? storedName.slice(storedName.lastIndexOf("."))
    : "";
  const base = title.trim().replace(/[^\w\s.\-()]+/g, "").trim() || "recurso";
  return ext && !base.toLowerCase().endsWith(ext.toLowerCase())
    ? `${base}${ext}`
    : base;
}

/**
 * Descarga del archivo, solo si la nutricionista la habilitó en el recurso.
 *
 * Va por streaming y no por buffer: el archivo no pasa entero por la memoria
 * de la función y el navegador empieza a recibirlo de inmediato.
 */
async function handleDownload(id: string) {
  const allowed = await canAccessResourceContent(id);
  if (!allowed) {
    const session = await auth();
    return new Response(session?.user ? "No autorizado" : "Inicia sesión", {
      status: session?.user ? 403 : 401,
    });
  }

  const resource = await prisma.resource.findUnique({
    where: { id },
    select: { contentUrl: true, title: true, allowDownload: true },
  });
  if (!resource?.contentUrl) {
    return new Response("Sin contenido", { status: 404 });
  }

  // La admin siempre puede bajar su propio material; el paciente solo si está
  // habilitado. Sin este control alcanzaría con adivinar la URL.
  if (!resource.allowDownload) {
    const session = await auth();
    if (session?.user?.role !== "ADMIN") {
      return new Response(
        "La descarga de este recurso no está habilitada.",
        { status: 403 },
      );
    }
  }

  const contentUrl = resource.contentUrl.trim();
  if (!isServableContentUrl(contentUrl)) {
    return new Response("El archivo no está subido a la plataforma.", {
      status: 404,
    });
  }

  const file = await openStoredFileUrl(contentUrl);
  if (!file) {
    return new Response("Archivo no encontrado.", { status: 404 });
  }

  return storedFileToResponse(
    { ...file, fileName: downloadFileName(resource.title, file.fileName) },
    { inline: false },
  );
}

function contentKindFromMime(mimeType: string) {
  if (mimeType.startsWith("image/")) return "image";
  if (mimeType === "application/pdf") return "pdf";
  // Word/Excel/PowerPoint: se sabe qué son, pero no hay visor. Distinguirlos de
  // "unknown" evita que el visor intente abrirlos como PDF y muestre un error.
  if (
    mimeType.startsWith("application/vnd.openxmlformats-officedocument") ||
    mimeType === "application/msword" ||
    mimeType === "application/vnd.ms-excel" ||
    mimeType === "application/vnd.ms-powerpoint"
  ) {
    return "document";
  }
  return "unknown";
}

function closeOpenedFile(file: { stream: { destroy?: () => void } }) {
  try {
    file.stream.destroy?.();
  } catch {
    // HEAD no consume el stream; cerrarlo evita fugas en GridFS.
  }
}

/** HEAD no puede bajar el PDF entero: el visor solo necesita tipo y permiso. */
async function handleContentHead(id: string) {
  const allowed = await canAccessResourceContent(id);
  if (!allowed) {
    const session = await auth();
    return new Response(null, { status: session?.user ? 403 : 401 });
  }

  const resource = await prisma.resource.findUnique({
    where: { id },
    select: { contentUrl: true },
  });
  if (!resource?.contentUrl) {
    return new Response(null, { status: 404 });
  }

  const contentUrl = resource.contentUrl.trim();
  if (!isServableContentUrl(contentUrl)) {
    return new Response(null, { status: 404 });
  }

  const file = await openStoredFileUrl(contentUrl);
  if (!file) {
    return new Response(null, { status: 404 });
  }
  closeOpenedFile(file);

  const mimeType = file.mimeType || "application/octet-stream";
  return new Response(null, {
    status: 200,
    headers: {
      "Content-Type": mimeType,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Content-Kind": contentKindFromMime(mimeType),
      "Content-Disposition": "inline",
    },
  });
}

export async function GET(_req: Request, context: RouteContext) {
  try {
    const path = (await context.params).path ?? [];
    // `await` y no `return promesa`: sin esperar acá, un rechazo escapa del
    // try/catch y la respuesta sale vacía en vez de con el motivo del fallo.
    if (path.length === 2 && path[1] === "content") {
      return await handleContent(path[0]);
    }
    if (path.length === 2 && path[1] === "video") {
      return await handleVideo(path[0]);
    }
    if (path.length === 2 && path[1] === "download") {
      return await handleDownload(path[0]);
    }
    return new Response("No encontrado", { status: 404 });
  } catch (err) {
    console.error("[resources]", err);
    return new Response("Error al cargar contenido", { status: 500 });
  }
}

export async function HEAD(req: Request, context: RouteContext) {
  try {
    const path = (await context.params).path ?? [];
    if (path.length === 2 && path[1] === "content") {
      return await handleContentHead(path[0]);
    }
    return await GET(req, context);
  } catch (err) {
    console.error("[resources/head]", err);
    return new Response(null, { status: 500 });
  }
}

export async function POST(req: NextRequest, context: RouteContext) {
  try {
    const path = (await context.params).path ?? [];
    if (path[0] !== "upload") {
      return NextResponse.json({ error: "No encontrado" }, { status: 404 });
    }
    // `await` obligatorio: sin él el rechazo no llega al catch de abajo y el
    // panel recibía un 500 sin cuerpo — la subida parecía fallar en silencio.
    if (path.length === 1) return await handleDirectUpload(req);
    if (path[1] === "init") return await handleInit(req);
    if (path[1] === "chunk") return await handleChunk(req);
    if (path[1] === "complete") return await handleComplete(req);
    if (path[1] === "cancel") return await handleCancel(req);
    return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  } catch (err) {
    console.error("[resources/upload]", err);
    const message =
      err instanceof Error
        ? err.message
        : "No pudimos subir el archivo. Intentá de nuevo.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
