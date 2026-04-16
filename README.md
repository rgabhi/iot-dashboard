# IoT Network Analytics Dashboard

ELL8224 final project implementing a visual analytics system for IoT traffic. The project transforms PCAP-based device communication into linked geographic, temporal, volumetric, TLS, and anomaly views so that hidden network behavior becomes interpretable through interaction rather than raw logs alone.

## Day 1 status

The repository now contains the initial working scaffold described in the implementation guide:

- `dashboard/` for the React + Vite frontend
- `pipeline/` for Python preprocessing scripts
- `data/` for raw, processed, and GeoIP assets
- `report/` for slides and presentation assets

## Planned dashboard views

1. Geospatial packet map
2. Heartbeat time series
3. Volume-speed rivers
4. TLS fingerprint panel
5. Anomaly alert feed

## Next steps

- Download a small subset of the GHOST dataset into `data/raw/`
- Add the MaxMind GeoLite2 City database into `data/geoip/`
- Create the first processed outputs: `packets.json` and `heartbeat.json`

