export default function PlaceholderPanelBody({ bullets, footer }) {
  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-line/70 bg-ink/45 p-4">
      <div className="space-y-3">
        {bullets.map((bullet) => (
          <div key={bullet.label} className="rounded-xl border border-line/60 bg-white/[0.02] p-3">
            <p className="text-[11px] uppercase tracking-[0.22em] text-muted">{bullet.label}</p>
            <p className="mt-1 text-sm leading-6 text-text">{bullet.value}</p>
          </div>
        ))}
      </div>
      <p className="mt-4 border-t border-line/70 pt-4 font-mono text-xs text-muted">{footer}</p>
    </div>
  )
}

