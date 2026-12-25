"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowUpRight, BookOpenText, FileText, ShieldCheck } from "lucide-react";
import {
  getDocumentsSnapshot,
  parseDocumentsSnapshot,
  subscribeToDocuments,
} from "@/services/mock/document-service";
import { toKnowledgeSource } from "@/services/mock/knowledge-base-service";
import type { KnowledgeSource } from "@/types/knowledge-base";

export function KnowledgeBaseBrowser() {
  const searchParams = useSearchParams();
  const documentSnapshot = useSyncExternalStore(
    subscribeToDocuments,
    getDocumentsSnapshot,
    () => null,
  );
  const { documents, error } = parseDocumentsSnapshot(documentSnapshot);
  const sources = documents
    .filter(
      (document) =>
        document.purpose === "OFFICIAL_LEGAL_SOURCE" &&
        document.status === "PUBLISHED",
    )
    .map(toKnowledgeSource);
  const requestedSourceId = searchParams.get("source");

  if (error) {
    return (
      <section className="content-card checklist-empty" role="alert">
        <ShieldCheck aria-hidden="true" size={25} />
        <h3>Saved information needs attention</h3>
        <p>{error}</p>
        <p>Your saved information has not been changed.</p>
      </section>
    );
  }

  if (sources.length === 0) {
    return (
      <div className="knowledge-base-workspace">
        <section className="content-card knowledge-empty">
          <BookOpenText aria-hidden="true" size={26} />
          <h3>No published source records</h3>
          <p>
            Records appear here after review and publication. Private owner
            evidence and unpublished drafts are not shown.
          </p>
          <Link className="text-link" href="/legal/documents">
            Open document workflow
            <ArrowUpRight aria-hidden="true" size={14} />
          </Link>
        </section>
      </div>
    );
  }

  return (
    <KnowledgeSources
      requestedSourceId={requestedSourceId}
      sources={sources}
    />
  );
}

function KnowledgeSources({
  sources,
  requestedSourceId,
}: {
  sources: KnowledgeSource[];
  requestedSourceId: string | null;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("ALL");
  const categories = [...new Set(sources.map((source) => source.category))].sort();
  const filtered = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return sources.filter((source) => {
      const text = [
        source.title,
        source.issuingAuthority,
        source.category,
        source.sourceClassification,
        source.summary,
      ]
        .join(" ")
        .toLocaleLowerCase();
      return (
        (category === "ALL" || source.category === category) &&
        text.includes(normalizedQuery)
      );
    });
  }, [category, query, sources]);

  const selected =
    filtered.find((source) => source.id === requestedSourceId) ??
    filtered[0] ??
    null;

  return (
    <div className="knowledge-base-workspace">
      <div className="knowledge-base-layout">
        <section className="content-card knowledge-source-list">
          <div className="knowledge-filters">
            <label>
              <span className="visually-hidden">Search published sources</span>
              <input
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search title, authority, category"
                type="search"
                value={query}
              />
            </label>
            <label>
              <span className="visually-hidden">Filter source category</span>
              <select
                onChange={(event) => setCategory(event.target.value)}
                value={category}
              >
                <option value="ALL">All categories</option>
                {categories.map((sourceCategory) => (
                  <option key={sourceCategory} value={sourceCategory}>
                    {sourceCategory}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="checklist-result-count" aria-live="polite">
            {filtered.length} published {filtered.length === 1 ? "source" : "sources"}
          </p>
          <div className="knowledge-source-items">
            {filtered.map((source) => (
              <Link
                aria-current={selected?.id === source.id ? "page" : undefined}
                className="knowledge-source-item"
                href={`/legal/knowledge-base?source=${encodeURIComponent(source.id)}`}
                key={source.id}
              >
                <span className="knowledge-source-icon">
                  <FileText aria-hidden="true" size={16} />
                </span>
                <span>
                  <strong>{source.title}</strong>
                  <small>{source.issuingAuthority}</small>
                </span>
              </Link>
            ))}
            {filtered.length === 0 && (
              <p className="checklist-no-results">
                No published sources match this search.
              </p>
            )}
          </div>
        </section>

        {selected ? (
          <KnowledgeSourceDetails source={selected} />
        ) : (
          <section className="content-card knowledge-detail-empty">
            <p>Select a source to inspect its recorded metadata.</p>
          </section>
        )}
      </div>
    </div>
  );
}

function KnowledgeSourceDetails({ source }: { source: KnowledgeSource }) {
  return (
    <article className="content-card knowledge-source-detail">
      <div className="knowledge-source-detail-heading">
        <span className="status-chip document-status-published">
          Published to Knowledge Base
        </span>
        <h3>{source.title}</h3>
        <p>{source.issuingAuthority || "Issuing authority not recorded"}</p>
      </div>

      <dl className="knowledge-metadata">
        <div>
          <dt>Category</dt>
          <dd>{source.category}</dd>
        </div>
        <div>
          <dt>Source classification</dt>
          <dd>{source.sourceClassification || "Not recorded"}</dd>
        </div>
        <div>
          <dt>Publication date</dt>
          <dd>{formatDate(source.publicationDate)}</dd>
        </div>
        <div>
          <dt>Effective date</dt>
          <dd>{formatDate(source.effectiveDate)}</dd>
        </div>
        <div>
          <dt>Version</dt>
          <dd>{source.version}</dd>
        </div>
        <div>
          <dt>Review date</dt>
          <dd>{formatDate(source.reviewedAt)}</dd>
        </div>
      </dl>

      <section className="knowledge-summary">
        <h4>Curator summary</h4>
        <p>
          {source.summary ||
            "No curator summary has been recorded for this source."}
        </p>
      </section>

      <section className="knowledge-summary knowledge-provisions">
        <h4>Recorded provisions</h4>
        {source.provisions.length > 0 ? (
          <ul>
            {source.provisions.map((provision, index) => (
              <li key={`${source.id}-provision-${index}`}>{provision}</li>
            ))}
          </ul>
        ) : (
          <p>No provision references were recorded.</p>
        )}
        <small>
            Curator summaries and provision references are not legal advice or
            independently verified. Confirm current legal effect with the issuing
            authority.
        </small>
      </section>

      <div className="knowledge-source-unavailable">
        <FileText aria-hidden="true" size={16} />
        <p>
          Source files are not stored here. Consult the issuing authority’s
          publication to confirm the document.
        </p>
      </div>
    </article>
  );
}

function formatDate(value: string | null): string {
  if (!value) {
    return "Not recorded";
  }
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString();
}
