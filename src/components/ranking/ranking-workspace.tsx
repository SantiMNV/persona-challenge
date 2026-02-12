"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Upload, Play, RefreshCcw, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

import { RankingResultsTable } from "@/components/ranking/ranking-results-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type UploadResponse = {
  batchId: string;
  inserted: number;
};

type RankingResponse = {
  batchId: string;
  totalLeads: number;
  rankedLeads: number;
};

async function uploadCsv(file: File, batchId?: string): Promise<UploadResponse> {
  const formData = new FormData();
  formData.append("file", file);

  if (batchId && batchId.trim().length > 0) {
    formData.append("batchId", batchId.trim());
  }

  const response = await fetch("/api/leads/upload", {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const json = await response.json().catch(() => ({}));
    throw new Error(json.message ?? json.error ?? "Failed to upload CSV");
  }

  return response.json();
}

async function runRanking(batchId: string): Promise<RankingResponse> {
  const response = await fetch("/api/ranking", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ batchId }),
  });

  if (!response.ok) {
    const json = await response.json().catch(() => ({}));
    throw new Error(json.message ?? json.error ?? "Failed to run ranking");
  }

  return response.json();
}

export function RankingWorkspace() {
  const [file, setFile] = useState<File | null>(null);
  const [batchId, setBatchId] = useState("initial");
  const [lastRankingResult, setLastRankingResult] = useState<RankingResponse | null>(null);
  const [rankingStartedAt, setRankingStartedAt] = useState<number | null>(null);
  const [rankingElapsedSeconds, setRankingElapsedSeconds] = useState(0);
  const queryClient = useQueryClient();

  const uploadMutation = useMutation({
    mutationFn: ({ file, batchId }: { file: File; batchId: string }) =>
      uploadCsv(file, batchId),
    onSuccess: (result) => {
      setBatchId(result.batchId);
      queryClient.invalidateQueries({ queryKey: ["ranking-results", result.batchId] });
    },
  });

  const rankingMutation = useMutation({
    mutationFn: (batchId: string) => runRanking(batchId),
    onMutate: () => {
      setRankingStartedAt(Date.now());
      setRankingElapsedSeconds(0);
    },
    onSuccess: (result) => {
      setLastRankingResult(result);
      queryClient.invalidateQueries({ queryKey: ["ranking-results", result.batchId] });
    },
    onSettled: () => {
      setRankingStartedAt(null);
      setRankingElapsedSeconds(0);
    },
  });

  const isBusy = uploadMutation.isPending || rankingMutation.isPending;
  const isRanking = rankingMutation.isPending;

  useEffect(() => {
    if (!rankingStartedAt) {
      return;
    }

    const interval = window.setInterval(() => {
      setRankingElapsedSeconds(Math.floor((Date.now() - rankingStartedAt) / 1000));
    }, 1000);

    return () => window.clearInterval(interval);
  }, [rankingStartedAt]);

  return (
    <main className="min-h-screen bg-throxy-light px-4 py-10 md:px-8">
      <section className="mx-auto flex w-full max-w-7xl flex-col gap-6">
        <header className="space-y-3 rounded-2xl border border-throxy-dark/10 bg-white/70 p-6 shadow-sm backdrop-blur">
          <div className="flex items-center justify-between">
            <Badge className="rounded-md bg-throxy-dark px-2.5 py-1 text-[11px] text-white">
              Throxy Ranking Workflow
            </Badge>
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-throxy-dark md:text-4xl">
            Upload leads, run ranking, review results.
          </h1>
          <p className=" text-sm text-throxy-dark/80 md:text-base">
            This page runs your challenge flow end-to-end against the API: CSV ingestion,
            ranking execution, and sortable output by relevance.
          </p>
        </header>

        <Card className="border-throxy-dark/10 bg-white/85 shadow-sm backdrop-blur">
          <CardHeader>
            <CardTitle>Batch Controls</CardTitle>
            <CardDescription>
              Use the same batch id for repeated ranking runs, or upload a fresh CSV with a new one.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-[1fr_220px]">
            <label className="flex flex-col gap-2 text-sm">
              <span className="font-medium">CSV file</span>
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm file:mr-3 file:border-0 file:bg-transparent file:text-sm file:font-medium"
              />
            </label>
            <label className="flex flex-col gap-2 text-sm">
              <span className="font-medium">Batch ID</span>
              <input
                value={batchId}
                onChange={(event) => setBatchId(event.target.value)}
                placeholder="initial"
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              />
            </label>
          </CardContent>
          <CardContent className="flex flex-wrap items-center gap-3">
            <Button
              onClick={() => {
                if (!file) {
                  return;
                }
                uploadMutation.mutate({ file, batchId });
              }}
              disabled={!file || isBusy}
              className="bg-emerald-700 text-white hover:bg-emerald-800"
            >
              <Upload className="size-4" />
              Upload CSV
            </Button>
            <Button
              onClick={() => rankingMutation.mutate(batchId)}
              disabled={!batchId.trim() || isBusy}
              className="bg-throxy-dark text-white hover:bg-throxy-dark/90"
            >
              {isRanking ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
              {isRanking ? "Running Ranking..." : "Run Ranking"}
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                queryClient.invalidateQueries({ queryKey: ["ranking-results", batchId] })
              }
              disabled={!batchId.trim() || isBusy}
            >
              <RefreshCcw className="size-4" />
              Refresh Results
            </Button>
            {uploadMutation.isSuccess ? (
              <Badge variant="outline" className="rounded-md border-emerald-300 bg-emerald-50">
                Uploaded {uploadMutation.data.inserted} leads
              </Badge>
            ) : null}
            {rankingMutation.isSuccess && lastRankingResult ? (
              <Badge variant="outline" className="rounded-md border-zinc-300 bg-zinc-100">
                Ranked {lastRankingResult.rankedLeads}/{lastRankingResult.totalLeads}
              </Badge>
            ) : null}
            {isRanking ? (
              <Badge variant="outline" className="rounded-md border-throxy-dark/20 bg-throxy-light">
                Processing batch <span className="font-mono">{batchId}</span> for {rankingElapsedSeconds}s
              </Badge>
            ) : null}
            {uploadMutation.isError ? (
              <p className="text-sm text-destructive">
                {(uploadMutation.error as Error).message}
              </p>
            ) : null}
            {rankingMutation.isError ? (
              <p className="text-sm text-destructive">
                {(rankingMutation.error as Error).message}
              </p>
            ) : null}
          </CardContent>
        </Card>

        <RankingResultsTable batchId={batchId} />
      </section>
    </main>
  );
}
