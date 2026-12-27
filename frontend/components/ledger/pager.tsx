export function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
  if (pages <= 1) return null;
  const b = "rounded-md border border-space-600 px-3 py-2 text-sm text-slate-200 enabled:hover:border-cyan-400 disabled:opacity-40";
  return (
    <div className="mt-4 flex items-center gap-3 text-sm text-slate-400">
      <button type="button" className={b} disabled={page === 0} onClick={() => onPage(page - 1)}>Previous</button>
      <span className="tabular-nums">Page {page + 1} of {pages}</span>
      <button type="button" className={b} disabled={page >= pages - 1} onClick={() => onPage(page + 1)}>Next</button>
    </div>
  );
}
