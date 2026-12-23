import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type {
  GapReportExportOptions,
  GapReportExportRow,
} from './organization-gap-report-export';

const { buildGapReportCsv } = (await import(
  new URL('./organization-gap-report-export.ts', import.meta.url).href,
)) as typeof import('./organization-gap-report-export');

const allOptions: GapReportExportOptions = {
  unassignedRoles: true,
  skillMismatches: true,
  missingEquipment: true,
  priorityRanking: true,
  costTotals: true,
};

function row(
  description: string,
  type: GapReportExportRow['type'],
  priority: string,
  estimatedCost: number | null,
): GapReportExportRow {
  return { description, type, priority, estimatedCost };
}

describe('buildGapReportCsv', () => {
  it('exports all gap types with sequential row numbers and a total', () => {
    const rows = [
      row('Backend developer', 'Role', 'High', 1200),
      row('Cloud security', 'Skill mismatch', 'Medium', 300),
      row('Laptop', 'Equipment', 'Low', 800),
    ];

    const csv = buildGapReportCsv(rows, allOptions, 'LKR');

    assert.equal(
      csv,
      [
        '"#","Gap","Type","Priority","Estimated total (LKR)"',
        '"1","Backend developer","Role","High","1200"',
        '"2","Cloud security","Skill mismatch","Medium","300"',
        '"3","Laptop","Equipment","Low","800"',
        '"","Total money needed","","","2300"',
      ].join('\r\n'),
    );
  });

  it('applies each include toggle and totals only the selected rows', () => {
    const rows = [
      row('Role gap', 'Role', 'High', 100),
      row('Skill gap', 'Skill mismatch', 'Medium', 250),
      row('Equipment gap', 'Equipment', 'Low', 50),
    ];
    const options = {
      ...allOptions,
      unassignedRoles: false,
      missingEquipment: false,
    };

    const csv = buildGapReportCsv(rows, options, 'LKR');

    assert.equal(
      csv,
      [
        '"#","Gap","Type","Priority","Estimated total (LKR)"',
        '"1","Skill gap","Skill mismatch","Medium","250"',
        '"","Total money needed","","","250"',
      ].join('\r\n'),
    );
  });

  it('omits optional priority and cost columns when disabled', () => {
    const rows = [row('Role gap', 'Role', 'High', 100)];
    const options = {
      ...allOptions,
      priorityRanking: false,
      costTotals: false,
    };

    const csv = buildGapReportCsv(rows, options, 'USD');

    assert.equal(
      csv,
      '"#","Gap","Type"\r\n"1","Role gap","Role"',
    );
  });

  it('outputs N/A for null costs and counts them as zero in the total', () => {
    const rows = [
      row('Unknown price', 'Equipment', 'Low', null),
      row('Known price', 'Equipment', 'Medium', 42),
    ];

    const csv = buildGapReportCsv(rows, allOptions, 'LKR');

    assert.equal(
      csv,
      [
        '"#","Gap","Type","Priority","Estimated total (LKR)"',
        '"1","Unknown price","Equipment","Low","N/A"',
        '"2","Known price","Equipment","Medium","42"',
        '"","Total money needed","","","42"',
      ].join('\r\n'),
    );
  });

  it('keeps total row columns aligned when priority is omitted', () => {
    const rows = [row('Laptop', 'Equipment', 'Low', 20)];
    const options = { ...allOptions, priorityRanking: false };

    const csv = buildGapReportCsv(rows, options, 'USD');

    assert.equal(
      csv,
      [
        '"#","Gap","Type","Estimated total (USD)"',
        '"1","Laptop","Equipment","20"',
        '"","Total money needed","","20"',
      ].join('\r\n'),
    );
  });

  it('returns headings and a zero total when no selected rows remain', () => {
    const rows = [row('Role gap', 'Role', 'High', 100)];
    const options = { ...allOptions, unassignedRoles: false };

    const csv = buildGapReportCsv(rows, options, 'EUR');

    assert.equal(
      csv,
      [
        '"#","Gap","Type","Priority","Estimated total (EUR)"',
        '"","Total money needed","","","0"',
      ].join('\r\n'),
    );
  });

  it('quotes commas, doubles quotes, and preserves multiline field values', () => {
    const rows = [row('Role, "Lead"\nEngineer', 'Role', 'High, "P1"', 10)];

    const csv = buildGapReportCsv(rows, allOptions, 'LKR');

    assert.equal(
      csv,
      [
        '"#","Gap","Type","Priority","Estimated total (LKR)"',
        '"1","Role, ""Lead""\nEngineer","Role","High, ""P1""","10"',
        '"","Total money needed","","","10"',
      ].join('\r\n'),
    );
  });

  it('uses CRLF between CSV records and the supplied currency in the heading', () => {
    const rows = [row('Laptop', 'Equipment', 'Low', 100)];
    const options = { ...allOptions, costTotals: true };

    const csv = buildGapReportCsv(rows, options, 'USD');

    assert.ok(csv.startsWith('"#","Gap","Type","Priority","Estimated total (USD)"'));
    assert.equal(csv.split('\r\n').length, 3);
    assert.equal(csv.replaceAll('\r\n', '').includes('\n'), false);
  });
});
