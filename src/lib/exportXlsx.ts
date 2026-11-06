import * as XLSX from 'xlsx';

export type XlsxCell = string | number | boolean | null | undefined;

/**
 * Saves rows as a one-sheet workbook. Row keys become the header row, and
 * each column is sized to its longest value so the sheet opens readable.
 */
export function downloadXlsx(
  rows: Record<string, XlsxCell>[],
  filename: string,
  sheetName = 'Sheet1',
): void {
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = columnWidths(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, filename);
}

const MAX_COLUMN_WIDTH = 40;

function columnWidths(rows: Record<string, XlsxCell>[]): XLSX.ColInfo[] {
  // Same column order json_to_sheet uses: keys in order of first appearance.
  const keys = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  return keys.map((key) => {
    const longest = rows.reduce(
      (max, row) => Math.max(max, String(row[key] ?? '').length),
      key.length,
    );
    return { wch: Math.min(MAX_COLUMN_WIDTH, longest + 2) };
  });
}
