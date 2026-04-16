import PanelShell from '../shared/PanelShell'
import PlaceholderPanelBody from '../shared/PlaceholderPanelBody'

export default function GeoMap() {
  return (
    <PanelShell
      eyebrow="Panel 01"
      title="Geospatial Packet Map"
      subtitle="Destination geography, protocol color, and future click-to-filter country exploration."
      accent="cyan"
    >
      <PlaceholderPanelBody
        bullets={[
          { label: 'Visual goal', value: 'Dark basemap with destination clusters and later animated traffic arcs.' },
          { label: 'Primary question', value: 'Where are background device communications going?' },
          { label: 'Next integration', value: 'Load packets.json and map device, time, and country filters.' }
        ]}
        footer="Day 1 shell complete. Day 5 will connect live map rendering."
      />
    </PanelShell>
  )
}

