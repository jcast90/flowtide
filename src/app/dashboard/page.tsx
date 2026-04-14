'use client';

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getRows } from "@/lib/supabase/db";

interface Flow {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
}

interface Run {
  id: string;
  flow_id: string;
  status: string;
  started_at: string | null;
  finished_at: string | null;
}

interface Trigger {
  id: string;
  type: string;
  flow_id: string;
  created_at: string;
}

export default function DashboardPage() {
  const [flows, setFlows] = useState<Flow[]>([]);
  const [runs, setRuns] = useState<Run[]>([]);
  const [triggers, setTriggers] = useState<Trigger[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      try {
        const flowsData = await getRows<Flow>("flows", {
          select: "id, name, description, created_at",
          order: { column: "created_at", ascending: false },
        });
        const runsData = await getRows<Run>("runs", {
          select: "id, flow_id, status, started_at, finished_at",
          order: { column: "started_at", ascending: false },
        });
        const triggersData = await getRows<Trigger>("triggers", {
          select: "id, type, flow_id, created_at",
          order: { column: "created_at", ascending: false },
        });

        setFlows(flowsData ?? []);
        setRuns(runsData ?? []);
        setTriggers(triggersData ?? []);
      } catch (error) {
        console.error("Error fetching dashboard data:", error);
        setFlows([]);
        setRuns([]);
        setTriggers([]);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  return (
    <div className="space-y-6 p-6">
      <Card className="border-white/[0.06] bg-brand-surface-light text-white">
        <CardHeader>
          <CardTitle>Flows</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p>Loading flows...</p>
          ) : flows.length === 0 ? (
            <p>No flows found.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Created At</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {flows.map((flow) => (
                  <TableRow key={flow.id}>
                    <TableCell>{flow.name}</TableCell>
                    <TableCell>{flow.description ?? "-"}</TableCell>
                    <TableCell>{new Date(flow.created_at).toLocaleString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card className="border-white/[0.06] bg-brand-surface-light text-white">
        <CardHeader>
          <CardTitle>Runs</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p>Loading runs...</p>
          ) : runs.length === 0 ? (
            <p>No runs found.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Flow ID</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Started At</TableHead>
                  <TableHead>Finished At</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {runs.map((run) => (
                  <TableRow key={run.id}>
                    <TableCell>{run.flow_id}</TableCell>
                    <TableCell>{run.status}</TableCell>
                    <TableCell>{run.started_at ? new Date(run.started_at).toLocaleString() : "-"}</TableCell>
                    <TableCell>{run.finished_at ? new Date(run.finished_at).toLocaleString() : "-"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card className="border-white/[0.06] bg-brand-surface-light text-white">
        <CardHeader>
          <CardTitle>Triggers</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p>Loading triggers...</p>
          ) : triggers.length === 0 ? (
            <p>No triggers found.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Type</TableHead>
                  <TableHead>Flow ID</TableHead>
                  <TableHead>Created At</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {triggers.map((trigger) => (
                  <TableRow key={trigger.id}>
                    <TableCell>{trigger.type}</TableCell>
                    <TableCell>{trigger.flow_id}</TableCell>
                    <TableCell>{new Date(trigger.created_at).toLocaleString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}