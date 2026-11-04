"use client";
// Shared documents: uploads by the parents and attachments filed from the child's mails.
import { acceptAttachment, fmtWhen, safeFileName } from "@harmony/domain";
import { type FormEvent, useCallback, useRef, useState } from "react";
import AppShell from "@/components/AppShell";
import { Icon } from "@/components/art";
import { ErrorNote } from "@/components/ui";
import { api, send } from "@/lib/api";
import { useRefresh } from "@/lib/changes";
import { CATEGORIES, formatSize, openDocument } from "@/lib/documents";
import type { FamilyData } from "@/lib/session";
import type { Category, Doc } from "@/lib/types";

const ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp,.heic,.heif,.doc,.docx,.xls,.xlsx,.odt,.txt";

export default function Documents() {
  return <AppShell>{(data) => <Library data={data} />}</AppShell>;
}

function Library({ data }: { data: FamilyData }) {
  const [docs, setDocs] = useState<Doc[]>([]);
  const [filter, setFilter] = useState<Category | "all">("all");

  const load = useCallback(() => api<Doc[]>("/documents").then(setDocs, () => {}), []);
  useRefresh(load);

  const shown = filter === "all" ? docs : docs.filter((d) => d.category === filter);

  async function setCategory(d: Doc, category: Category) {
    setDocs((all) => all.map((x) => (x.id === d.id ? { ...x, category } : x)));
    await api(`/documents/${d.id}`, { method: "PATCH", body: { category } }).catch(load);
  }

  async function remove(d: Doc) {
    if (!confirm(`Supprimer « ${d.name} » pour vous deux ?`)) return;
    await api(`/documents/${d.id}`, { method: "DELETE" }).catch(() => {});
    load();
  }

  return (
    <main className="mx-auto grid max-w-5xl gap-5 px-4 sm:px-6 lg:grid-cols-[1fr_1.6fr]">
      {data.readOnly ? (
        <section className="card h-fit p-5 text-sm text-muted sm:p-6">
          Lecture seule : vos documents restent consultables. Abonnez-vous depuis les réglages pour
          en ajouter.
        </section>
      ) : (
        <UploadCard onDone={load} />
      )}

      <section aria-labelledby="library" className="card p-5 sm:p-6">
        <h1 id="library" className="font-display text-2xl font-medium">
          Documents de {data.child.firstName}
        </h1>
        <fieldset className="mt-4 flex flex-wrap gap-2">
          <legend className="sr-only">Filtrer par catégorie</legend>
          {(["all", ...Object.keys(CATEGORIES)] as (Category | "all")[]).map((c) => (
            <button
              type="button"
              key={c}
              onClick={() => setFilter(c)}
              aria-pressed={filter === c}
              className={`rounded-full px-3.5 py-1.5 text-sm font-bold ${filter === c ? "bg-brand text-white" : "bg-bg text-muted hover:text-ink"}`}
            >
              {c === "all" ? "Tous" : CATEGORIES[c]}
            </button>
          ))}
        </fieldset>

        {shown.length === 0 ? (
          <p className="mt-5 rounded-2xl bg-bg px-4 py-3 text-muted">
            {docs.length === 0
              ? "Aucun document pour l'instant. Ajoutez-en un, ou laissez les pièces jointes des mails arriver ici toutes seules."
              : "Rien dans cette catégorie."}
          </p>
        ) : (
          <ul className="mt-4 space-y-2">
            {shown.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-bg p-3">
                <button
                  type="button"
                  onClick={() => openDocument(d.id)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-brand">
                    <Icon name="folder" className="size-5" />
                  </span>
                  <span className="min-w-0">
                    <b className="block truncate text-sm hover:underline">{d.name}</b>
                    <span className="text-xs text-muted">
                      {formatSize(d.size)} · {fmtWhen(d.createdAt)}
                      {d.mailId && " · venu d'un mail"}
                    </span>
                  </span>
                </button>
                <label className="sr-only" htmlFor={`cat-${d.id}`}>
                  Catégorie de {d.name}
                </label>
                <select
                  id={`cat-${d.id}`}
                  value={d.category}
                  onChange={(e) => setCategory(d, e.target.value as Category)}
                  disabled={data.readOnly}
                  className="rounded-full border border-line bg-white px-3 py-1.5 text-sm font-semibold disabled:opacity-60"
                >
                  {Object.entries(CATEGORIES).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
                {!d.mailId && !data.readOnly && (
                  <button
                    type="button"
                    onClick={() => remove(d)}
                    aria-label={`Supprimer ${d.name}`}
                    className="grid size-9 place-items-center rounded-full text-muted hover:bg-white hover:text-side-a"
                  >
                    <Icon name="trash" className="size-5" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

/** Ask the API for a signed URL, send the file straight to storage, then record it. */
function UploadCard({ onDone }: { onDone: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [category, setCategory] = useState<Category>("SCHOOL");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  async function upload(e: FormEvent) {
    e.preventDefault();
    if (!file) return;
    const name = safeFileName(file.name);
    const mime = file.type || "application/octet-stream";
    const check = acceptAttachment({ mime, filename: name, size: file.size });
    if (!check.ok)
      return setError(
        check.reason === "too_big"
          ? "Ce fichier dépasse 10 Mo."
          : "Ce type de fichier n'est pas accepté (PDF, images, Word, Excel, texte).",
      );
    setBusy(true);
    setError("");
    setNote("");
    try {
      const ticket = await send<{ objectKey: string; url: string }>("POST", "/documents/uploads", {
        name,
        size: file.size,
        mime,
        category,
      });
      const put = await fetch(ticket.url, {
        method: "PUT",
        body: file,
        headers: { "content-type": mime },
      });
      if (!put.ok) throw new Error(`upload ${put.status}`);
      await send("POST", "/documents", { objectKey: ticket.objectKey, name, category });
    } catch {
      setBusy(false);
      return setError("L'envoi a échoué. Réessayez.");
    }
    setBusy(false);
    setFile(null);
    if (input.current) input.current.value = "";
    setNote(`« ${name} » est disponible pour vous deux.`);
    onDone();
  }

  return (
    <section aria-labelledby="upload" className="card h-fit p-5 sm:p-6">
      <h2 id="upload" className="flex items-center gap-2 text-lg font-bold">
        <span className="grid size-9 place-items-center rounded-full bg-sky text-side-b">
          <Icon name="plus" className="size-5" />
        </span>
        Ajouter un document
      </h2>
      <form onSubmit={upload} className="mt-4 space-y-4">
        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-line bg-bg px-4 py-6 text-center hover:border-leaf">
          <Icon name="folder" className="size-8 text-brand" />
          <span className="font-bold">{file ? file.name : "Choisir un fichier"}</span>
          <span className="text-sm text-muted">
            {file ? formatSize(file.size) : "PDF, photo, Word… 10 Mo maximum"}
          </span>
          <input
            ref={input}
            type="file"
            accept={ACCEPT}
            className="sr-only"
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null);
              setError("");
              setNote("");
            }}
          />
        </label>
        <div className="space-y-1.5">
          <label htmlFor="category" className="block text-sm font-bold">
            Catégorie
          </label>
          <select
            id="category"
            value={category}
            onChange={(e) => setCategory(e.target.value as Category)}
            className="min-h-12 w-full rounded-2xl border border-line bg-bg px-4"
          >
            {Object.entries(CATEGORIES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
        <ErrorNote>{error}</ErrorNote>
        {note && (
          <p role="status" className="text-sm font-semibold text-brand">
            {note}
          </p>
        )}
        <button
          type="submit"
          disabled={!file || busy}
          className="btn btn-primary w-full disabled:opacity-50"
        >
          {busy ? "Envoi…" : "Ajouter"}
        </button>
        <p className="text-xs text-muted">
          Pas de documents médicaux pour le moment (ordonnances, comptes rendus) : leur hébergement
          demande des garanties particulières.
        </p>
      </form>
    </section>
  );
}
