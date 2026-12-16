export function RouteLoadingFallback() {
  return (
    <div
      className="min-h-[50vh] w-full flex items-center justify-center p-6"
      aria-busy="true"
      aria-label="Loading view"
    >
      <div className="w-full max-w-md space-y-3 animate-pulse">
        <div className="h-5 w-1/3 rounded-md bg-surface-subtle" />
        <div className="h-24 w-full rounded-xl bg-surface-subtle" />
        <div className="h-16 w-full rounded-xl bg-surface-subtle" />
      </div>
    </div>
  );
}
