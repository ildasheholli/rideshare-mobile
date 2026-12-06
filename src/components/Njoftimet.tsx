"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type Njoftim = {
  id: string;
  kerkesaId: string;
  tipi: "accepted";
  createdAt: string;
  readAt: string | null;
  udhetimId: string;
  nisja: string;
  destinacioni: string;
  ora: string;
  shoferi: string;
};

type LeximiEvent = {
  id: string;
  readAt: string;
};

function lidhjaPerNjoftimin(njoftim: Njoftim) {
  return `/kerkesa/${encodeURIComponent(njoftim.kerkesaId)}?njoftim=${encodeURIComponent(njoftim.id)}`;
}

export function Njoftimet() {
  const [njoftimet, setNjoftimet] = useState<Njoftim[]>([]);
  const [lidhja, setLidhja] = useState<"loading" | "online" | "offline">("loading");
  const [autorizuar, setAutorizuar] = useState<boolean | null>(null);
  const [hapur, setHapur] = useState(false);
  const [njoftimIRi, setNjoftimIRi] = useState<Njoftim | null>(null);
  const seenIds = useRef(new Set<string>());
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let disposed = false;
    let inFlight = false;
    let hasLoaded = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let controller: AbortController | undefined;

    async function readNotifications() {
      if (disposed || inFlight) return;
      inFlight = true;
      controller = new AbortController();

      try {
        const response = await fetch("/api/njoftimet", {
          cache: "no-store",
          signal: controller.signal,
        });

        if (response.status === 401) {
          if (!disposed) setAutorizuar(false);
        } else if (!response.ok) {
          throw new Error("Njoftimet nuk u lexuan.");
        } else {
          const result = (await response.json()) as { njoftimet: Njoftim[] };
          if (!disposed) {
            setAutorizuar(true);
            setNjoftimet(result.njoftimet);
            setLidhja("online");

            if (hasLoaded) {
              const teReja = result.njoftimet.filter((njoftim) => !seenIds.current.has(njoftim.id));
              for (const njoftim of teReja) seenIds.current.add(njoftim.id);
              const iPalexuari = teReja.find((njoftim) => !njoftim.readAt);
              if (iPalexuari) {
                setNjoftimIRi(iPalexuari);
                if (toastTimer.current) clearTimeout(toastTimer.current);
                toastTimer.current = setTimeout(() => setNjoftimIRi(null), 6000);
              }
            } else {
              for (const njoftim of result.njoftimet) seenIds.current.add(njoftim.id);
              hasLoaded = true;
            }
          }
        }
      } catch {
        if (!disposed && !controller?.signal.aborted) setLidhja("offline");
      } finally {
        inFlight = false;
        if (!disposed) timer = setTimeout(readNotifications, 5000);
      }
    }

    function refreshNow() {
      if (timer) clearTimeout(timer);
      void readNotifications();
    }

    window.addEventListener("online", refreshNow);
    void readNotifications();

    return () => {
      disposed = true;
      if (timer) clearTimeout(timer);
      controller?.abort();
      if (toastTimer.current) clearTimeout(toastTimer.current);
      window.removeEventListener("online", refreshNow);
    };
  }, []);

  useEffect(() => {
    function handleRead(event: Event) {
      const { id, readAt } = (event as CustomEvent<LeximiEvent>).detail;
      setNjoftimet((current) =>
        current.map((njoftim) => (njoftim.id === id ? { ...njoftim, readAt } : njoftim)),
      );
    }

    window.addEventListener("rideshare:notification-read", handleRead);
    return () => window.removeEventListener("rideshare:notification-read", handleRead);
  }, []);

  if (autorizuar === false) return null;

  const tePalexuara = njoftimet.filter((njoftim) => !njoftim.readAt).length;

  return (
    <aside className="notification-center" aria-label="Njoftimet e mia">
      {njoftimIRi && (
        <div className="notification-toast" role="status" aria-live="polite">
          <span>{njoftimIRi.shoferi} e pranoi kërkesën tënde.</span>
          <Link href={lidhjaPerNjoftimin(njoftimIRi)} onClick={() => setNjoftimIRi(null)}>
            Hape
          </Link>
          <button type="button" aria-label="Mbyll njoftimin" onClick={() => setNjoftimIRi(null)}>
            ×
          </button>
        </div>
      )}

      <button
        className="notification-toggle"
        type="button"
        aria-expanded={hapur}
        aria-controls="notification-list"
        aria-label={`Njoftimet${tePalexuara ? `, ${tePalexuara} të palexuara` : ""}`}
        onClick={() => setHapur((current) => !current)}
      >
        <span aria-hidden="true">🔔</span>
        {tePalexuara > 0 && <span className="notification-count">{tePalexuara}</span>}
      </button>

      {hapur && (
        <section className="notification-panel" id="notification-list" aria-labelledby="notification-title">
          <div className="notification-heading">
            <h2 id="notification-title">Njoftimet</h2>
            <span>{tePalexuara} të palexuara</span>
          </div>
          {lidhja === "offline" && (
            <p className="notification-state" role="status">Pa lidhje · po provojmë sërish.</p>
          )}
          {lidhja === "loading" && njoftimet.length === 0 && (
            <p className="notification-state" role="status">Po lexohen njoftimet…</p>
          )}
          {njoftimet.length === 0 && lidhja === "online" ? (
            <p className="notification-state">Ende pa njoftime.</p>
          ) : (
            <ul className="notification-list">
              {njoftimet.map((njoftim) => (
                <li key={njoftim.id}>
                  <Link
                    className={`notification-item${njoftim.readAt ? "" : " notification-item-unread"}`}
                    href={lidhjaPerNjoftimin(njoftim)}
                    onClick={() => {
                      setHapur(false);
                    }}
                  >
                    <span className="notification-item-status">
                      N-{njoftim.id} · {njoftim.readAt ? "I LEXUAR" : "I PALEXUAR"}
                    </span>
                    <strong>{njoftim.shoferi} e pranoi kërkesën</strong>
                    <span>Kërkesa K-{njoftim.kerkesaId} · udhëtimi {njoftim.udhetimId}</span>
                    <span>{njoftim.nisja} → {njoftim.destinacioni} · {njoftim.ora}</span>
                    <time dateTime={njoftim.createdAt}>
                      {new Date(njoftim.createdAt).toLocaleString("sq-XK")}
                    </time>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </aside>
  );
}

export function KonfirmoLeximin({
  njoftimId,
  kerkesaId,
}: {
  njoftimId: string;
  kerkesaId: string;
}) {
  const [gjendja, setGjendja] = useState<"reading" | "read" | "error">("reading");
  const [prova, setProva] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function markAsRead() {
      setGjendja("reading");
      try {
        const response = await fetch("/api/njoftimet", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: njoftimId, kerkesaId }),
        });
        if (!response.ok) throw new Error("Leximi nuk u ruajt.");

        const result = (await response.json()) as LeximiEvent;
        if (!cancelled) {
          setGjendja("read");
          window.dispatchEvent(
            new CustomEvent("rideshare:notification-read", {
              detail: { id: result.id, readAt: result.readAt },
            }),
          );
        }
      } catch {
        if (!cancelled) setGjendja("error");
      }
    }

    void markAsRead();
    return () => {
      cancelled = true;
    };
  }, [njoftimId, kerkesaId, prova]);

  if (gjendja === "reading") {
    return <p className="notification-read-state" role="status">Po ruhet leximi në server…</p>;
  }
  if (gjendja === "error") {
    return (
      <div className="notification-read-error">
        <p role="alert">Leximi nuk u ruajt; njoftimi mbetet i palexuar.</p>
        <button type="button" className="secondary-action" onClick={() => setProva((current) => current + 1)}>
          Provo përsëri
        </button>
      </div>
    );
  }
  return <p className="notification-read-state" role="status">Njoftimi u shënua si i lexuar.</p>;
}
