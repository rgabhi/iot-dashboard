# IoT Network Analytics Dashboard - Expanded Implementation Guide
## ELL8224 Information Visualization Final Project
## Team: Shreshth Verma and Abhinav Gupta
## Guide window: April 16, 2026 to May 1, 2026

---

## 1. What This Guide Is For

This document turns the original project idea into a practical build handbook for the final stretch before submission.

It is based on:

- `Project.txt`: the official ELL8224 project brief
- `IoT_Network_Analytics_Plan.txt`: the proposed project concept
- the earlier version of `IMPLEMENTATION_GUIDE.md`

The project fits **Option 3** from the course brief:

> Implement a Visual Analytics system and showcase its usefulness with a dataset.

That is exactly what this system is:

- a data processing pipeline for IoT traffic
- a multi-panel visual analytics dashboard
- linked interactions across panels
- concrete findings from real network data

This revised guide is intentionally more execution-oriented. It does not just say what to build. It tells you:

- what matters most for grading
- what the minimum viable system is
- what to finish each day from **Thursday, April 16, 2026** through **Friday, May 1, 2026**
- what prompts you can use while implementing
- how to polish aesthetics without drifting into unnecessary complexity
- what to cut first if time starts slipping

---

## 2. Project Success Criteria

By the deadline, the project should convincingly answer these questions:

1. Where is an IoT device communicating?
2. How often and how heavily is it communicating?
3. What kind of traffic is it generating?
4. When does that behavior look unusual?
5. Can the user explore those behaviors interactively rather than passively reading charts?

If the final demo clearly answers those five questions with linked interaction, your project will feel like a real visual analytics system rather than a collection of charts.

---

## 3. What The Evaluators Are Likely To Reward

From `Project.txt`, the grading categories are:

- Problem significance
- Effort
- Results
- Aesthetics
- Presentation
- Demo

Translate that into project priorities like this:

### Problem significance

You should frame the project as:

- privacy visibility for black-box IoT devices
- understanding "background behavior" rather than only active use
- turning invisible traffic into interpretable evidence

### Effort

You should visibly demonstrate:

- real dataset processing
- multiple coordinated views
- some custom visualization work
- some analytical reasoning, not just plotting raw CSV columns

### Results

You need real findings such as:

- a device that contacts multiple countries
- periodic overnight "heartbeat" communication
- unusual traffic spikes
- TLS/device behavior that is interesting even without decryption

### Aesthetics

Aesthetics should feel intentional, not ornamental. The dashboard should look like a serious network observatory:

- dark atmospheric background
- clear color semantics
- consistent panel structure
- smooth but restrained motion

### Presentation and demo

The strongest demo is not "here are all five panels."

The strongest demo is:

1. start with one surprising finding
2. click into it
3. show how all panels help explain it
4. conclude that linked visual analytics made the finding understandable

---

## 4. Recommended Scope Strategy

The biggest risk now is not lack of ideas. It is overbuilding.

You should lock scope into three layers:

### Layer A: Must Have

These are mandatory by the final demo:

- GHOST or other real IoT traffic data processed into clean JSON/CSV
- dashboard shell with multiple panels
- geospatial map
- heartbeat time series
- flow/bandwidth view
- anomaly feed
- linked filtering between at least three major panels
- at least 3 strong findings from the data

### Layer B: Strongly Recommended

These strengthen the grade significantly:

- TLS fingerprint panel
- polished filtering model using a global store
- animated transitions that support understanding
- a clean slide deck with screenshots from your own system

### Layer C: Stretch Only

Only do these if Layers A and B are already stable:

- live capture during demo
- true real-time playback
- advanced FFT-based periodicity detection
- full JA3 fingerprint database integration
- complex streaming backend

If time gets tight, cut Layer C first.

---

## 5. Final Deliverables By May 1, 2026

By the end, you should have:

- a working dashboard build
- processed dataset files used by the dashboard
- reproducible pipeline scripts
- a concise README or run guide
- a final slide deck
- a short demo sequence you can execute reliably

Recommended final submission structure:

```text
iot-dashboard/
  data/
    raw/              # ignored or excluded if too large
    processed/
  pipeline/
  dashboard/
  report/
  README.md
```

---

## 6. System Definition

### Core narrative

The dashboard should communicate this idea:

> "Even when IoT devices appear idle, they continue generating patterns of communication that can be geographically, temporally, and behaviorally analyzed."

### Core panels

Build these five panels:

1. **Geospatial Packet Map**
   Shows where traffic goes.

2. **Heartbeat Time Series**
   Shows when the device is active and how regularly it pings.

3. **Volume-Speed Rivers**
   Shows how bandwidth is distributed across destinations or organizations.

4. **TLS Fingerprint Panel**
   Shows what kind of encrypted traffic signatures appear.

5. **Anomaly Feed**
   Shows unusual or suspicious events and acts as an exploration entry point.

### Cross-panel interactions

At minimum, the following interactions should work:

- click a device -> all panels filter
- click a country -> heartbeat, rivers, TLS, and alerts narrow
- brush a time range -> map and anomaly feed update
- click an anomaly -> device and time context are activated everywhere

That coordination is the real "system" part of the project.

---

## 7. Recommended Technical Architecture

Keep the architecture simple and demo-safe.

### Data flow

```text
PCAP files
  -> Python parsing
  -> enrichment and aggregation
  -> static JSON outputs
  -> React frontend
  -> coordinated interactive dashboard
```

### Recommended tools

| Layer | Recommended choice | Why |
|---|---|---|
| Raw data | GHOST IoT dataset | Real, reproducible, presentation-friendly |
| Parsing | PyShark first, Scapy fallback | Faster development of fields |
| Analytics | Pandas + NumPy | Simple, sufficient, reliable |
| GeoIP | MaxMind GeoLite2 | Easy enrichment for map panel |
| Frontend | React + Vite | Fast setup and build |
| Global state | Zustand | Clean cross-panel filter control |
| Map | Leaflet or D3 geo | Easy interaction and visual impact |
| Time series | Recharts or D3 | Fast iteration |
| Flow view | D3 Sankey/custom flow layout | Strong effort signal |
| Styling | Tailwind CSS + custom CSS variables | Fast polish |

### Important implementation rule

Prefer **offline preprocessing to static JSON** over a live backend.

Why:

- easier to debug
- easier to demo
- less likely to break during presentation
- still fully valid for Option 3

---

## 8. Design Direction For Aesthetics

The earlier guide said "dark mode" and "glowing arcs." That is a good start, but you now need a more specific design language so the final output feels deliberate.

### Visual concept

Use a **network observatory / cyber cartography** style, not a generic admin dashboard.

### Aesthetic goals

- serious, analytical, high-contrast
- immersive, but not flashy
- readable from a classroom screen
- visually consistent across all panels

### Color system

Suggested palette:

- Background: `#081018`
- Panel surface: `#0f1b2b`
- Panel border: `#1f3447`
- Primary cyan: `#3dd9eb`
- Accent amber: `#ffb84d`
- Accent coral: `#ff6b6b`
- Accent green: `#4cd7a2`
- Neutral text: `#d6e4f0`
- Muted text: `#8ea5b8`

### Typography

Avoid a purely default look.

Recommended pairing:

- headings: `Space Grotesk`, `Sora`, or `IBM Plex Sans`
- labels and data values: `IBM Plex Mono` or `JetBrains Mono`

If custom fonts feel risky late in the schedule, use:

- heading emphasis through weight and spacing
- mono for metrics, timestamps, IPs, and alert content

### Motion guidelines

Motion should clarify state change, not decorate the screen.

Use motion for:

- filtered panel highlight
- arc reveal on map
- river width transitions after filtering
- anomaly focus transitions
- subtle counter updates

Avoid:

- excessive bounce
- fast pulsing everywhere
- animation that competes with the data

### Panel design rules

Every panel should share:

- same corner radius
- same border treatment
- consistent title position
- small subtitle or hint line
- loading state
- empty state

Each panel should answer one sentence:

- Map: "Where is traffic going?"
- Heartbeat: "When is communication happening?"
- Rivers: "Who dominates bandwidth?"
- TLS: "What patterns of encrypted traffic exist?"
- Alerts: "What deserves attention?"

---

## 9. MVP Versus Showcase Version

This distinction matters because you only have limited time before **May 1, 2026**.

### MVP definition

The MVP is done when:

- at least 3 devices are processed
- 4 panels are fully working
- one cross-filter path works cleanly end to end
- anomalies and findings are real, not invented
- the UI is stable enough to demo without apology

### Showcase version

The showcase version adds:

- all 5 panels polished
- TLS categorization improved
- animated river transitions
- better hero insight callouts
- stronger visual hierarchy

Freeze the MVP first. Polish second.

---

## 10. Daily Execution Plan: April 16, 2026 to May 1, 2026

This is the most important section of the guide.

The schedule below assumes:

- today is **April 16, 2026**
- final deadline is **May 1, 2026**
- you have **16 calendar days including the deadline day**
- you should aim to reach functional completeness by **April 28 or April 29**
- the last 2 days should not be feature-heavy

For each day, I have included:

- the objective
- concrete deliverables
- implementation focus
- a prompt you can reuse while coding
- fallback advice if the day slips

---

### Day 1 - Thursday, April 16, 2026
### Objective: Lock scope and set up the full project skeleton

#### Must finish today

- finalize the exact panel list
- finalize the tech stack
- create folder structure
- scaffold frontend
- create Python environment
- begin downloading the dataset and GeoIP database

#### Deliverables by end of day

- repository structure exists
- React app runs
- Python environment runs
- one sample data file is available locally or is downloading
- a one-paragraph project statement is frozen

#### Implementation notes

- Do not start with live capture.
- Do not start with all devices.
- Start with one or two representative PCAP files.
- Keep the dashboard shell visible as early as possible.

#### Prompt to use today

```text
Help me scaffold an IoT network analytics project with this structure:
- pipeline/ for Python preprocessing
- dashboard/ for React + Vite frontend
- data/processed for static JSON outputs

I want a minimum but clean setup that supports:
- a geospatial map
- heartbeat time series
- flow visualization
- TLS panel
- anomaly feed
- Zustand-based global filter state

Please give me the exact folder structure, starter files, and the smallest viable React app layout to support this project.
```

#### If today slips

Do not worry about styling yet. The only non-negotiable output is a working skeleton and data acquisition in motion.

---

### Day 2 - Friday, April 17, 2026
### Objective: Parse one PCAP cleanly end to end

#### Must finish today

- extract core packet-level fields into CSV
- add device identifiers
- inspect field quality

#### Core fields to extract

- timestamp
- src_ip
- dst_ip
- protocol
- packet_size
- src_port
- dst_port
- tls_sni if available
- tls_version if available
- device

#### Deliverables by end of day

- one parsed CSV with real rows
- row count and device count known
- at least one sanity-check notebook/script run completed

#### What to verify

- are timestamps valid?
- are protocol values readable?
- are there duplicate rows?
- are private IP addresses being handled separately?
- is the parse speed acceptable?

#### Prompt to use today

```text
I am parsing IoT PCAP files for a visualization project. I need a robust Python script that extracts packet records into CSV with these columns:
timestamp, src_ip, dst_ip, protocol, packet_size, src_port, dst_port, tls_sni, tls_version, device.

Please optimize for reliability and clean fallbacks:
- skip malformed packets safely
- support PyShark first
- mention what to change if I need a Scapy fallback
- keep the output schema stable because a React dashboard will depend on it
```

#### If today slips

Drop TLS extraction temporarily and keep the rest of the schema stable.

---

### Day 3 - Saturday, April 18, 2026
### Objective: Build the first meaningful dataset outputs

#### Must finish today

- GeoIP enrichment
- heartbeat aggregation
- initial findings notebook or script

#### Deliverables by end of day

- `packets.json`
- `heartbeat.json`
- a short note of first observations

#### What to inspect

- unique countries contacted
- top destinations by packet count
- obvious overnight traffic spikes
- devices with very regular pinging

#### Prompt to use today

```text
I have parsed IoT packet data into CSV and now need a preprocessing step that:
- enriches destination IPs with latitude, longitude, country, and organization
- aggregates packets into 5-second heartbeat windows per device
- writes frontend-friendly JSON files

Please design the JSON schema for both packets.json and heartbeat.json so they are easy to filter by device, country, and time in a React dashboard.
```

#### If today slips

Keep organization lookup optional. Country-level enrichment is enough for the first map version.

---

### Day 4 - Sunday, April 19, 2026
### Objective: Build the dashboard shell and visual system

#### Must finish today

- dashboard layout
- shared color system
- panel shell design
- global filter store

#### Deliverables by end of day

- 5 panel placeholders rendered in final-ish layout
- a shared `filterStore`
- design tokens or CSS variables defined

#### Implementation focus

This is the right day to make the dashboard look intentional.

Define:

- spacing scale
- border style
- panel title style
- metric color mapping
- hover and active states

#### Prompt to use today

```text
I need a React dashboard shell for an IoT visual analytics project. Please help me build:
- a two-row multi-panel layout
- a clean Zustand filter store
- reusable panel containers
- a color and typography system that feels like a network observatory, not a generic admin dashboard

Design direction:
- dark atmospheric background
- cyan, amber, coral, and green accents
- readable on a projector
- subtle motion only where it clarifies data changes
```

#### If today slips

Do not build custom animations yet. Just establish a consistent visual foundation.

---

### Day 5 - Monday, April 20, 2026
### Objective: Build the geospatial packet map

#### Must finish today

- map loads
- packet destinations render
- device filter works on map

#### Recommended visual encodings

- point or arc color -> protocol
- thickness or opacity -> traffic volume
- tooltip -> country, organization, bytes, packet count
- selection state -> highlight and filter badge

#### Deliverables by end of day

- working map panel using real data
- country click or destination click triggers a global filter

#### Implementation notes

The map should not try to do everything at once.

Build in this order:

1. render base map
2. render points or simple lines
3. add filtering
4. add arcs only if stable

#### Prompt to use today

```text
Help me build a geospatial IoT traffic panel in React. I have packet records with dst_lat, dst_lon, dst_country, protocol, packet_size, timestamp, and device.

I want the panel to:
- use a dark basemap
- show flows or destination points
- color by protocol
- filter by active device and active time range from Zustand
- allow clicking a country or destination cluster to set a global country filter

Please prioritize clarity and performance over fancy effects.
```

#### If today slips

Use destination circles before arcs. A clean point map is better than a broken arc animation.

---

### Day 6 - Tuesday, April 21, 2026
### Objective: Build the heartbeat panel

#### Must finish today

- heartbeat time series loads real data
- device filter works
- time brush or range selection works

#### Visual guidance

The chart should feel like a monitoring trace, not a stock graph.

Use:

- smooth area or line
- muted grid lines
- strong active selection color
- anomaly markers if available

#### Deliverables by end of day

- working heartbeat panel with interactive selection
- selected time range updates global state

#### Prompt to use today

```text
Help me build a heartbeat time-series panel for IoT traffic in React using Recharts or D3.

The panel should:
- show packet count over time per device
- support filtering by activeDevice and activeCountry
- allow selecting a time range and writing it to Zustand
- look like a network monitoring trace, not a finance chart

Please include suggestions for interaction states, axis formatting, anomaly markers, and a polished dark theme.
```

#### If today slips

Use click-to-select preset windows before implementing full drag brushing.

---

### Day 7 - Wednesday, April 22, 2026
### Objective: Make map and heartbeat genuinely linked

#### Must finish today

- device filter affects both
- country filter affects both
- time filter affects both
- filter badge or summary is visible

#### Deliverables by end of day

- first real cross-panel interaction loop works
- at least one short screen recording or screenshot proof captured

#### Quality bar

This is a milestone day.

If the project reaches this point cleanly, you already have the beginning of a legitimate visual analytics system.

#### Prompt to use today

```text
I have a React dashboard with a map panel and a heartbeat panel. Both read data from static JSON files. I want a clean cross-filtering model using Zustand so that:
- clicking a country on the map filters the heartbeat
- brushing the heartbeat filters the map
- selecting a device updates both
- clearing filters resets all views consistently

Please help me structure the store shape, derived filtering logic, and component responsibilities so this remains maintainable as I add more panels.
```

#### If today slips

Finish only one reliable path:

- map click -> heartbeat filter
- heartbeat range -> map filter

That is enough for now.

---

### Day 8 - Thursday, April 23, 2026
### Objective: Build the flow or river view MVP

#### Must finish today

- a bandwidth distribution panel exists
- it reads real aggregated flow data
- device and country filtering work

#### Important scope note

This panel is where overengineering can consume time.

A good MVP can be:

- a Sankey diagram
- a layered flow view
- even a well-designed grouped flow chart if the custom river metaphor is not stable yet

#### What the panel should communicate

- which device sends the most traffic
- which country or organization receives the most traffic
- how relative flow volume changes under filtering

#### Prompt to use today

```text
I need a custom bandwidth flow panel for an IoT visual analytics dashboard. The dataset already aggregates:
- device
- destination country
- destination organization
- total_bytes
- packet_count

Please help me choose the fastest implementation that still looks original and high-effort. I prefer a Sankey or river-like view, but I need something that:
- reacts to global filters
- is readable in a classroom demo
- encodes bandwidth clearly
- can be polished with subtle transitions
```

#### If today slips

Choose clarity over novelty:

- simple Sankey with good styling beats an unfinished custom river layout

---

### Day 9 - Friday, April 24, 2026
### Objective: Refine the flow view and connect it to the system

#### Must finish today

- clicking the flow view sets filters
- links or nodes animate on filter changes
- the panel feels integrated, not isolated

#### Deliverables by end of day

- flow panel updates when device, country, or time filters change
- node and link labels are legible

#### Aesthetic notes

- use gradients carefully
- preserve contrast
- do not overload the panel with too many labels
- show detail on hover instead of all at once

#### Prompt to use today

```text
I already have a first version of a Sankey or river-like flow panel. Please help me refine it so it feels polished and coordinated with the rest of the dashboard.

I want:
- smooth width transitions when filters change
- better label placement
- a restrained glow or gradient treatment
- hover tooltips that explain volume and destination
- interaction hooks so clicking a node or link can update global filters
```

#### If today slips

Freeze the panel in a stable state and move on. This project does not fail because the river effect is less dramatic.

---

### Day 10 - Saturday, April 25, 2026
### Objective: Build the TLS fingerprint panel

#### Must finish today

- basic TLS aggregation exists
- chart renders real fingerprint categories or labels
- device filter works

#### What this panel is for

This panel adds analytical depth. It helps show that you are not only plotting traffic volume but also interpreting encrypted communication behavior.

#### Deliverables by end of day

- `tls_fingerprints.json` or equivalent exists
- panel renders with tooltips
- at least basic grouping is meaningful

#### Prompt to use today

```text
Help me design a TLS fingerprint panel for an IoT traffic dashboard. I have either JA3 hashes or weaker TLS metadata features depending on what the dataset supports.

I need a panel that:
- communicates traffic type or fingerprint grouping clearly
- works well under device and time filters
- remains readable even if many labels are unknown
- looks analytically rich without pretending to decrypt content

Please recommend the best chart form and the interaction behavior.
```

#### If today slips

Use top categories plus an `Unknown` bucket. Do not spend all day chasing perfect fingerprint labeling.

---

### Day 11 - Sunday, April 26, 2026
### Objective: Build the anomaly pipeline

#### Must finish today

- anomaly rules are implemented
- alert objects are generated
- messages are human-readable

#### Recommended anomaly types

- spike in packet count or bytes
- connection to a new country or organization
- suspiciously periodic heartbeat behavior
- unexpected port/protocol usage if available

#### Deliverables by end of day

- `anomalies.json` exists
- each anomaly has device, time, severity, type, and message
- alert volume is manageable

#### Practical advice

Use thresholds that produce a believable number of alerts.

Too few:

- dashboard feels empty

Too many:

- system looks noisy and unserious

#### Prompt to use today

```text
I need a practical anomaly detection pipeline for an IoT visualization project, not a research-grade ML model.

Please help me create Python rules that generate believable alert objects with:
- device
- time
- severity
- anomaly type
- short human-readable explanation

Focus on methods that are easy to explain in a presentation, such as rolling mean and standard deviation, novelty detection for new destinations, and periodic behavior detection.
```

#### If today slips

Implement only spike detection and new-destination alerts first.

---

### Day 12 - Monday, April 27, 2026
### Objective: Build the anomaly feed and complete all essential linking

#### Must finish today

- anomaly feed panel exists
- clicking an anomaly drills down the dashboard
- all major panels respond to shared filter state

#### Deliverables by end of day

- a user can start from an alert and investigate across panels
- empty states and loading states exist

#### This is the project completion threshold

If this day goes well, you have a fully functioning visual analytics system.

#### Prompt to use today

```text
Help me build an anomaly alert feed for a React visual analytics dashboard.

Each alert should:
- display severity, device, time, and a short message
- support clicking to set activeDevice and a focused timeRange
- visually stand out without overwhelming the rest of the dashboard

Please also suggest how the other panels should respond when an alert is selected so the drill-down experience feels intentional and smooth.
```

#### If today slips

Prioritize:

- anomaly click -> device/time filter
- map and heartbeat response

The rest can be refined later.

---

### Day 13 - Tuesday, April 28, 2026
### Objective: Polish aesthetics, hierarchy, and motion

#### Must finish today

- final color refinement
- panel consistency pass
- motion refinement
- top-level summary metrics or hero insight strip

#### Deliverables by end of day

- the dashboard looks presentation-ready
- nothing visually feels placeholder-like
- key interactions have visible state transitions

#### Aesthetics checklist

- consistent card padding
- readable small text
- visually calm background
- title and subtitle hierarchy
- selected filters are obvious
- hover states are informative
- panel shadows or glow are subtle

#### Prompt to use today

```text
Please help me polish the aesthetics of a dark-theme IoT analytics dashboard.

Design direction:
- serious network observatory
- atmospheric but restrained
- projector-friendly contrast
- no generic admin-dashboard feel

I want detailed recommendations for:
- panel surfaces and borders
- accent color usage
- title/value typography
- hover and selected states
- map glow and line treatments
- motion that helps explain filtering and drill-down
```

#### If today slips

Do not add new features. Only improve readability and state clarity.

---

### Day 14 - Wednesday, April 29, 2026
### Objective: Extract findings and build the final story

#### Must finish today

- identify strongest findings
- capture screenshots
- write narrative for slides

#### Target output

You should be able to say at least three strong statements such as:

- "Device X contacted servers in Y countries."
- "Device X showed periodic traffic every Z seconds, including during low-use hours."
- "A spike event at time T triggered a drill-down that revealed destination cluster C."

#### Deliverables by end of day

- `FINDINGS.md` or slide notes drafted
- 3 to 5 screenshots saved
- slide outline frozen

#### Prompt to use today

```text
I have a working IoT analytics dashboard and processed data. Help me convert the outputs into strong presentation findings.

I need:
- 3 to 5 clear, defensible insight statements
- suggestions for which screenshots to capture
- a logical presentation flow that starts with a strong hook and then explains how linked interaction revealed the result
```

#### If today slips

Do not hunt for more features. Spend the time extracting a strong story from what already works.

---

### Day 15 - Thursday, April 30, 2026
### Objective: Final report slides and demo rehearsal

#### Must finish today

- slide deck completed
- demo flow rehearsed
- build or packaged dashboard tested

#### Recommended slide structure

1. Title
2. Hook or strongest finding
3. Problem significance
4. Related work
5. Dataset
6. System architecture
7. Map design
8. Heartbeat design
9. Flow view design
10. TLS panel
11. Anomaly panel
12. Linked interaction architecture
13. Analytics methods
14. Results
15. Results
16. Results
17. Limitations
18. Future work
19. Conclusion
20. References
21. Thank you / Q&A

#### Deliverables by end of day

- final slides exist
- demo works without surprise dependency issues
- one backup plan exists if the live interaction glitches

#### Prompt to use today

```text
Help me turn my IoT visual analytics project into a 20-25 slide ELL8224 final presentation.

I need the deck to feel technically serious but visually clear. Please help me:
- structure the slides
- phrase the problem and contribution cleanly
- explain the linked visual analytics aspect clearly
- present results as findings rather than just screenshots
- keep the talk demo-friendly
```

#### If today slips

Finish the slide narrative before micro-polishing visuals. Clarity beats ornament.

---

### Day 16 - Friday, May 1, 2026
### Objective: Submission day, final QA, calm execution

#### Must finish today

- final build check
- file packaging
- final presentation run-through
- submission verification

#### Final checks

- dashboard opens reliably
- data files are included
- no broken asset paths
- no empty panels in the demo state
- slides open on another machine if needed

#### Deliverables by end of day

- submitted project
- final presentation materials
- stable demo order

#### Prompt to use today

```text
I am on final submission day for an information visualization project. Please help me run a final quality-control checklist for:
- dashboard build
- data packaging
- slide clarity
- demo flow
- backup plan if one interaction fails live

Keep the checklist practical and short enough to use under time pressure.
```

#### If something breaks today

Simplify immediately:

- use the stable prebuilt data
- use screenshots in slides as backup
- avoid touching the pipeline unless absolutely necessary
- demo the strongest interaction path, not every feature

---

## 11. Division Of Work

The earlier guide already split work between Abhinav and Shreshth. That split still makes sense, but it should now be framed around integration points.

### Abhinav - data and analytics lead

Primary ownership:

- PCAP parsing
- GeoIP enrichment
- heartbeat aggregation
- flow aggregation
- TLS metadata extraction
- anomaly generation
- findings extraction

Abhinav should expose clean JSON contracts for the frontend early.

### Shreshth - frontend and interaction lead

Primary ownership:

- app shell
- panel layout
- filter store
- map panel
- heartbeat panel
- flow panel
- anomaly feed rendering
- overall visual polish

Shreshth should assume data schemas can change slightly at first, but once panel integration begins those schemas should stabilize.

### Shared ownership

- deciding which findings to present
- validating whether a view is understandable
- testing cross-panel flows
- slides and demo narrative

---

## 12. Data Contracts You Should Freeze Early

To avoid late integration pain, settle the JSON schemas early.

### `packets.json`

Use this for map-level and packet-level filtering:

```json
{
  "timestamp": 1713301212.42,
  "device": "smart_tv",
  "src_ip": "192.168.1.15",
  "dst_ip": "34.120.16.8",
  "protocol": "TLS",
  "packet_size": 892,
  "dst_country": "United States",
  "dst_org": "Google LLC",
  "dst_lat": 37.7749,
  "dst_lon": -122.4194
}
```

### `heartbeat.json`

Use this for time-series rendering:

```json
{
  "smart_tv": [
    {
      "window": "2026-04-18T02:15:00Z",
      "pkt_count": 24,
      "bytes_total": 19320
    }
  ]
}
```

### `flows.json`

Use this for river/Sankey-style aggregation:

```json
[
  {
    "device": "smart_tv",
    "dst_country": "United States",
    "dst_org": "Netflix",
    "protocol": "TLS",
    "total_bytes": 2803312,
    "pkt_count": 934
  }
]
```

### `tls_fingerprints.json`

Use this for TLS grouping:

```json
[
  {
    "device": "smart_tv",
    "timestamp": "2026-04-18T02:16:20Z",
    "ja3_hash": "abcd1234",
    "label": "Streaming app signature",
    "count": 1
  }
]
```

### `anomalies.json`

Use this for drill-down and storytelling:

```json
[
  {
    "device": "smart_tv",
    "time": "2026-04-18T03:10:00Z",
    "severity": "HIGH",
    "type": "spike",
    "message": "Packet activity spiked 3.1x above the short-term baseline"
  }
]
```

---

## 13. Prompt Bank For Implementation

Use this section when you want high-quality help while coding. These are more specific than generic "build me a dashboard" prompts.

### Prompt: global store and linked filtering

```text
I am building a React visual analytics dashboard with multiple linked panels. Please help me design a Zustand store that supports:
- activeDevice
- activeCountry
- timeRange
- activeAnomaly
- clearAll filters

I want a maintainable architecture where panels only read the slices they need, derived filtering is easy to test, and clicking one panel cleanly updates the others.
```

### Prompt: panel shell and design system

```text
Help me create a reusable panel container for a dark-theme network observatory dashboard.

It should support:
- title
- subtitle
- actions area
- loading state
- empty state
- active filter highlight

Style target:
- atmospheric dark background
- crisp borders
- restrained glow
- projector-friendly contrast
```

### Prompt: map polish

```text
I have a working geospatial traffic panel but it still looks basic. Please suggest specific improvements for:
- arc thickness and opacity encoding
- destination clustering
- tooltip design
- selected-country highlight
- glow treatment
- keeping the map readable without visual clutter
```

### Prompt: heartbeat polish

```text
I have a working heartbeat chart for IoT traffic. Please help me make it feel more like a monitoring trace and less like a generic analytics line chart.

I want recommendations for:
- fill treatment
- axis density
- anomaly markers
- selected range styling
- color behavior under device filtering
- small hover details that improve interpretation
```

### Prompt: river/Sankey polish

```text
I have a flow visualization showing device -> country -> organization bandwidth. Please help me refine it so it communicates volume clearly and still feels original.

I want advice on:
- whether to keep Sankey or push toward a river metaphor
- gradient usage
- link animation
- label density
- hover interactions
- cross-filter hooks
```

### Prompt: anomaly feed polish

```text
I have an anomaly feed panel, but I want it to feel purposeful rather than like a log window.

Please help me improve:
- severity hierarchy
- alert card design
- time formatting
- message phrasing
- selected state
- how clicking an alert should change the rest of the dashboard
```

### Prompt: explanation text and microcopy

```text
Help me write concise panel subtitles and tooltip text for an IoT privacy dashboard.

I want the language to be:
- technical but understandable
- concise enough for a live demo
- aligned with privacy and monitoring, not fear-mongering
```

### Prompt: debug linked interactions

```text
My React dashboard has multiple linked panels and Zustand filters, but some views do not update consistently.

Please help me debug the architecture by identifying:
- where filtering should occur
- what state belongs in Zustand versus derived selectors
- how to avoid stale filtered copies in component state
- how to structure clear reset behavior
```

### Prompt: final insight extraction

```text
I have processed IoT traffic data and a working dashboard. Help me identify the most defensible insights to present.

Please suggest:
- which metrics are presentation-worthy
- which findings sound strong but remain honest
- how to phrase the results in a way that highlights visual analytics rather than only raw traffic analysis
```

---

## 14. Prompt Bank Specifically For Aesthetics

You asked for implementation-relevant prompts that include details for enhanced aesthetics. Use these when the system is functionally stable and you want better visual quality without random redesign.

### Prompt: whole-dashboard aesthetic pass

```text
I have a dark-theme IoT analytics dashboard and want a serious, high-effort visual style.

Please help me refine it using this design direction:
- network observatory
- cyber cartography
- atmospheric dark surfaces
- cyan, amber, coral, and green accents
- strong projector readability
- subtle motion only when it helps explain filtering or focus

I do not want a generic admin dashboard look. Please propose concrete visual refinements for layout, panel treatment, hierarchy, and motion.
```

### Prompt: map atmosphere

```text
Help me improve the visual atmosphere of a dark geospatial traffic map.

I want:
- elegant glow on arcs or destination nodes
- a calm basemap
- strong contrast for selected destinations
- readable tooltips
- motion that suggests traffic flow without becoming distracting
```

### Prompt: typography and hierarchy

```text
I want my dashboard typography to feel intentional and polished. Please suggest a typography system for:
- title
- panel headers
- subtitles
- numeric metrics
- timestamps
- tooltip labels

The interface is a dark IoT monitoring dashboard shown on a projector, so readability and hierarchy matter more than decoration.
```

### Prompt: panel surfaces and states

```text
Please help me design consistent panel states for a dark data dashboard:
- default
- hover
- selected/filter-active
- loading
- empty
- error

I want all panels to feel like they belong to one system, using restrained glow, borders, and color semantics rather than flashy effects.
```

### Prompt: motion for understanding

```text
I want motion in my dashboard to clarify state changes rather than just decorate the UI.

Please suggest animation patterns for:
- filter application
- anomaly drill-down
- map arc reveal
- flow width transitions
- chart focus changes

Keep the motion subtle, technically serious, and easy to implement in React with CSS or lightweight animation.
```

---

## 15. Slide And Demo Narrative Guide

The dashboard alone is not the final grade. The narrative around it matters.

### Best opening strategy

Start with a finding, not a definition.

Bad opening:

- "This project studies IoT traffic."

Better opening:

- "In our dataset, a supposedly idle smart device continued contacting servers across multiple countries overnight. Our system was built to make that hidden behavior visible and explorable."

### Best live demo structure

1. Show the full dashboard
2. Point to one suspicious geographic pattern
3. Click it
4. Show heartbeat behavior
5. Drill into the anomaly feed
6. Use the flow panel to explain volume
7. Use the TLS panel to add behavioral context
8. Conclude with what linked visual analytics revealed

### What to avoid in the talk

- spending too long on implementation libraries
- explaining every chart before showing any finding
- trying to demo every edge interaction
- overclaiming security conclusions

Stay honest:

- this is visibility and analysis
- not guaranteed intrusion detection
- not payload decryption

---

## 16. Risks And Fallback Decisions

These are the most likely issues in the final stretch.

| Risk | What it means | Best fallback |
|---|---|---|
| Dataset too large | preprocessing becomes slow | use fewer devices and stable subsets |
| PyShark too slow | pipeline blocks progress | parse core fields with Scapy, keep schema same |
| GeoIP incomplete | some packets cannot be mapped | filter private IPs and keep unknown bucket |
| River view takes too long | novelty feature delays integration | use polished Sankey instead |
| TLS labels weak | panel feels noisy | aggregate into known + unknown groups |
| Too many alerts | anomaly feed becomes cluttered | raise thresholds and cap alert count |
| Styling still feels plain late | dashboard lacks visual impact | do one focused aesthetic pass, not a redesign |
| Demo instability | interaction may fail live | use preloaded state and screenshots as backup |

### Hard rule for the last 48 hours

If a feature is unstable on **April 29 or April 30, 2026**, simplify it.

Do not let one ambitious panel damage the whole project.

---

## 17. Final Quality Checklist

Use this before submission.

### Functional

- all major panels load
- at least three linked interactions work
- filters can be reset
- no console-breaking errors in the demo path
- data files are included in the final build

### Analytical

- findings are based on actual outputs
- anomaly messages are interpretable
- labels are not misleading
- limitations are understood and can be explained

### Aesthetic

- panel layout is consistent
- text contrast is strong
- selected state is obvious
- empty states are readable
- animations do not distract

### Presentation

- strongest finding is first
- screenshots are high quality
- methodology is explained simply
- contributions are clearly yours
- demo path has been rehearsed

---

## 18. Recommended Final Positioning Statement

Use some version of this in the presentation, README, or report:

> We built an interactive visual analytics dashboard that transforms raw IoT network traffic into linked geographic, temporal, volumetric, and anomaly-based views. By coordinating multiple views over real device traffic, the system helps reveal hidden communication behavior that would be difficult to interpret from logs or isolated charts alone.

---

## 19. Bottom Line

Between **April 16, 2026** and **May 1, 2026**, the winning strategy is:

- freeze scope early
- preprocess data offline
- build linked panels incrementally
- prioritize readability over feature count
- polish only after integration works
- present real findings, not only implementation effort

If you execute the daily plan above and protect the MVP first, this project can score well not just because it is technically interesting, but because it visibly satisfies what ELL8224 is asking for: a meaningful, interactive, aesthetically thoughtful visual analytics system with interpretable results.

---

*Last revised: April 16, 2026*
*Final deadline referenced in this guide: May 1, 2026*
