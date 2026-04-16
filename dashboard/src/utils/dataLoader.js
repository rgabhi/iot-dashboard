async function fetchJson(path) {
  const response = await fetch(path)

  if (!response.ok) {
    throw new Error(`Failed to load ${path}: ${response.status}`)
  }

  return response.json()
}

export function loadPackets() {
  return fetchJson('/data/packets.json')
}

export function loadHeartbeat() {
  return fetchJson('/data/heartbeat.json')
}

export function loadFlows() {
  return fetchJson('/data/flows.json')
}

export function loadTlsFingerprints() {
  return fetchJson('/data/tls_fingerprints.json')
}

export function loadAnomalies() {
  return fetchJson('/data/anomalies.json')
}

