import PanelShell from '../shared/PanelShell'
import PlaceholderPanelBody from '../shared/PlaceholderPanelBody'

export default function AnomalyFeed() {
  return (
    <PanelShell
      eyebrow="Panel 05"
      title="Anomaly Alert Feed"
      subtitle="Human-readable alert stream for spikes, novel destinations, and periodic suspicious behavior."
      accent="coral"
    >
      <PlaceholderPanelBody
        bullets={[
          { label: 'Visual goal', value: 'Severity-coded alert list with drill-down into device and time context.' },
          { label: 'Primary question', value: 'What deserves attention right now and how can we investigate it?' },
          { label: 'Next integration', value: 'Load anomalies.json and trigger store updates on alert click.' }
        ]}
        footer="Day 1 shell complete. Day 12 will connect the feed to real anomaly data."
      />
    </PanelShell>
  )
}

