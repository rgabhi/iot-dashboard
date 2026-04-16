import { create } from 'zustand'

const defaultState = {
  activeDevice: null,
  activeCountry: null,
  timeRange: null,
  activeAnomaly: null
}

export const useFilterStore = create((set) => ({
  ...defaultState,
  setDevice: (device) => set({ activeDevice: device }),
  setCountry: (country) => set({ activeCountry: country }),
  setTimeRange: (timeRange) => set({ timeRange }),
  setAnomaly: (anomaly) =>
    set({
      activeAnomaly: anomaly,
      activeDevice: anomaly?.device ?? null,
      timeRange: anomaly?.timeRange ?? null
    }),
  clearAll: () => set(defaultState)
}))

