import PanelShell from '../shared/PanelShell'
import PlaceholderPanelBody from '../shared/PlaceholderPanelBody'

export default function HeartbeatChart() {
  return (
    <PanelShell
      eyebrow="Panel 02"
      title="Heartbeat Time Series"
      subtitle="Packet activity over time, designed to highlight regular pings, spikes, and selected windows."
      accent="amber"
    >
      <PlaceholderPanelBody
        bullets={[
          { label: 'Visual goal', value: 'Monitoring-trace style area chart with brushable time range.' },
          { label: 'Primary question', value: 'How often and when does each device communicate?' },
          { label: 'Next integration', value: 'Load heartbeat.json and write selected time ranges into the global store.' }
        ]}
        footer="Day 1 shell complete. Day 6 will add real chart rendering and brushing."
      />
    </PanelShell>
  )
}

