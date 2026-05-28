export default function Loading() {
  return (
    <div className="space-y-4">
      <div className="h-10 w-48 animate-pulse rounded-md bg-muted" />
      <div className="grid gap-4">
        <div className="h-28 animate-pulse rounded-xl border bg-muted/50" />
        <div className="h-28 animate-pulse rounded-xl border bg-muted/50" />
        <div className="h-28 animate-pulse rounded-xl border bg-muted/50" />
      </div>
    </div>
  )
}
