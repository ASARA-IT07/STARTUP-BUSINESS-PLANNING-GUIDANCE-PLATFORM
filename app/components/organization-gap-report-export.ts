export type GapReportExportOptions = {
  unassignedRoles: boolean;
  skillMismatches: boolean;
  missingEquipment: boolean;
  priorityRanking: boolean;
  costTotals: boolean;
};

export type GapReportExportRow = {
  description: string;
  type: 'Role' | 'Skill mismatch' | 'Equipment';
  priority: string;
  estimatedCost: number | null;
};

function escapeCsv(value: string): string {
  return `"${value.replaceAll('"', '""')}"`;
}

export function buildGapReportCsv(
  rows: GapReportExportRow[],
  options: GapReportExportOptions,
  currency: string,
): string {
  const exportRows = rows.filter(
    (row) =>
      (row.type === 'Role' && options.unassignedRoles) ||
      (row.type === 'Skill mismatch' && options.skillMismatches) ||
      (row.type === 'Equipment' && options.missingEquipment),
  );
  const headings = [
    '#',
    'Gap',
    'Type',
    ...(options.priorityRanking ? ['Priority'] : []),
    ...(options.costTotals ? [`Estimated total (${currency})`] : []),
  ];
  const exportTotal = exportRows.reduce(
    (sum, row) => sum + (row.estimatedCost ?? 0),
    0,
  );
  const csvRows = exportRows.map((row, index) => [
    String(index + 1),
    row.description,
    row.type,
    ...(options.priorityRanking ? [row.priority] : []),
    ...(options.costTotals
      ? [row.estimatedCost === null ? 'N/A' : String(row.estimatedCost)]
      : []),
  ]);
  if (options.costTotals) {
    csvRows.push([
      '',
      'Total money needed',
      '',
      ...(options.priorityRanking ? [''] : []),
      String(exportTotal),
    ]);
  }

  return [headings, ...csvRows]
    .map((row) => row.map(escapeCsv).join(','))
    .join('\r\n');
}
