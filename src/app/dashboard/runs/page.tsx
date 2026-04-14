"use client";

import { useEffect, useState, useMemo } from "react";
import { getRows, insertRow, updateRow, deleteRow } from "@/lib/supabase/db";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Search, Plus, Trash2, Pencil, MoreHorizontal, Loader2, AlertCircle } from "lucide-react";

const TABLE_PREFIX = process.env.NEXT_PUBLIC_TABLE_PREFIX || "flowtide_";
const TABLE_NAME = `${TABLE_PREFIX}runs`;

type Row = Record<string, unknown>;

export default function RunsPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selectedRow, setSelectedRow] = useState<Row | null>(null);
  const [form, setForm] = useState<Record<string, string>>({ name: "", status: "", started_at: "", completed_at: "", duration: "", success_count: "", error_count: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getRows<Row>(TABLE_NAME, { orderBy: "created_at", ascending: false, limit: 200 })
      .then(setRows)
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    if (!search.trim()) return rows;
    const q = search.toLowerCase();
    return rows.filter((row) =>
      Object.values(row).some((v) => String(v ?? "").toLowerCase().includes(q))
    );
  }, [rows, search]);

  const resetForm = () => setForm({ name: "", status: "", started_at: "", completed_at: "", duration: "", success_count: "", error_count: "" });

  const handleCreate = async () => {
    setSaving(true);
    try {
      const created = await insertRow(TABLE_NAME, form);
      if (created) setRows((prev) => [created as Row, ...prev]);
      setCreateOpen(false);
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (row: Row) => {
    setSelectedRow(row);
    setForm({
      name: String(row.name ?? ""),
      status: String(row.status ?? ""),
      started_at: String(row.started_at ?? ""),
      completed_at: String(row.completed_at ?? ""),
      duration: String(row.duration ?? ""),
      success_count: String(row.success_count ?? ""),
      error_count: String(row.error_count ?? ""),
    });
    setEditOpen(true);
  };

  const handleEdit = async () => {
    if (!selectedRow) return;
    setSaving(true);
    try {
      await updateRow(TABLE_NAME, String(selectedRow.id), form);
      setRows((prev) =>
        prev.map((r) => (r.id === selectedRow.id ? { ...r, ...form } : r))
      );
      setEditOpen(false);
      setSelectedRow(null);
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  const openDelete = (row: Row) => {
    setSelectedRow(row);
    setDeleteOpen(true);
  };

  const handleDelete = async () => {
    if (!selectedRow) return;
    setSaving(true);
    try {
      await deleteRow(TABLE_NAME, String(selectedRow.id));
      setRows((prev) => prev.filter((r) => r.id !== selectedRow.id));
      setDeleteOpen(false);
      setSelectedRow(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-white">Runs</h1>
        <Badge variant="outline" className="text-white/60 border-white/20">
          {loading ? "Loading..." : `${rows.length} records`}
        </Badge>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-white/[0.06] bg-brand-surface-light text-white">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-white/50 uppercase tracking-wider">Total Runs</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{loading ? "—" : rows.length}</p>
          </CardContent>
        </Card>
        <Card className="border-white/[0.06] bg-brand-surface-light text-white">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-white/50 uppercase tracking-wider">Showing</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{loading ? "—" : filtered.length}</p>
          </CardContent>
        </Card>
        <Card className="border-white/[0.06] bg-brand-surface-light text-white">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-white/50 uppercase tracking-wider">Last 24h</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{loading ? "—" : rows.filter(r => {
              const d = new Date(String(r.created_at ?? ""));
              return !isNaN(d.getTime()) && Date.now() - d.getTime() < 86400000;
            }).length}</p>
          </CardContent>
        </Card>
        <Card className="border-white/[0.06] bg-brand-surface-light text-white">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-white/50 uppercase tracking-wider">By Status</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm font-medium">
              {Object.entries(
                rows.reduce<Record<string, number>>((acc, r) => {
                  const k = String(r.status ?? "other");
                  acc[k] = (acc[k] || 0) + 1;
                  return acc;
                }, {})
              ).map(([k, v]) => `${k}: ${v}`).join(", ") || "—"}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-center gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-white/40" />
          <Input
            placeholder="Search runs..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 border-white/[0.06] bg-white/[0.03] text-white placeholder:text-white/30"
          />
        </div>
        <Button
          onClick={() => { resetForm(); setCreateOpen(true); }}
          className="bg-brand-primary hover:bg-brand-primary/90 text-white"
        >
          <Plus className="mr-2 size-4" />
          Add Run
        </Button>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-24">
          <Loader2 className="size-6 animate-spin text-white/40" />
        </div>
      )}

      {!loading && filtered.length === 0 && (
        <div className="flex flex-col items-center justify-center py-24 space-y-4">
          <AlertCircle className="size-12 text-white/20" />
          <p className="text-lg font-medium text-white/60">No runs found</p>
          <p className="text-sm text-white/40">
            {search ? "Try a different search term." : "Get started by adding your first run."}
          </p>
          {!search && (
            <Button
              onClick={() => { resetForm(); setCreateOpen(true); }}
              className="bg-brand-primary hover:bg-brand-primary/90 text-white mt-2"
            >
              <Plus className="mr-2 size-4" />
              Add First Run
            </Button>
          )}
        </div>
      )}

      {!loading && filtered.length > 0 && (
        <>
          {/* Mobile card list — hidden on md+ */}
          <div className="md:hidden space-y-3">
            {filtered.map((row, i) => (
              <Card key={String(row.id ?? i)} className="border-white/[0.06] bg-brand-surface-light text-white">
                <CardContent className="p-4 space-y-2">
                  {Object.entries(row).filter(([k]) => !["id","created_at","updated_at"].includes(k)).slice(0,5).map(([k, v]) => (
                    <div key={k} className="flex justify-between text-sm">
                      <span className="text-white/50 capitalize">{k.replace(/_/g," ")}</span>
                      <span className="text-white font-medium">{String(v ?? "")}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            ))}
          </div>
          {/* Desktop table — hidden on mobile */}
          <Card className="hidden md:block border-white/[0.06] bg-brand-surface-light text-white">
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-white/[0.06] hover:bg-white/[0.02]">
          <TableHead>Name</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Started At</TableHead>
          <TableHead>Completed At</TableHead>
          <TableHead>Duration</TableHead>
          <TableHead>Success Count</TableHead>
          <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((row, i) => (
                      <TableRow key={String(row.id ?? i)} className="border-white/[0.06] hover:bg-white/[0.02]">
                <TableCell>{String(row.name ?? "")}</TableCell>
                <TableCell>{String(row.status ?? "")}</TableCell>
                <TableCell>{String(row.started_at ?? "")}</TableCell>
                <TableCell>{String(row.completed_at ?? "")}</TableCell>
                <TableCell>{String(row.duration ?? "")}</TableCell>
                <TableCell>{String(row.success_count ?? "")}</TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm" className="text-white/60 hover:text-white hover:bg-white/[0.06]">
                          <MoreHorizontal className="size-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="border-white/[0.06] bg-brand-surface text-white">
                        <DropdownMenuItem onClick={() => openEdit(row)} className="cursor-pointer">
                          <Pencil className="mr-2 size-4" />
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => openDelete(row)} className="cursor-pointer text-red-400 focus:text-red-400">
                          <Trash2 className="mr-2 size-4" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="border-white/[0.06] bg-brand-surface text-white">
          <DialogHeader>
            <DialogTitle>Create Run</DialogTitle>
            <DialogDescription className="text-white/50">
              Add a new run to your runs.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label className="text-white/80">Name</Label>
                <Input
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Name"
                  className="border-white/[0.06] bg-white/[0.03] text-white placeholder:text-white/30"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-white/80">Status</Label>
                <Input
                  value={form.status}
                  onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                  placeholder="Status"
                  className="border-white/[0.06] bg-white/[0.03] text-white placeholder:text-white/30"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-white/80">Started At</Label>
                <Input
                  value={form.started_at}
                  onChange={(e) => setForm((p) => ({ ...p, started_at: e.target.value }))}
                  placeholder="Started At"
                  className="border-white/[0.06] bg-white/[0.03] text-white placeholder:text-white/30"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-white/80">Completed At</Label>
                <Input
                  value={form.completed_at}
                  onChange={(e) => setForm((p) => ({ ...p, completed_at: e.target.value }))}
                  placeholder="Completed At"
                  className="border-white/[0.06] bg-white/[0.03] text-white placeholder:text-white/30"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-white/80">Duration</Label>
                <Input
                  value={form.duration}
                  onChange={(e) => setForm((p) => ({ ...p, duration: e.target.value }))}
                  placeholder="Duration"
                  className="border-white/[0.06] bg-white/[0.03] text-white placeholder:text-white/30"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-white/80">Success Count</Label>
                <Input
                  value={form.success_count}
                  onChange={(e) => setForm((p) => ({ ...p, success_count: e.target.value }))}
                  placeholder="Success Count"
                  className="border-white/[0.06] bg-white/[0.03] text-white placeholder:text-white/30"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-white/80">Error Count</Label>
                <Input
                  value={form.error_count}
                  onChange={(e) => setForm((p) => ({ ...p, error_count: e.target.value }))}
                  placeholder="Error Count"
                  className="border-white/[0.06] bg-white/[0.03] text-white placeholder:text-white/30"
                />
              </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}
              className="border-white/[0.06] text-white hover:bg-white/[0.06]">
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={saving}
              className="bg-brand-primary hover:bg-brand-primary/90 text-white">
              {saving ? <><Loader2 className="mr-2 size-4 animate-spin" />Creating...</> : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="border-white/[0.06] bg-brand-surface text-white">
          <DialogHeader>
            <DialogTitle>Edit Run</DialogTitle>
            <DialogDescription className="text-white/50">
              Update the run details below.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label className="text-white/80">Name</Label>
                <Input
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Name"
                  className="border-white/[0.06] bg-white/[0.03] text-white placeholder:text-white/30"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-white/80">Status</Label>
                <Input
                  value={form.status}
                  onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                  placeholder="Status"
                  className="border-white/[0.06] bg-white/[0.03] text-white placeholder:text-white/30"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-white/80">Started At</Label>
                <Input
                  value={form.started_at}
                  onChange={(e) => setForm((p) => ({ ...p, started_at: e.target.value }))}
                  placeholder="Started At"
                  className="border-white/[0.06] bg-white/[0.03] text-white placeholder:text-white/30"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-white/80">Completed At</Label>
                <Input
                  value={form.completed_at}
                  onChange={(e) => setForm((p) => ({ ...p, completed_at: e.target.value }))}
                  placeholder="Completed At"
                  className="border-white/[0.06] bg-white/[0.03] text-white placeholder:text-white/30"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-white/80">Duration</Label>
                <Input
                  value={form.duration}
                  onChange={(e) => setForm((p) => ({ ...p, duration: e.target.value }))}
                  placeholder="Duration"
                  className="border-white/[0.06] bg-white/[0.03] text-white placeholder:text-white/30"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-white/80">Success Count</Label>
                <Input
                  value={form.success_count}
                  onChange={(e) => setForm((p) => ({ ...p, success_count: e.target.value }))}
                  placeholder="Success Count"
                  className="border-white/[0.06] bg-white/[0.03] text-white placeholder:text-white/30"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-white/80">Error Count</Label>
                <Input
                  value={form.error_count}
                  onChange={(e) => setForm((p) => ({ ...p, error_count: e.target.value }))}
                  placeholder="Error Count"
                  className="border-white/[0.06] bg-white/[0.03] text-white placeholder:text-white/30"
                />
              </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}
              className="border-white/[0.06] text-white hover:bg-white/[0.06]">
              Cancel
            </Button>
            <Button onClick={handleEdit} disabled={saving}
              className="bg-brand-primary hover:bg-brand-primary/90 text-white">
              {saving ? <><Loader2 className="mr-2 size-4 animate-spin" />Saving...</> : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="border-white/[0.06] bg-brand-surface text-white">
          <DialogHeader>
            <DialogTitle>Delete Run</DialogTitle>
            <DialogDescription className="text-white/50">
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <p className="py-4 text-white/80">
            Are you sure you want to delete{" "}
            <span className="font-semibold text-white">
              {selectedRow ? String(selectedRow.name ?? selectedRow.id ?? "") : ""}
            </span>
            ?
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteOpen(false)}
              className="border-white/[0.06] text-white hover:bg-white/[0.06]">
              Cancel
            </Button>
            <Button onClick={handleDelete} disabled={saving}
              className="bg-red-600 hover:bg-red-700 text-white">
              {saving ? <><Loader2 className="mr-2 size-4 animate-spin" />Deleting...</> : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
