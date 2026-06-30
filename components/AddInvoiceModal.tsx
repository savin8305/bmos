"use client";

import { useEffect, useState } from "react";
import useSWR from "swr";
import { format } from "date-fns";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Invoice } from "@/lib/types";

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export function AddInvoiceModal({ open, onClose, onSaved }: Props) {
  const { data: invData } = useSWR<{ invoices: Invoice[] }>(open ? "/api/invoices" : null);
  const { data: clientData } = useSWR<{ clients: { name: string }[] }>(open ? "/api/clients" : null);

  const today = format(new Date(), "yyyy-MM-dd");
  const in30 = format(new Date(Date.now() + 30 * 86400000), "yyyy-MM-dd");

  const [form, setForm] = useState({
    invoiceNumber: "",
    clientName: "",
    amount: "",
    currency: "INR",
    issueDate: today,
    dueDate: in30,
    description: "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    const count = invData?.invoices.length ?? 0;
    setForm((f) => ({
      ...f,
      invoiceNumber: f.invoiceNumber || `INV-${new Date().getFullYear()}-${String(count + 1).padStart(3, "0")}`,
    }));
  }, [open, invData]);

  const set = (p: Partial<typeof form>) => setForm((f) => ({ ...f, ...p }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.invoiceNumber || !form.clientName || !form.amount) {
      setError("Invoice number, client, and amount are required.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, amount: Number(form.amount) }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Save failed.");
      onSaved();
      onClose();
      setForm((f) => ({ ...f, invoiceNumber: "", clientName: "", amount: "", description: "" }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title="Add invoice" description="Track a new invoice.">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Invoice number *</Label>
            <Input value={form.invoiceNumber} onChange={(e) => set({ invoiceNumber: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>Client *</Label>
            <Input list="client-list" value={form.clientName} onChange={(e) => set({ clientName: e.target.value })} placeholder="Acme Corp" />
            <datalist id="client-list">
              {clientData?.clients.map((c) => <option key={c.name} value={c.name} />)}
            </datalist>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Amount (₹) *</Label>
            <Input type="number" value={form.amount} onChange={(e) => set({ amount: e.target.value })} placeholder="118000" />
          </div>
          <div className="space-y-1.5">
            <Label>Currency</Label>
            <Input value={form.currency} onChange={(e) => set({ currency: e.target.value })} />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Issue date</Label>
            <Input type="date" value={form.issueDate} onChange={(e) => set({ issueDate: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>Due date *</Label>
            <Input type="date" value={form.dueDate} onChange={(e) => set({ dueDate: e.target.value })} />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label>Description</Label>
          <Input value={form.description} onChange={(e) => set({ description: e.target.value })} placeholder="Q3 retainer" />
        </div>
        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Add invoice"}</Button>
        </div>
      </form>
    </Dialog>
  );
}
