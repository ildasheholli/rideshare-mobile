import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { KonfirmoLeximin } from "@/components/Njoftimet";
import { getSql } from "@/lib/db";
import { profiliIm } from "@/lib/lejet";

type KerkesaDetailProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ njoftim?: string | string[] }>;
};

export default async function KerkesaDetail({ params, searchParams }: KerkesaDetailProps) {
  return (
    <Suspense fallback={<main className="site-shell subpage" aria-busy="true">Po hapen detajet e kërkesës…</main>}>
      <KerkesaDetailContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function KerkesaDetailContent({ params, searchParams }: KerkesaDetailProps) {
  await connection();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!/^[1-9]\d{0,18}$/.test(id)) notFound();

  const rezultatProfilit = await profiliIm().then(
    (profil) => ({ profil }),
    (error: unknown) => {
      console.error("Sesioni i udhëtarit nuk mund të verifikohej.", error);
      return { gabim: true as const };
    },
  );

  if ("gabim" in rezultatProfilit) {
    return (
      <main className="site-shell subpage">
        <header className="topbar">
          <Link className="wordmark" href="/">
            <span className="wordmark-mark">R</span>
            <span>RideShare</span>
          </Link>
          <span className="topbar-location">DETAJET E KËRKESËS</span>
        </header>
        <section className="state-panel" role="alert">
          <h1>Kërkesa nuk u lexua</h1>
          <p>Nuk u verifikua hyrja. Provo përsëri pas pak.</p>
          <Link className="primary-action" href="/">Kthehu te njoftimet</Link>
        </section>
      </main>
    );
  }

  const profil = rezultatProfilit.profil;
  if (!profil) {
    return (
      <main className="site-shell subpage">
        <header className="topbar">
          <Link className="wordmark" href="/">
            <span className="wordmark-mark">R</span>
            <span>RideShare</span>
          </Link>
          <span className="topbar-location">DETAJET E KËRKESËS</span>
        </header>
        <section className="state-panel" role="alert">
          <h1>Hyr në RideShare</h1>
          <p>Hyr në llogarinë e udhëtarit për të hapur kërkesën.</p>
          <Link className="primary-action" href="/panel">Hyr në llogari</Link>
        </section>
      </main>
    );
  }

  const rezultatKerkeses = await (async () => {
    try {
      const sql = getSql();
      const rows = await sql`
      SELECT
        kerkesa.id::text AS kerkesa_id,
        kerkesa.status,
        udhetim.id AS udhetim_id,
        udhetim.nisja,
        udhetim.destinacioni,
        udhetim.ora,
        udhetim.vende,
        shofer.emri AS shoferi
      FROM udhetim_kerkesat AS kerkesa
      JOIN udhetimet AS udhetim ON udhetim.id = kerkesa.udhetim_id
      LEFT JOIN profilet AS shofer ON shofer.github_id = udhetim.shofer_id
      WHERE kerkesa.id = ${id}::bigint
        AND kerkesa.udhetar_id = ${profil.id}
      `;
      return { rows };
    } catch (error) {
      console.error("Kërkesa e udhëtarit nuk mund të lexohej.", error);
      return { gabim: true as const };
    }
  })();

  if ("gabim" in rezultatKerkeses) {
    return (
      <main className="site-shell subpage">
        <header className="topbar">
          <Link className="wordmark" href="/">
            <span className="wordmark-mark">R</span>
            <span>RideShare</span>
          </Link>
          <span className="topbar-location">DETAJET E KËRKESËS</span>
        </header>
        <section className="state-panel" role="alert">
          <h1>Kërkesa nuk u lexua</h1>
          <p>Nuk u lidhëm me serverin. Provo përsëri pas pak.</p>
          <Link className="primary-action" href="/">Kthehu te njoftimet</Link>
        </section>
      </main>
    );
  }

  const rreshtat = rezultatKerkeses.rows;
  if (rreshtat.length === 0) notFound();
  const kerkesa = rreshtat[0];
  const njoftimParam = Array.isArray(query.njoftim) ? query.njoftim[0] : query.njoftim;
  const njoftimId = njoftimParam && /^[1-9]\d{0,18}$/.test(njoftimParam) ? njoftimParam : null;

  return (
    <main className="site-shell subpage">
      <header className="topbar">
        <Link className="wordmark" href="/">
          <span className="wordmark-mark">R</span>
          <span>RideShare</span>
        </Link>
        <span className="topbar-location">DETAJET E KËRKESËS</span>
      </header>
      <Link className="back-link" href="/">← <span>Kthehu te njoftimet</span></Link>
      <section className="state-panel request-detail" aria-labelledby="request-detail-title">
        <p className="eyebrow"><span>DETAJET · K-{kerkesa.kerkesa_id}</span></p>
        <h1 id="request-detail-title">Kërkesa jote</h1>
        <p className="request-detail-route">
          {kerkesa.nisja} → {kerkesa.destinacioni} · {kerkesa.ora}
        </p>
        <dl className="request-detail-grid">
          <div><dt>Shoferi</dt><dd>{String(kerkesa.shoferi ?? "Shoferi")}</dd></div>
          <div><dt>Statusi</dt><dd>{kerkesa.status === "accepted" ? "U pranua" : "Në pritje"}</dd></div>
          <div><dt>Udhëtimi</dt><dd>{String(kerkesa.udhetim_id)}</dd></div>
          <div><dt>Vende të lira</dt><dd>{Number(kerkesa.vende)}</dd></div>
        </dl>
        {njoftimId && (
          <KonfirmoLeximin njoftimId={njoftimId} kerkesaId={String(kerkesa.kerkesa_id)} />
        )}
        <Link className="secondary-action" href="/">Kthehu te njoftimet</Link>
      </section>
      <footer className="page-footer">
        <span>RideShare <span className="footer-separator">/</span> Demo mësimore</span>
        <span>PA REZERVIM REAL</span>
      </footer>
    </main>
  );
}
