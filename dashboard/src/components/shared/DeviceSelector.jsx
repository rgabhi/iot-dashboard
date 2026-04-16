import { useFilterStore } from '../../store/filterStore'

const devices = [
  { label: 'All devices', value: '' },
  { label: 'Smart TV', value: 'smart_tv' },
  { label: 'Thermostat', value: 'thermostat' },
  { label: 'Camera', value: 'camera' }
]

export default function DeviceSelector() {
  const activeDevice = useFilterStore((state) => state.activeDevice)
  const setDevice = useFilterStore((state) => state.setDevice)

  return (
    <label className="flex items-center gap-3 rounded-full border border-line/80 bg-panel/70 px-4 py-2 text-sm text-muted shadow-panel">
      <span className="uppercase tracking-[0.18em] text-[11px] text-muted">Device</span>
      <select
        className="bg-transparent font-mono text-sm text-white outline-none"
        value={activeDevice ?? ''}
        onChange={(event) => setDevice(event.target.value || null)}
      >
        {devices.map((device) => (
          <option key={device.value || 'all'} value={device.value}>
            {device.label}
          </option>
        ))}
      </select>
    </label>
  )
}

