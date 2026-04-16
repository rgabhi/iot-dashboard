import AnomalyFeed from './components/AnomalyFeed/AnomalyFeed'
import GeoMap from './components/GeoMap/GeoMap'
import HeartbeatChart from './components/Heartbeat/HeartbeatChart'
import RiversViz from './components/Rivers/RiversViz'
import TLSPanel from './components/TLSPanel/TLSPanel'
import DeviceSelector from './components/shared/DeviceSelector'
import GlobalFilterBadge from './components/shared/GlobalFilterBadge'

const stats = [
  { label: 'Data Mode', value: 'Scaffolded' },
  { label: 'Views Planned', value: '5 Panels' },
  { label: 'State Model', value: 'Zustand' },
  { label: 'Delivery Target', value: 'May 1' }
]

export default function App() {
  return (
    <div className="min-h-screen bg-grid bg-grid bg-[position:top_center] px-5 py-6 text-text">
      <div className="mx-auto flex max-w-7xl flex-col gap-5">
        <header className="panel-shell">
          <div className="panel-content gap-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-3xl space-y-3">
                <div className="inline-flex items-center gap-2 rounded-full border border-cyan/30 bg-cyan/10 px-3 py-1 text-xs uppercase tracking-[0.24em] text-cyan">
                  <span className="h-2 w-2 rounded-full bg-cyan shadow-glow" />
                  ELL8224 Visual Analytics System
                </div>
                <div>
                  <h1 className="text-3xl font-semibold tracking-tight text-white md:text-4xl">
                    IoT Network Analytics Dashboard
                  </h1>
                  <p className="mt-2 max-w-2xl text-sm leading-6 text-muted md:text-base">
                    A linked observatory for exploring where idle devices communicate, how often
                    they pulse, what traffic signatures they emit, and when their behavior becomes
                    unusual.
                  </p>
                </div>
              </div>
              <div className="flex flex-col gap-3 lg:items-end">
                <DeviceSelector />
                <GlobalFilterBadge />
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              {stats.map((item) => (
                <div
                  key={item.label}
                  className="rounded-2xl border border-line/80 bg-ink/55 px-4 py-3 backdrop-blur-sm"
                >
                  <p className="text-[11px] uppercase tracking-[0.22em] text-muted">{item.label}</p>
                  <p className="mt-2 font-mono text-lg font-medium text-white">{item.value}</p>
                </div>
              ))}
            </div>
          </div>
        </header>

        <main className="grid gap-5 xl:grid-cols-[1.35fr_1fr]">
          <GeoMap />
          <HeartbeatChart />
        </main>

        <section className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
          <RiversViz />
          <TLSPanel />
          <AnomalyFeed />
        </section>
      </div>
    </div>
  )
}

