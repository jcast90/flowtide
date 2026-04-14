"use client";

import { useEffect, useState, useMemo } from "react";
import { getRows } from "@/lib/supabase/db";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Search, Loader2, AlertCircle } from "lucide-react";

const TABLE_PREFIX = process.env.NEXT_PUBLIC_TABLE_PREFIX || "flowtide_";
const TABLE_NAME = `${TABLE_PREFIX}flows`;

type Row = Record<string, unknown>;

export default function FlowsPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    getRows<Row>(TABLE_NAME, { orderBy: "created_at", ascending: false, limit: 50 })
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

  const recent = filtered.slice(0, 10);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-white">Flows</h1>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-white/[0.06] bg-brand-surface-light text-white">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-white/50 uppercase tracking-wider">Total Records</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{loading ? "—" : rows.length}</p>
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
            <CardTitle className="text-xs font-medium text-white/50 uppercase tracking-wider">Last 7 Days</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{loading ? "—" : rows.filter(r => {
              const d = new Date(String(r.created_at ?? ""));
              return !isNaN(d.getTime()) && Date.now() - d.getTime() < 604800000;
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

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-white/40" />
        <Input
          placeholder="Search..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10 border-white/[0.06] bg-white/[0.03] text-white placeholder:text-white/30"
        />
      </div>

      {loading && (
        <div className="flex items-center justify-center py-24">
          <Loader2 className="size-6 animate-spin text-white/40" />
        </div>
      )}

      {!loading && recent.length === 0 && (
        <div className="flex flex-col items-center justify-center py-24 space-y-4">
          <AlertCircle className="size-12 text-white/20" />
          <p className="text-lg font-medium text-white/60">No data yet</p>
          <p className="text-sm text-white/40">
            {search ? "No results match your search." : "Data will appear here once records are created."}
          </p>
        </div>
      )}

      {!loading && recent.length > 0 && (
        <Card className="border-white/[0.06] bg-brand-surface-light text-white">
          <CardHeader>
            <CardTitle className="text-sm font-medium text-white/60">Recent Activity</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="border-white/[0.06]">
          <TableHead>Name</TableHead>
          <TableHead>Description</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Trigger Type</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recent.map((row, i) => (
                  <TableRow key={String(row.id ?? i)} className="border-white/[0.06] hover:bg-white/[0.02]">
                <TableCell>{String(row.name ?? "")}</TableCell>
                <TableCell>{String(row.description ?? "")}</TableCell>
                <TableCell>{String(row.status ?? "")}</TableCell>
                <TableCell>{String(row.trigger_type ?? "")}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
