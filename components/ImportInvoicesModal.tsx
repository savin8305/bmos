"use client";

import { useRef, useState } from "react";
import { Upload, Loader2, FileText, AlertCircle } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { formatINR } from "@/lib/invoices";

interface PreviewRow {
  invoiceNumber: string;
  clientName: string;
  amount: number;
  issueDate: string | null;
  dueDate: string | null;
  status: string;
  error?: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  onImported: () => void;
}

const SAMPLE = `Invoice Number,Client Name,Amount,Issue Date,Due Date,Status,Description
INV-2024-001,Acme Corp,118000,01/06/2024,30/06/2024,unpaid,Q3 retainer`;

export function ImportInvoicesModal({ open, onClose, onImported }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [csv, setCsv] = useState("");
  const [preview, setPreview] = useState<PreviewRow[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);

  async function loadFile(file: File) {
    const text = await file.text();
    setCsv(text);
    await doPreview(text);
  }

  async function doPreview(text: string) {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/invoices/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csv: text }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not parse CSV.");
      setPreview(body.preview);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Parse failed.");
    } finally {
      setBusy(false);
    }
  }

  async function commit() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/invoices/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csv, commit: true }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Import failed.");
      setResult(`Imported ${body.imported}, updated ${body.updated}, skipped ${body.skipped}.`);
      onImported();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed.");
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setCsv("");
    setPreview(null);
    setError(null);
    setResult(null);
  }

  const validCount = preview?.filter((r) => !r.error).length ?? 0;

  return (
    <Dialog
      open={open}
      onClose={() => { reset(); onClose(); }}
      title="Import invoices from CSV"
      description="Columns: Invoice Number, Client Name, Amount, Issue Date, Due Date, Status, Description"
      className="max-w-2xl"
    >
      {!preview ? (
        <div className="space-y-3">
          <div
            onClick={() => inputRef.current?.click()}
            className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-border px-6 py-8 text-center hover:bg-accent/50"
          >
            <Upload className="mb-2 size-6 text-muted-foreground" />
            <p className="text-sm font-medium">Click to choose a .csv file</p>
            <input ref={inputRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => e.target.files?.[0] && loadFile(e.target.files[0])} />
          </div>
          <button onClick={() => doPreview(SAMPLE)} className="text-xs text-blue-600 underline dark:text-blue-400">
            Try with a sample row
          </button>
          {error && <p className="flex items-center gap-1.5 text-sm text-red-600 dark:text-red-400"><AlertCircle className="size-4" />{error}</p>}
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            <FileText className="mr-1 inline size-4" />
            {preview.length} rows parsed · <span className="font-medium text-foreground">{validCount} valid</span>
            {preview.length - validCount > 0 && `, ${preview.length - validCount} with errors`}
          </p>
          <div className="max-h-64 overflow-auto rounded-lg border border-border">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-muted/60 text-muted-foreground">
                <tr>
                  <th className="px-2 py-1.5 text-left">Invoice</th>
                  <th className="px-2 py-1.5 text-left">Client</th>
                  <th className="px-2 py-1.5 text-left">Amount</th>
                  <th className="px-2 py-1.5 text-left">Due</th>
                  <th className="px-2 py-1.5 text-left">Status</th>
                </tr>
              </thead>
              <tbody>
                {preview.slice(0, 50).map((r, i) => (
                  <tr key={i} className={r.error ? "bg-red-50 dark:bg-red-950/30" : ""}>
                    <td className="px-2 py-1.5">{r.invoiceNumber || "—"}</td>
                    <td className="px-2 py-1.5">{r.clientName || "—"}</td>
                    <td className="px-2 py-1.5">{r.amount ? formatINR(r.amount) : "—"}</td>
                    <td className="px-2 py-1.5">{r.dueDate ? new Date(r.dueDate).toLocaleDateString() : "—"}</td>
                    <td className="px-2 py-1.5">{r.error ? <span className="text-red-600 dark:text-red-400" title={r.error}>error</span> : r.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
          {result && <p className="text-sm text-emerald-600 dark:text-emerald-400">{result}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={reset} disabled={busy}>Choose another</Button>
            <Button onClick={commit} disabled={busy || validCount === 0}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : null}
              Import {validCount} invoice{validCount === 1 ? "" : "s"}
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
