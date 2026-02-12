"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

export type RankingResultRow = {
  id: string;
  account_name: string;
  lead_first_name: string;
  lead_last_name: string;
  lead_job_title: string;
  account_domain: string | null;
  account_employee_range: string;
  account_industry: string | null;
  score: number | null;
  ranked_at: string | null;
  ranking_model: string | null;
};

type BusinessGroup = {
  business: {
    account_name: string;
    account_domain: string | null;
    account_employee_range: string;
    account_industry: string | null;
  };
  leadCount: number;
  leads: RankingResultRow[];
};

type RankingResultsResponse = {
  batchId: string;
  count: number;
  businessCount: number;
  results: BusinessGroup[];
};

type RankingResultsTableProps = {
  batchId: string;
};

async function fetchRankingResults(
  batchId: string,
  onlyScored: boolean,
  topN: number | null,
): Promise<RankingResultsResponse> {
  const params = new URLSearchParams({ batchId, onlyScored: String(onlyScored) });
  if (topN !== null) {
    params.set("topN", String(topN));
  } else {
    params.set("limit", "1000");
  }

  const response = await fetch(`/api/ranking/results?${params.toString()}`);
  if (!response.ok) {
    const json = await response.json().catch(() => ({}));
    throw new Error(json.message ?? json.error ?? "Failed to fetch ranking results");
  }

  return response.json();
}

async function deleteLeads(batchId: string, leadIds: string[]) {
  const response = await fetch("/api/ranking/results/delete", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ batchId, leadIds }),
  });

  if (!response.ok) {
    const json = await response.json().catch(() => ({}));
    throw new Error(json.message ?? json.error ?? "Failed to delete leads");
  }

  return response.json() as Promise<{ deleted: number }>;
}

export function RankingResultsTable({
  batchId,
}: RankingResultsTableProps) {
  const queryClient = useQueryClient();
  const [onlyScored, setOnlyScored] = useState(false);
  const [topNFilter, setTopNFilter] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const selectAllRef = useRef<HTMLInputElement>(null);
  const topN = topNFilter.trim() ? Number(topNFilter) : null;
  const normalizedTopN =
    topN !== null && Number.isFinite(topN) && topN > 0 ? Math.floor(topN) : null;

  const resultsQuery = useQuery({
    queryKey: ["ranking-results", batchId, onlyScored, normalizedTopN],
    queryFn: () => fetchRankingResults(batchId, onlyScored, normalizedTopN),
    enabled: batchId.trim().length > 0,
  });

  const deleteMutation = useMutation({
    mutationFn: (leadIds: string[]) => deleteLeads(batchId, leadIds),
    onSuccess: () => {
      setSelectedIds([]);
      setIsDeleteModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ["ranking-results", batchId] });
    },
  });

  const filteredGroups = useMemo(
    () => resultsQuery.data?.results ?? [],
    [resultsQuery.data?.results],
  );

  const visibleLeadIds = useMemo(
    () => filteredGroups.flatMap((group) => group.leads.map((lead) => lead.id)),
    [filteredGroups],
  );

  const visibleLeadIdsSet = useMemo(() => new Set(visibleLeadIds), [visibleLeadIds]);

  const selectedVisibleIds = useMemo(
    () => selectedIds.filter((id) => visibleLeadIdsSet.has(id)),
    [selectedIds, visibleLeadIdsSet],
  );
  const selectedVisibleCount = selectedVisibleIds.length;
  const allVisibleSelected =
    visibleLeadIds.length > 0 && selectedVisibleCount === visibleLeadIds.length;
  const someVisibleSelected =
    selectedVisibleCount > 0 && selectedVisibleCount < visibleLeadIds.length;

  useEffect(() => {
    if (!selectAllRef.current) {
      return;
    }
    selectAllRef.current.indeterminate = someVisibleSelected;
  }, [someVisibleSelected]);

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleLeadIdsSet.has(id)));
      return;
    }

    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const id of visibleLeadIds) {
        next.add(id);
      }
      return Array.from(next);
    });
  };

  const toggleRowSelection = (leadId: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(leadId)) {
        return prev.filter((id) => id !== leadId);
      }
      return [...prev, leadId];
    });
  };

  if (!batchId.trim()) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-card/50 p-6 text-sm text-muted-foreground">
        Set a batch id to load ranking results.
      </div>
    );
  }

  if (resultsQuery.isLoading) {
    return (
      <div className="rounded-xl border border-border bg-card/80 p-6 text-sm text-muted-foreground">
        Loading results for <span className="font-mono">{batchId}</span>...
      </div>
    );
  }

  if (resultsQuery.isError) {
    return (
      <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-sm text-destructive">
        {(resultsQuery.error as Error).message}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="text-sm text-muted-foreground">
          Showing <span className="font-semibold text-foreground">{visibleLeadIds.length}</span> leads across{" "}
          <span className="font-semibold text-foreground">{filteredGroups.length}</span> businesses for batch{" "}
          <span className="font-mono text-foreground">{batchId}</span>.
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 rounded-md border border-input bg-background px-3 py-2 text-sm">
            <input
              type="checkbox"
              checked={onlyScored}
              onChange={(event) => setOnlyScored(event.target.checked)}
              className="size-4 rounded border-input accent-emerald-700"
            />
            Only scored leads
          </label>
          <label className="text-xs font-medium text-muted-foreground">Top N</label>
          <input
            type="number"
            min={1}
            value={topNFilter}
            onChange={(event) => setTopNFilter(event.target.value)}
            placeholder="e.g. 3"
            className="h-9 w-28 rounded-md border border-input bg-background px-3 text-sm"
          />
          <Button
            size="sm"
            variant="outline"
            onClick={() => setTopNFilter("")}
            disabled={!topNFilter}
          >
            Clear
          </Button>
          <AlertDialog open={isDeleteModalOpen} onOpenChange={setIsDeleteModalOpen}>
            <AlertDialogTrigger asChild>
              <Button
                size="sm"
                variant="destructive"
                disabled={selectedVisibleCount === 0 || deleteMutation.isPending}
              >
                <Trash2 className="size-4" />
                Delete selected ({selectedVisibleCount})
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete selected leads?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will permanently remove {selectedVisibleCount} selected leads from batch{" "}
                  <span className="font-mono">{batchId}</span>. This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={deleteMutation.isPending}>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  disabled={deleteMutation.isPending}
                  onClick={(event) => {
                    event.preventDefault();
                    deleteMutation.mutate(selectedVisibleIds);
                  }}
                >
                  {deleteMutation.isPending ? "Deleting..." : "Delete leads"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      {deleteMutation.isError ? (
        <div className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          {(deleteMutation.error as Error).message}
        </div>
      ) : null}

      <div className="rounded-xl border border-border bg-card/80">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[40px]">
                <input
                  ref={selectAllRef}
                  type="checkbox"
                  checked={allVisibleSelected}
                  onChange={toggleSelectAll}
                  aria-label="Select all visible leads"
                  className="size-4 rounded border-input accent-emerald-700"
                />
              </TableHead>
              <TableHead>Score</TableHead>
              <TableHead>Lead</TableHead>
              <TableHead>Title</TableHead>
              <TableHead>Employees</TableHead>
              <TableHead>Industry</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredGroups.length > 0 ? (
              filteredGroups.map((group) => (
                <Fragment key={`group-${group.business.account_name}-${group.business.account_domain}`}>
                  <TableRow>
                    <TableCell colSpan={6} className="bg-muted/40 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{group.business.account_name}</span>
                        <span className="text-xs text-muted-foreground">{group.business.account_domain ?? "No domain"}</span>
                        <Badge variant="outline" className="rounded-md">
                          {group.leadCount} leads
                        </Badge>
                      </div>
                    </TableCell>
                  </TableRow>
                  {group.leads.map((lead) => (
                    <TableRow
                      key={lead.id}
                      className={cn(lead.score !== null ? "bg-emerald-50/30" : undefined)}
                    >
                      <TableCell>
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(lead.id)}
                          onChange={() => toggleRowSelection(lead.id)}
                          aria-label={`Select lead ${lead.lead_first_name} ${lead.lead_last_name}`}
                          className="size-4 rounded border-input accent-emerald-700"
                        />
                      </TableCell>
                      <TableCell>
                        {lead.score !== null ? (
                          <Badge className="rounded-md bg-emerald-700 px-2 py-1 text-[11px] text-white">
                            {lead.score.toFixed(2)}
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="rounded-md px-2 py-1 text-[11px]">
                            Not scored
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="font-medium">
                        {lead.lead_first_name} {lead.lead_last_name}
                      </TableCell>
                      <TableCell>
                        <div className="max-w-[320px] truncate text-sm text-muted-foreground">
                          {lead.lead_job_title}
                        </div>
                      </TableCell>
                      <TableCell>{lead.account_employee_range}</TableCell>
                      <TableCell>{lead.account_industry ?? "Unknown"}</TableCell>
                    </TableRow>
                  ))}
                </Fragment>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={6} className="h-16 text-center text-muted-foreground">
                  No leads found for this batch/filter.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
