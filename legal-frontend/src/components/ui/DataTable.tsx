"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";

export interface Column<T> {
  header: string;
  render: (row: T) => React.ReactNode;
  sortValue?: (row: T) => string | number;
}

export function DataTable<T>({
  caption,
  columns,
  rows,
  rowKey,
  pageSize = 10,
}: {
  caption: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  pageSize?: number;
}) {
  const [sort, setSort] = useState<{
    header: string;
    ascending: boolean;
  } | null>(null);
  const [page, setPage] = useState(0);

  const sortValue = columns.find(
    (column) => column.header === sort?.header,
  )?.sortValue;
  const sorted = [...rows];
  if (sort && sortValue) {
    sorted.sort((a, b) => {
      const result = String(sortValue(a)).localeCompare(
        String(sortValue(b)),
        undefined,
        {
          numeric: true,
        },
      );
      return sort.ascending ? result : -result;
    });
  }
  const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const current = Math.min(page, pages - 1);

  return (
    <div>
      <div className="overflow-x-auto rounded-xl border border-line-soft">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead className="bg-field text-heading">
            <tr>
              {columns.map((column) => {
                const active = sort?.header === column.header;
                return (
                  <th
                    key={column.header}
                    scope="col"
                    aria-sort={
                      active
                        ? sort.ascending
                          ? "ascending"
                          : "descending"
                        : undefined
                    }
                    className="px-3 py-2"
                  >
                    {column.sortValue ? (
                      <button
                        type="button"
                        className="font-bold"
                        onClick={() =>
                          setSort({
                            header: column.header,
                            ascending: active ? !sort.ascending : true,
                          })
                        }
                      >
                        {column.header}{" "}
                        {active ? (sort.ascending ? "▲" : "▼") : "↕"}
                      </button>
                    ) : (
                      column.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {sorted
              .slice(current * pageSize, (current + 1) * pageSize)
              .map((row) => (
                <tr key={rowKey(row)} className="border-t border-line-soft">
                  {columns.map((column) => (
                    <td key={column.header} className="px-3 py-2">
                      {column.render(row)}
                    </td>
                  ))}
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="mt-2 flex items-center justify-end gap-2 text-sm">
          <Button
            variant="secondary"
            disabled={current === 0}
            onClick={() => setPage(current - 1)}
          >
            Previous
          </Button>
          <span>
            Page {current + 1} of {pages}
          </span>
          <Button
            variant="secondary"
            disabled={current === pages - 1}
            onClick={() => setPage(current + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
