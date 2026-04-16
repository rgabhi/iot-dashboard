const accentClasses = {
  cyan: 'text-cyan',
  amber: 'text-amber',
  coral: 'text-coral',
  mint: 'text-mint'
}

export default function PanelShell({ eyebrow, title, subtitle, children, accent = 'cyan' }) {
  const eyebrowClass = accentClasses[accent] ?? accentClasses.cyan

  return (
    <section className="panel-shell min-h-[19rem]">
      <div className="panel-content">
        <div className="space-y-2">
          <p className={`text-[11px] uppercase tracking-[0.24em] ${eyebrowClass}`}>{eyebrow}</p>
          <div>
            <h2 className="text-xl font-semibold text-white">{title}</h2>
            <p className="mt-1 text-sm leading-6 text-muted">{subtitle}</p>
          </div>
        </div>
        <div className="flex-1">{children}</div>
      </div>
    </section>
  )
}
