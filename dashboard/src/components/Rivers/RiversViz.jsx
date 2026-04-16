import PanelShell from '../shared/PanelShell'
import PlaceholderPanelBody from '../shared/PlaceholderPanelBody'

export default function RiversViz() {
  return (
    <PanelShell
      eyebrow="Panel 03"
      title="Volume-Speed Rivers"
      subtitle="Bandwidth-oriented flow view from device to destination region and organization."
      accent="mint"
    >
      <PlaceholderPanelBody
        bullets={[
          { label: 'Visual goal', value: 'Sankey or river-inspired flow structure that emphasizes dominant bandwidth paths.' },
          { label: 'Primary question', value: 'Which devices and destinations dominate traffic volume?' },
          { label: 'Next integration', value: 'Load flows.json and map click interactions back into global filters.' }
        ]}
        footer="Day 1 shell complete. Day 8 will implement the first real bandwidth flow view."
      />
    </PanelShell>
  )
}

