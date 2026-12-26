"use client";

import Link from "next/link";
import { useState } from "react";
import { DemoRibbon } from "@/legal/components/legal/DemoRibbon";
import { Disclaimer } from "@/legal/components/legal/Disclaimer";
import { Card } from "@/legal/components/ui/Card";
import { FilterChips, SearchInput, Select } from "@/legal/components/ui/fields";
import { PageHeader } from "@/legal/components/ui/layout";
import { QueryState } from "@/legal/components/ui/QueryState";
import { EmptyState } from "@/legal/components/ui/states";
import { ALL } from "@/legal/features/checklist/summary";
import { useSearch, useSources } from "@/legal/features/knowledge/queries";
import {
  provisionName,
  provisionPath,
} from "@/legal/features/knowledge/reading";
import type { KnowledgeSource } from "@/legal/types/source";

const LINK = "font-semibold text-brand-text underline";

function SourceRow({ source, version }: KnowledgeSource) {
  return (
    <li className="text-sm">
      <Link href={`/legal/knowledge/${source.id}`} className={LINK}>
        {source.title}
      </Link>
      <span className="block text-xs text-muted">
        {source.type} · {source.authority} · {source.category} · Version{" "}
        {version.versionNo}, in force from {version.effectiveFrom}
      </span>
    </li>
  );
}

function Browse({ sources }: { sources: KnowledgeSource[] }) {
  const [category, setCategory] = useState(ALL);
  const [authority, setAuthority] = useState(ALL);
  const shown = sources.filter(
    ({ source }) =>
      (category === ALL || source.category === category) &&
      (authority === ALL || source.authority === authority),
  );
  const recent = [...sources]
    .sort((a, b) =>
      b.version.effectiveFrom.localeCompare(a.version.effectiveFrom),
    )
    .slice(0, 3);

  return (
    <>
      <FilterChips
        label="Category"
        options={[ALL, ...new Set(sources.map((s) => s.source.category))]}
        value={category}
        onChange={setCategory}
      />
      <div className="max-w-sm">
        <Select
          label="Authority"
          value={authority}
          onChange={(event) => setAuthority(event.target.value)}
          options={[
            ALL,
            ...new Set(sources.map((s) => s.source.authority)),
          ].map((a) => ({ value: a, label: a }))}
        />
      </div>
      <Card title="Sources">
        {shown.length === 0 ? (
          <p className="text-sm text-muted">No source matches.</p>
        ) : (
          <ul className="space-y-3">
            {shown.map((entry) => (
              <SourceRow key={entry.source.id} {...entry} />
            ))}
          </ul>
        )}
      </Card>
      <Card title="Recently updated">
        <ul className="space-y-3">
          {recent.map((entry) => (
            <SourceRow key={entry.source.id} {...entry} />
          ))}
        </ul>
      </Card>
    </>
  );
}

export function KnowledgeHome() {
  const [query, setQuery] = useState("");
  const sources = useSources();
  const results = useSearch(query);
  return (
    <>
      <PageHeader
        title="Knowledge base"
        description="Published sources only."
        actions={
          <>
            <DemoRibbon />
            <Link href="/legal/templates" className={`${LINK} text-sm`}>
              Document templates
            </Link>
          </>
        }
      />
      <Disclaimer />
      <SearchInput
        label="Search sources and provisions"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      {query.trim() ? (
        <Card title="Search results">
          <QueryState query={results}>
            {(rows) =>
              rows.length === 0 ? (
                <p className="text-sm text-muted">Nothing published matches.</p>
              ) : (
                <ul className="space-y-3 text-sm">
                  {rows.map(({ source, provision }) => (
                    <li key={provision?.id ?? source.id}>
                      <Link
                        href={
                          provision
                            ? provisionPath(source.id, provision.id)
                            : `/legal/knowledge/${source.id}`
                        }
                        className={LINK}
                      >
                        {provision ? provisionName(provision) : source.title}
                      </Link>
                      <span className="block text-xs text-muted">
                        {provision ? source.title : "Source"}
                      </span>
                    </li>
                  ))}
                </ul>
              )
            }
          </QueryState>
        </Card>
      ) : (
        <QueryState query={sources}>
          {(rows) =>
            rows.length === 0 ? (
              <EmptyState
                title="Nothing published yet"
                message="Sources appear here once an administrator publishes them."
              />
            ) : (
              <Browse sources={rows} />
            )
          }
        </QueryState>
      )}
    </>
  );
}
