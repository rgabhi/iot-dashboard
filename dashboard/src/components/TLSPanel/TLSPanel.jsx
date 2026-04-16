import PanelShell from '../shared/PanelShell'
import PlaceholderPanelBody from '../shared/PlaceholderPanelBody'

export default function TLSPanel() {
  return (
    <PanelShell
      eyebrow="Panel 04"
      title="TLS Fingerprint Panel"
      subtitle="Traffic-type summary using JA3 or lighter TLS metadata to suggest behavioral signatures."
      accent="coral"
    >
      <PlaceholderPanelBody
        bullets={[
          { label: 'Visual goal', value: 'Compact analytical view for top known signatures and unknown buckets.' },
          { label: 'Primary question', value: 'What encrypted traffic patterns appear without decrypting content?' },
          { label: 'Next integration', value: 'Load tls_fingerprints.json and connect device/time filtering.' }
        ]}
        footer="Day 1 shell complete. Day 10 will add real TLS group rendering."
      />
    </PanelShell>
  )
}

