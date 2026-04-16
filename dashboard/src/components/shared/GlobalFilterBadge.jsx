import { useFilterStore } from '../../store/filterStore'

function FilterChip({ label, value, tone }) {
  return (
    <span className={`rounded-full border px-3 py-1 text-xs ${tone}`}>
      {label}: <span className="font-mono text-white">{value}</span>
    </span>
  )
}

export default function GlobalFilterBadge() {
  const activeDevice = useFilterStore((state) => state.activeDevice)
  const activeCountry = useFilterStore((state) => state.activeCountry)
  const timeRange = useFilterStore((state) => state.timeRange)
  const clearAll = useFilterStore((state) => state.clearAll)

  const hasFilters = Boolean(activeDevice || activeCountry || timeRange)

  if (!hasFilters) {
    return (
      <div className="flex items-center gap-2 rounded-full border border-line/80 bg-panel/60 px-4 py-2 text-xs text-muted">
        <span className="h-2 w-2 rounded-full bg-mint" />
        Global filters ready
      </div>
    )
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {activeDevice ? (
        <FilterChip
          label="Device"
          value={activeDevice}
          tone="border-cyan/40 bg-cyan/10 text-cyan"
        />
      ) : null}
      {activeCountry ? (
        <FilterChip
          label="Country"
          value={activeCountry}
          tone="border-mint/40 bg-mint/10 text-mint"
        />
      ) : null}
      {timeRange ? (
        <FilterChip
          label="Time"
          value="Active"
          tone="border-amber/40 bg-amber/10 text-amber"
        />
      ) : null}
      <button
        className="rounded-full border border-coral/40 bg-coral/10 px-3 py-1 text-xs text-coral transition hover:bg-coral/15"
        onClick={clearAll}
      >
        Clear all
      </button>
    </div>
  )
}

