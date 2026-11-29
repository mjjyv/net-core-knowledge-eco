export function AppFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-3 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:px-6 lg:px-8">
        <p>
          <span className="font-semibold text-slate-700">The Ecosystem — Open Knowledge Web Portal</span>{" "}
          (Next.js 15 App Router · React 19 · @ecosystem/contracts · ASP.NET Core 8 WebAPI)
        </p>
        <p className="font-mono text-[11px] text-slate-400">Phase 18 · Web-Only MVP Core</p>
      </div>
    </footer>
  );
}
