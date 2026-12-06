import { connection } from "next/server";
import { getSql } from "@/lib/db";
import { profiliIm } from "@/lib/lejet";

const noStoreHeaders = {
  "Cache-Control": "private, no-store, max-age=0",
  Vary: "Cookie",
};

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: noStoreHeaders });
}

function eshteObjekt(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function GET() {
  await connection();

  try {
    const profil = await profiliIm();
    if (!profil) return json({ error: "Hyr në llogari për të parë njoftimet." }, 401);

    const sql = getSql();
    const rows = await sql`
      SELECT
        njoftim.id::text AS id,
        njoftim.kerkesa_id::text AS kerkesa_id,
        njoftim.tipi,
        njoftim.created_at::text AS created_at,
        njoftim.read_at::text AS read_at,
        udhetim.id AS udhetim_id,
        udhetim.nisja,
        udhetim.destinacioni,
        udhetim.ora,
        shofer.emri AS shoferi
      FROM udhetim_njoftimet AS njoftim
      JOIN udhetim_kerkesat AS kerkesa ON kerkesa.id = njoftim.kerkesa_id
      JOIN udhetimet AS udhetim ON udhetim.id = kerkesa.udhetim_id
      LEFT JOIN profilet AS shofer ON shofer.github_id = udhetim.shofer_id
      WHERE njoftim.udhetar_id = ${profil.id}
      ORDER BY njoftim.created_at DESC, njoftim.id DESC
      LIMIT 100
    `;

    return json({
      njoftimet: rows.map((row) => ({
        id: String(row.id),
        kerkesaId: String(row.kerkesa_id),
        tipi: String(row.tipi),
        createdAt: String(row.created_at),
        readAt: row.read_at === null ? null : String(row.read_at),
        udhetimId: String(row.udhetim_id),
        nisja: String(row.nisja),
        destinacioni: String(row.destinacioni),
        ora: String(row.ora),
        shoferi: String(row.shoferi ?? "Shoferi"),
      })),
    });
  } catch (error) {
    console.error("Njoftimet nuk mund të lexoheshin.", error);
    return json({ error: "Njoftimet nuk mund të lexohen tani." }, 503);
  }
}

export async function PATCH(request: Request) {
  await connection();
  const body: unknown = await request.json().catch(() => null);
  const id = eshteObjekt(body) ? body.id : undefined;
  const kerkesaId = eshteObjekt(body) ? body.kerkesaId : undefined;

  if (
    typeof id !== "string" ||
    !/^[1-9]\d{0,18}$/.test(id) ||
    typeof kerkesaId !== "string" ||
    !/^[1-9]\d{0,18}$/.test(kerkesaId)
  ) {
    return json({ error: "Njoftimi nuk u gjet." }, 400);
  }

  try {
    const profil = await profiliIm();
    if (!profil) return json({ error: "Hyr në llogari për të hapur njoftimin." }, 401);

    const sql = getSql();
    const rows = await sql`
      UPDATE udhetim_njoftimet
      SET read_at = COALESCE(read_at, now())
      WHERE id = ${id}::bigint
        AND kerkesa_id = ${kerkesaId}::bigint
        AND udhetar_id = ${profil.id}
      RETURNING id::text AS id, kerkesa_id::text AS kerkesa_id, read_at::text AS read_at
    `;

    if (rows.length === 0) return json({ error: "Njoftimi nuk u gjet." }, 404);

    return json({
      id: String(rows[0].id),
      kerkesaId: String(rows[0].kerkesa_id),
      readAt: String(rows[0].read_at),
    });
  } catch (error) {
    console.error("Njoftimi nuk mund të shënohej si i lexuar.", error);
    return json({ error: "Leximi nuk u ruajt. Provo përsëri." }, 503);
  }
}
