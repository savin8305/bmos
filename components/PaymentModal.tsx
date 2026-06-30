"use client";

import { useEffect, useState } from "react";
import { format } from "date-fns";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { formatINR } from "@/lib/invoices";
import type { Invoice } from "@/lib/types";

interface Props {
  invoice: Invoice | null;
  onClose: () => void;
  onSaved: () => void;
}

export function PaymentModal({ invoice, onClose, onSaved }: Props) {
  const remaining = invoice ? invoice.amount - invoice.paidAmount : 0;
  const [form, setForm] = useState({ amount: "", method: "bank_transfer", reference: "", paidAt: format(new Date(), "yyyy-MM-dd") });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (invoice) {
      setForm((f) => ({ ...f, amount: String(invoice.amount - invoice.paidAmount), paidAt: format(new Date(), "yyyy-MM-dd") }));
      setError(null);
    }
  }, [invoice]);

  if (!invoice) return null;
  const set = (p: Partial<typeof form>) => setForm((f) => ({ ...f, ...p }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const amount = Number(form.amount);
    if (!amount || amount <= 0) {
      setError("Enter a positive amount.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/invoices/${invoice!.id}/payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount, method: form.method, reference: form.reference, paidAt: form.paidAt }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Failed.");
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={!!invoice} onClose={onClose} title="Record payment" description={`${invoice.invoiceNumber} · ${invoice.clientName} · ${formatINR(remaining, invoice.currency)} remaining`}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Amount (₹)</Label>
            <Input type="number" value={form.amount} onChange={(e) => set({ amount: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>Date</Label>
            <Input type="date" value={form.paidAt} onChange={(e) => set({ paidAt: e.target.value })} />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Method</Label>
            <Select value={form.method} onChange={(e) => set({ method: e.target.value })}>
              <option value="bank_transfer">Bank transfer</option>
              <option value="upi">UPI</option>
              <option value="cheque">Cheque</option>
              <option value="cash">Cash</option>
              <option value="other">Other</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Reference</Label>
            <Input value={form.reference} onChange={(e) => set({ reference: e.target.value })} placeholder="UTR / cheque no." />
          </div>
        </div>
        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Record payment"}</Button>
        </div>
      </form>
    </Dialog>
  );
}
