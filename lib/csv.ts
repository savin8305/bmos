/** Minimal CSV parser (handles quoted fields, escaped quotes, CRLF). */
export function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const s = text.replace(/\r\n?/g, "\n");

  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inQuotes) {
      if (c === '"') {
        if (s[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += c;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

/** Parse a date from common formats (ISO, DD/MM/YYYY, DD-MM-YYYY, YYYYMMDD). */
export function parseFlexibleDate(input: string): Date | null {
  const str = (input ?? "").trim();
  if (!str) return null;

  // YYYYMMDD (Tally style)
  if (/^\d{8}$/.test(str)) {
    const y = +str.slice(0, 4);
    const m = +str.slice(4, 6);
    const d = +str.slice(6, 8);
    const date = new Date(y, m - 1, d);
    return isNaN(date.getTime()) ? null : date;
  }

  // DD/MM/YYYY or DD-MM-YYYY (assume day-first; flip if clearly month-first)
  const m = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (m) {
    let a = +m[1];
    let b = +m[2];
    let y = +m[3];
    if (y < 100) y += 2000;
    let day = a;
    let month = b;
    if (a > 12 && b <= 12) {
      day = a;
      month = b;
    } else if (b > 12 && a <= 12) {
      day = b;
      month = a;
    }
    const date = new Date(y, month - 1, day);
    return isNaN(date.getTime()) ? null : date;
  }

  const iso = new Date(str);
  return isNaN(iso.getTime()) ? null : iso;
}
