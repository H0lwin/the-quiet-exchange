import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Panel } from "@/components/market/bits";

export function ContentPage({ slug }: { slug: string }) {
  const [page, setPage] = useState<{ title: string; content: string } | null>(null); const [error, setError] = useState("");
  useEffect(() => { api<{ title: string; content: string }>(`/content/${slug}`).then(setPage).catch((e: unknown) => setError(e instanceof Error ? e.message : "Could not load content")); }, [slug]);
  return <Panel title={page?.title ?? slug}>{error ? <p className="text-destructive">{error}</p> : page ? <div className="whitespace-pre-wrap">{page.content}</div> : "Loading…"}</Panel>;
}
