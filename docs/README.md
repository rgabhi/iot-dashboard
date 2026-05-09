# IoT Network Analytics — Privacy & Telemetry Dashboard

A browser-based network traffic visualisation dashboard for IoT PCAP analysis.

---

## Quick Start (No Server Needed)

> **Works without Python.** Just open `index.html` directly in a browser.
> A built-in sample dataset loads automatically on page open.

```
1. Double-click  index.html
2. The dashboard loads with sample IoT traffic data.
3. Drag any .pcap file onto the sidebar to analyse real captures.
```

---

## Sample PCAP Files

All files are in the `data/samples/` folder. Upload them via the sidebar **Data Source** panel.

| File | Scenario | What to look for |
|------|----------|-----------------|
| `01_normal_iot_traffic.pcap` | Healthy home IoT network | Topology, Geo Map arcs, Heartbeat rhythm |
| `02_port_scan_attack.pcap` | Active port scan (40 ports) | **Anomalies tab** → High-severity Port Scan alert |
| `03_data_exfiltration.pcap` | Sustained data upload to China | Geo Map arc to `110.242.68.3`, large byte counts |
| `04_iot_heartbeat_3am.pcap` | IoT device active at 3 AM | Heartbeat tab → spike pattern during idle hours |

---

## Running with Python Backend (Optional)

The Python server adds real GeoLite2 IP geolocation and live PCAP upload support.

### Requirements

```
pip install flask flask-cors
```

Optional (for GeoLite2 geo tagging):
```
pip install maxminddb
```
Place `GeoLite2-City.mmdb` and `GeoLite2-ASN.mmdb` in the `backend/` directory or `backend/geoip/`.

### Start Server

```bash
cd backend
python server.py
```

Then open: **http://localhost:5000**

---

## Dashboard Tabs

| Tab | Description |
|-----|-------------|
| **3D Topology** | Force-directed 3D node graph — hosts as glowing spheres, packets as animated beads |
| **Geo Map** | Dark CARTO map with great-circle arcs showing external connections |
| **Heartbeat** | EKG-style time-series packet rate chart per IP with zoom slider |
| **TCP Fingerprints** | SYN packet metadata fingerprints with interactive radar chart comparison |
| **Anomalies** | Automated triage feed detecting port scans and suspicious port activity |

---

## Project Files

```
iot_dashboard/
├── backend/
│   ├── geoip/
│   ├── server.py           # Optional Flask backend for GeoLite2 tagging
│   └── requirements.txt
├── frontend/
│   ├── css/
│   │   └── style.css       # Dark enterprise theme
│   ├── js/
│   │   ├── main.js         # All visualisation logic (Three.js, Leaflet, ECharts)
│   │   ├── network_data.js # Built-in sample dataset (loads when no file uploaded)
│   │   └── pcap_parser.js  # Client-side binary PCAP parser
│   └── index.html          # Main application (open this in browser)
├── data/
│   └── samples/
│       ├── 01_normal_iot_traffic.pcap
│       ├── 02_port_scan_attack.pcap
│       ├── 03_data_exfiltration.pcap
│       └── 04_iot_heartbeat_3am.pcap
└── docs/
    └── README.md
```

---

## Technology Stack

- **Three.js** — 3D topology visualisation
- **Leaflet + CARTO Dark Matter** — Dark-themed geo map
- **Apache ECharts** — Heartbeat time-series + TCP fingerprint radar charts
- **Flask + Flask-CORS** — Optional Python backend
- **Pure stdlib struct** — Binary PCAP generation (no Scapy needed)
