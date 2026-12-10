/** One CSV cell: quoted when needed, and made safe to open in a spreadsheet. */
export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let text = String(value);
  // A cell starting with = + - @ (or tab / carriage return) could run as a formula in Excel.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function csvLine(values: unknown[]): string {
  return values.map(csvCell).join(",");
}

/** A whole CSV file, with a byte-order mark so Excel reads it as UTF-8. */
export function csvFile(header: string[], rows: unknown[][]): string {
  return "﻿" + [csvLine(header), ...rows.map(csvLine)].join("\r\n") + "\r\n";
}
