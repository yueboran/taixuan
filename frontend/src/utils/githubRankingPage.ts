// Rebuild visible pages from the source batches so refilling page one does not
// duplicate its replacement repositories on page two.
export async function collectGithubRankingPage<T extends {name: string}>(
  fetchBatch: (page: number) => Promise<{items: T[]; has_next?: boolean; total_pages?: number; [key: string]: unknown}>,
  accepts: (item: T) => boolean,
  page: number,
  pageSize: number,
) {
  const items: T[] = [];
  const seen = new Set<string>();
  let batch;
  let hasNext = true;
  for (let sourcePage = 1; hasNext; sourcePage++) {
    batch = await fetchBatch(sourcePage);
    for (const item of batch.items) {
      const key = item.name.toLowerCase();
      if (!seen.has(key) && accepts(item)) {seen.add(key); items.push(item);}
    }
    hasNext = batch.has_next ?? sourcePage < (batch.total_pages || 1);
    if (!batch.items.length || (batch.total_pages && sourcePage >= batch.total_pages)) hasNext = false;
    // One extra item establishes whether another visible page exists.
    if (items.length > page * pageSize) break;
  }
  const visible = items.slice((page - 1) * pageSize, page * pageSize);
  const next = items.length > page * pageSize || hasNext;
  return {...batch, items: visible, total: visible.length, page, per_page: pageSize,
    total_pages: page + (next ? 1 : 0), has_next: next, has_prev: page > 1};
}
