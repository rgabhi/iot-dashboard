/* main.js — IoT Network Analytics 3D  |  Enhanced 3D Network Packet Visualizer
   Modes: Force-directed 3D topology | Ring | Subnet cluster
   Features: packet bead trails, glow nodes, per-protocol filters,
             Python server upload OR pure client-side PCAP parsing
*/
'use strict';

// ═══════════════════════════════════════════════════════════════
//  CONFIG
// ═══════════════════════════════════════════════════════════════
const CFG = {
  NODE_R:        0.45,
  GLOW_R:        0.90,
  BEAD_R:        0.16,
  TRAIL_LEN:     14,        // number of trail spheres behind bead
  BEAD_TIME:     1.2,       // seconds each bead takes to travel
  SPHERE_SEGS:   22,
  MAX_PKTS:      600,
  RING_R:        13,
  MAX_Y:         26,        // Space-time cylinder height
  ARC_LIFT:      4,
  FORCE_ITER:    180,       // force-directed layout iterations
  FORCE_REPEL:   28,
  FORCE_ATTRACT: 0.04,
  SERVER_URL:    'http://localhost:5001',  // Python Flask server
};

const PROTO_CFG = {
  TCP:        { color: 0x1976d2, hex: '#1976D2', label: 'TCP'        },
  UDP:        { color: 0xed6c02, hex: '#ED6C02', label: 'UDP'        },
  DNS:        { color: 0x9c27b0, hex: '#9C27B0', label: 'DNS'        },
  ICMP:       { color: 0xd32f2f, hex: '#D32F2F', label: 'ICMP'       },
  HTTP:       { color: 0x2e7d32, hex: '#2E7D32', label: 'HTTP'       },
  HTTPS:      { color: 0xc2185b, hex: '#C2185B', label: 'HTTPS'      },
  ARP:        { color: 0xfbc02d, hex: '#FBC02D', label: 'ARP'        },
  SSH:        { color: 0x0097a7, hex: '#0097A7', label: 'SSH'        },
  DHCP:       { color: 0xf57c00, hex: '#F57C00', label: 'DHCP'       },
  FTP:        { color: 0x7cb342, hex: '#7CB342', label: 'FTP'        },
  SMTP:       { color: 0xe91e63, hex: '#E91E63', label: 'SMTP'       },
  MySQL:      { color: 0x0288d1, hex: '#0288D1', label: 'MySQL'      },
  OTHER:      { color: 0x78909c, hex: '#78909C', label: 'Other'      },
};

function protoColor(p) { return (PROTO_CFG[p] || PROTO_CFG.OTHER).color; }
function protoHex(p)   { return (PROTO_CFG[p] || PROTO_CFG.OTHER).hex;   }

const HOME_GEO = { lat: 28.6139, lon: 77.2090, city: 'Local network', country: 'Home / LAN' };
const GEO_FALLBACK = {
  '8.8.8.8': { lat: 37.751, lon: -97.822, city: 'Google DNS', country: 'United States', isoCode: 'US' },
  '8.8.4.4': { lat: 37.751, lon: -97.822, city: 'Google DNS', country: 'United States', isoCode: 'US' },
  '1.1.1.1': { lat: -33.8688, lon: 151.2093, city: 'Cloudflare', country: 'Australia', isoCode: 'AU' },
  '1.0.0.1': { lat: -33.8688, lon: 151.2093, city: 'Cloudflare', country: 'Australia', isoCode: 'AU' },
  '93.184.216.34': { lat: 37.4056, lon: -122.0775, city: 'Example.com', country: 'United States', isoCode: 'US' },
  '142.250.80.46': { lat: 37.422, lon: -122.084, city: 'Google-Srv', country: 'United States', isoCode: 'US' },
  '13.107.42.14':  { lat: 47.6062, lon: -122.3321, city: 'Microsoft', country: 'United States', isoCode: 'US' },
  '104.21.44.232': { lat: 43.6532, lon: -79.3832, city: 'Cloudflare Edge', country: 'Canada', isoCode: 'CA' },
  '52.219.16.14':  { lat: 35.6762, lon: 139.6503, city: 'AWS AP-Northeast', country: 'Japan', isoCode: 'JP' },
  '45.57.17.200':  { lat: 51.5074, lon: -0.1278, city: 'Netflix CDN', country: 'United Kingdom', isoCode: 'GB' },
  '110.242.68.3':  { lat: 39.9042, lon: 116.4074, city: 'Baidu Search', country: 'China', isoCode: 'CN' },
  '54.239.28.85':  { lat: 39.0438, lon: -77.4874, city: 'AWS IoT Cloud', country: 'United States', isoCode: 'US' },
  '35.186.224.25': { lat: 37.422, lon: -122.084, city: 'Google Home API', country: 'United States', isoCode: 'US' },
  '23.43.123.10':  { lat: 52.3702, lon: 4.8952, city: 'Akamai CDN', country: 'Netherlands', isoCode: 'NL' },
};

// ═══════════════════════════════════════════════════════════════
//  GLOBAL STATE
// ═══════════════════════════════════════════════════════════════
let renderer, scene, camera, controls;
let currentData        = null;
let hostPosMap         = {};    // ip → THREE.Vector3 (base position)
let hostNodeMap        = {};    // ip → { sphere, glow, label, ring }
let packetObjs         = [];    // active animated beads
let hostSpheres        = [];    // flat list for raycasting
let timePlane          = null;
let timeRings          = [];
let connectionLines    = [];    // persistent edge lines
let movingGrid         = null;  // animated floor grid
let playbackTime       = 0;
let isPlaying          = false;
let playbackSpeed      = 1;
let captureDuration    = 1;
let selectedIP         = null;
let protoEnabled       = {};
let raycaster, mouse;
let tooltipClientX     = 0;
let tooltipClientY     = 0;
let hoveredIP          = null;
let animFrameId        = null;
let lastT              = 0;
let layoutMode         = 'topology'; // 'topology' | 'ring' | 'geo'
let activeView         = 'dashboard';
let dashboardLabelIPs  = new Set();
// activeVizTab removed
let totalBeadsFired    = 0;
let serverAvailable    = false;
let liveSocket          = null;
let liveBatch           = [];
let liveFlushTimer      = null;
let liveSimTimer        = null;
let liveFallbackTimer   = null;
let liveMode            = 'idle';
let liveSource          = 'idle';
let livePacketCount     = 0;
let geoCountryFilter    = '';
let geoCityFilter       = '';
let geoSearchFilter     = '';
let geoMinPackets       = 0;
let geoMap              = null;
let geoLayers           = null;
let heartbeatChart      = null;
let heartbeatTargetIP   = null;
let heartbeatOverlayIPs = new Set();  // Multi-device overlay mode
let heartbeatOverlayMode = false;
let tlsRadarChart       = null;
let selectedFingerprints= new Set();
let riverChart          = null;
let anomalyTimelineChart = null;
let riverAnimTimer      = null;       // River time scrubber animation

// ── Device Category Icon Map ──
const DEVICE_ICONS = {
  'router':     '🌐', 'gateway':    '🌐',
  'thermostat': '🌡️', 'hvac':       '🌡️', 'temp':       '🌡️',
  'camera':     '📷', 'security':   '📷', 'cam':        '📷', 'ipcam': '📷',
  'tv':         '📺', 'smart-tv':   '📺', 'fire':       '📺', 'chromecast': '📺', 'roku': '📺',
  'assistant':  '🗣️', 'alexa':      '🗣️', 'echo':       '🗣️', 'google-home': '🗣️', 'voice': '🗣️', 'siri': '🗣️',
  'plug':       '🔌', 'switch':     '🔌', 'outlet':     '🔌', 'relay': '🔌',
  'nas':        '💾', 'server':     '💾', 'storage':    '💾',
  'workstation':'🖥️', 'desktop':    '🖥️', 'laptop':     '💻', 'pc':    '🖥️',
  'phone':      '📱', 'mobile':     '📱', 'iphone':     '📱', 'android': '📱',
  'printer':    '🖨️',
  'bulb':       '💡', 'light':      '💡', 'lamp':       '💡', 'hue': '💡',
  'lock':       '🔒', 'doorbell':   '🔔', 'ring':       '🔔',
  'speaker':    '🔊', 'sonos':      '🔊',
  'aws':        '☁️', 'cloud':      '☁️', 'azure':      '☁️', 'gcp': '☁️',
  'google':     '🔍', 'dns':        '🔗',
  'cloudflare': '⚡', 'akamai':     '⚡', 'cdn':        '⚡',
  'netflix':    '🎬', 'youtube':    '🎬', 'streaming':  '🎬',
  'microsoft':  '🏢', 'baidu':      '🔍',
};

function getDeviceIcon(nameOrIP) {
  const lower = (nameOrIP || '').toLowerCase();
  for (const [keyword, icon] of Object.entries(DEVICE_ICONS)) {
    if (lower.includes(keyword)) return icon;
  }
  if (/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(nameOrIP)) return '📟';
  if (isPublicIP(nameOrIP)) return '🌐';
  return '📟';
}

// ── Cross-Panel Linked Filter State ──
const GLOBAL_FILTER = {
  selectedIP:       null,   // IP address — all panels filter to this host
  selectedCountry:  null,   // Country name — geo/rivers/heartbeat filter
  timeRange:        null,   // [startFraction, endFraction] (0-1) or null
};

function applyGlobalFilter(changes) {
  Object.assign(GLOBAL_FILTER, changes);
  updateFilterBadge();
  // Re-render visible panels with new filter
  renderGeoMap();
  renderHeartbeatChart();
  renderRivers();
  renderAnomalies();
}

function clearGlobalFilter() {
  GLOBAL_FILTER.selectedIP = null;
  GLOBAL_FILTER.selectedCountry = null;
  GLOBAL_FILTER.timeRange = null;
  updateFilterBadge();
  // Re-render current tab
  renderGeoMap();
  renderHeartbeatChart();
  renderRivers();
  renderAnomalies();
}

function updateFilterBadge() {
  const header = document.getElementById('header');
  const badge = document.getElementById('global-filter-badge');
  const text = document.getElementById('global-filter-text');
  if (!badge || !text) return;
  const parts = [];
  if (GLOBAL_FILTER.selectedIP) parts.push(`IP: ${GLOBAL_FILTER.selectedIP}`);
  if (GLOBAL_FILTER.selectedCountry) parts.push(`Country: ${GLOBAL_FILTER.selectedCountry}`);
  if (GLOBAL_FILTER.timeRange) parts.push(`Time: ${(GLOBAL_FILTER.timeRange[0]*100).toFixed(0)}%-${(GLOBAL_FILTER.timeRange[1]*100).toFixed(0)}%`);
  if (parts.length) {
    text.textContent = `FILTER: ${parts.join(' | ')}`;
    if (header) header.style.display = 'block';
    badge.style.display = 'flex';
  } else {
    badge.style.display = 'none';
    if (header) header.style.display = 'none';
  }
}

function getFilteredPackets() {
  if (!currentData?.packets) return [];
  let pkts = currentData.packets;
  if (GLOBAL_FILTER.selectedIP) {
    pkts = pkts.filter(p => p.src === GLOBAL_FILTER.selectedIP || p.dst === GLOBAL_FILTER.selectedIP);
  }
  if (GLOBAL_FILTER.selectedCountry) {
    pkts = pkts.filter(p => {
      const sg = geoForIP(p.src);
      const dg = geoForIP(p.dst);
      return (sg?.country === GLOBAL_FILTER.selectedCountry) || (dg?.country === GLOBAL_FILTER.selectedCountry);
    });
  }
  if (GLOBAL_FILTER.timeRange && pkts.length) {
    const t0 = currentData.packets[0].timestamp;
    const tN = currentData.packets[currentData.packets.length - 1].timestamp;
    const dur = Math.max(tN - t0, 0.001);
    const minT = t0 + GLOBAL_FILTER.timeRange[0] * dur;
    const maxT = t0 + GLOBAL_FILTER.timeRange[1] * dur;
    pkts = pkts.filter(p => p.timestamp >= minT && p.timestamp <= maxT);
  }
  return pkts;
}

// Shared geometry (reused across beads)
let sharedBeadGeo;

// ═══════════════════════════════════════════════════════════════
//  INIT
// ═══════════════════════════════════════════════════════════════
function init() {
  // Renderer
  const container = document.getElementById('canvas-container');
  let webglOK = true;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  } catch (e) {
    console.warn('WebGL unavailable — 3D Topology disabled. Other tabs still work.');
    container.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:100%;color:var(--dim);font-size:1.1rem;">WebGL not available — use other tabs</div>';
    webglOK = false;
  }

  if (webglOK) {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(canvasW(), canvasH());
    renderer.setClearColor(0x0B1120, 1);
    renderer.shadowMap.enabled = true;
    container.appendChild(renderer.domElement);

    // Scene
    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x0B1120, 0.012);

    // Camera
    camera = new THREE.PerspectiveCamera(52, canvasW() / canvasH(), 0.1, 400);
    camera.position.set(26, 22, 26);
    camera.lookAt(0, 10, 0);

    // Lights
    scene.add(new THREE.AmbientLight(0xffffff, 2));
    const dLight = new THREE.DirectionalLight(0xffffff, 1.0);
    dLight.position.set(10, 30, 10);
    scene.add(dLight);
    const pLight = new THREE.PointLight(0xffffff, 0.5, 80);
    pLight.position.set(0, 5, 0);
    scene.add(pLight);

    // OrbitControls
    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 8, 0);
    controls.enableDamping  = true;
    controls.dampingFactor  = 0.07;
    controls.minDistance    = 4;
    controls.maxDistance    = 160;
    controls.update();

    // Raycaster
    raycaster = new THREE.Raycaster();
    mouse = new THREE.Vector2(-99, -99);

    // Shared geometry
    sharedBeadGeo = new THREE.SphereGeometry(CFG.BEAD_R, 8, 8);

    // Scene decorations
    // addStarfield();
    addGrid();

    // Events
    window.addEventListener('resize', onResize);
    renderer.domElement.addEventListener('mousemove', onMouseMove);
    renderer.domElement.addEventListener('click', onClick);
  }

  // UI (always initialize, even without WebGL)
  buildLegend();
  buildProtoButtons();
  setupUIListeners();

  // Check server availability, then load the bundled sample through the same
  // normalization path used by uploaded captures.
  checkServer().then(() => {
    if (window.SAMPLE_DATA) {
      setStaticData(window.SAMPLE_DATA);
    } else {
      console.warn('No bundled sample dataset found.');
    }
  });

  if (webglOK) {
    lastT = performance.now();
    animate();
  }
}

function canvasW() {
  return document.getElementById('canvas-container').clientWidth || window.innerWidth - 300;
}
function canvasH() {
  return document.getElementById('canvas-container').clientHeight || Math.max(window.innerHeight - 58, 200);
}

function onResize() {
  if (!renderer || !camera) return;
  renderer.setSize(canvasW(), canvasH());
  camera.aspect = canvasW() / canvasH();
  camera.updateProjectionMatrix();
}

async function checkServer() {
  try {
    const r = await fetch(`${CFG.SERVER_URL}/api/health`, { signal: AbortSignal.timeout(1500) });
    if (r.ok) {
      serverAvailable = true;
      document.getElementById('upload-text').textContent = 'Upload PCAP (Server Active)';
      document.getElementById('upload-label').style.borderColor = 'rgba(0,255,153,.5)';
      document.getElementById('upload-icon').textContent = '🟢';
    }
  } catch (_) {
    serverAvailable = false;
  }
}

// ═══════════════════════════════════════════════════════════════
//  STARFIELD + GRID
// ═══════════════════════════════════════════════════════════════
function addStarfield() {
  const N = 1200;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const r = 80 + Math.random() * 150;
    const phi   = Math.acos(2 * Math.random() - 1);
    const theta = Math.random() * Math.PI * 2;
    pos[i*3]   = r * Math.sin(phi) * Math.cos(theta);
    pos[i*3+1] = r * Math.sin(phi) * Math.sin(theta);
    pos[i*3+2] = r * Math.cos(phi);
    const brightness = 0.3 + Math.random() * 0.7;
    const hue = Math.random() < 0.3 ? [0.2, 0.5, 1] : [brightness, brightness, brightness];
    col[i*3]   = hue[0]; col[i*3+1] = hue[1]; col[i*3+2] = hue[2];
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color',    new THREE.BufferAttribute(col, 3));
  scene.add(new THREE.Points(geo,
    new THREE.PointsMaterial({ size: 0.22, vertexColors: true, transparent: true, opacity: 0.8 })
  ));
}

function addGrid() {
  const grid = new THREE.GridHelper(250, 60, 0x374151, 0x1f2937);
  grid.position.y = -3;
  grid.material.transparent = true;
  grid.material.opacity = 0.4;
  grid.material.blending = THREE.AdditiveBlending;
  scene.add(grid);
  movingGrid = grid;
}

// ═══════════════════════════════════════════════════════════════
//  LAYOUT ALGORITHMS
// ═══════════════════════════════════════════════════════════════

/** Ring layout — IPs at equal angular intervals on a horizontal circle */
function layoutRing(hosts) {
  const pos = {};
  hosts.forEach((h, i) => {
    const a = (i / hosts.length) * Math.PI * 2 - Math.PI / 2;
    pos[h] = new THREE.Vector3(
      Math.cos(a) * CFG.RING_R, 0,
      Math.sin(a) * CFG.RING_R
    );
  });
  return pos;
}

/** Subnet cluster layout — group by first two octets, cluster near each other */
function layoutSubnet(hosts, packets) {
  const groups = {};
  hosts.forEach(ip => {
    const parts = ip.split('.');
    const subnet = parts.length >= 2 ? `${parts[0]}.${parts[1]}` : ip;
    if (!groups[subnet]) groups[subnet] = [];
    groups[subnet].push(ip);
  });

  const subnets = Object.keys(groups);
  const pos = {};
  const gR = Math.min(14, 5 + subnets.length * 2.5);

  subnets.forEach((sub, si) => {
    const ga = (si / subnets.length) * Math.PI * 2;
    const gx = Math.cos(ga) * gR;
    const gz = Math.sin(ga) * gR;
    const members = groups[sub];
    members.forEach((ip, mi) => {
      const la = (mi / members.length) * Math.PI * 2;
      const lr = 1.8 + members.length * 0.5;
      pos[ip] = new THREE.Vector3(
        gx + Math.cos(la) * lr,
        (Math.random() - 0.5) * 4,
        gz + Math.sin(la) * lr
      );
    });
  });
  return pos;
}

/** Force-directed 3D layout */
function layoutForce(hosts, packets, existingPos = {}) {
  // Init random positions on sphere
  const pos = {};
  hosts.forEach(h => {
    if (existingPos[h]) {
      pos[h] = existingPos[h].clone();
    } else {
      const phi   = Math.acos(2 * Math.random() - 1);
      const theta = Math.random() * Math.PI * 2;
      const r = 8 + Math.random() * 4;
      pos[h] = new THREE.Vector3(
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.sin(phi) * Math.sin(theta),
        r * Math.cos(phi)
      );
    }
  });

  // Build adjacency weights
  const weight = {};
  packets.forEach(p => {
    if (!p.src || !p.dst || p.src === p.dst) return;
    const k1 = `${p.src}§${p.dst}`, k2 = `${p.dst}§${p.src}`;
    weight[k1] = (weight[k1] || 0) + 1;
    weight[k2] = (weight[k2] || 0) + 1;
  });

  // Iterative force simulation
  const vel = {};
  hosts.forEach(h => { vel[h] = new THREE.Vector3(); });
  const tmp = new THREE.Vector3();

  for (let iter = 0; iter < CFG.FORCE_ITER; iter++) {
    const cool = 1 - iter / CFG.FORCE_ITER;

    // Repulsion between all pairs
    for (let i = 0; i < hosts.length; i++) {
      for (let j = i + 1; j < hosts.length; j++) {
        const a = hosts[i], b = hosts[j];
        tmp.subVectors(pos[a], pos[b]);
        const dist = Math.max(tmp.length(), 0.5);
        const force = CFG.FORCE_REPEL / (dist * dist);
        tmp.normalize().multiplyScalar(force * cool);
        vel[a].add(tmp);
        vel[b].sub(tmp);
      }
    }

    // Attraction along edges
    for (const [key, w] of Object.entries(weight)) {
      const [a, b] = key.split('§');
      if (!pos[a] || !pos[b]) continue;
      tmp.subVectors(pos[b], pos[a]);
      const dist = Math.max(tmp.length(), 0.1);
      const ideal = 5 + 1 / (w * 0.1 + 1) * 6;
      const force = (dist - ideal) * CFG.FORCE_ATTRACT * cool;
      tmp.normalize().multiplyScalar(force);
      vel[a].add(tmp);
      vel[b].sub(tmp);
    }

    // Apply velocities
    hosts.forEach(h => {
      pos[h].add(vel[h].clone().multiplyScalar(0.5));
      vel[h].multiplyScalar(0.6);
    });
  }

  // Normalise Y to near 0
  let minY = Infinity;
  hosts.forEach(h => { minY = Math.min(minY, pos[h].y); });
  hosts.forEach(h => { pos[h].y -= minY; pos[h].y *= 0.5; });
  return pos;
}

function computeLayout(hosts, packets, existingPos = {}) {
  if (layoutMode === 'ring')     return layoutRing(hosts);
  if (layoutMode === 'geo')      return layoutSubnet(hosts, packets);
  return layoutForce(hosts, packets, existingPos);
}

// ═══════════════════════════════════════════════════════════════
//  DATA LOADING
// ═══════════════════════════════════════════════════════════════
function loadData(raw) {
  clearScene();
  currentData = raw;
  totalBeadsFired = 0;

  const packets = raw.packets.slice(0, CFG.MAX_PKTS);
  if (!packets.length) return;

  // Unique hosts (exclude broadcast)
  const hostSet = new Set();
  packets.forEach(p => {
    if (p.src && p.src !== '0.0.0.0') hostSet.add(p.src);
    if (p.dst && p.dst !== '0.0.0.0') hostSet.add(p.dst);
  });
  const hosts = Array.from(hostSet);
  dashboardLabelIPs = new Set(
    hosts
      .slice()
      .sort((a, b) => hostActivityScore(b, raw.hostStats) - hostActivityScore(a, raw.hostStats))
      .slice(0, 5)
  );

  // Normalize time
  const t0 = packets[0].timestamp;
  const tN = packets[packets.length - 1].timestamp;
  captureDuration = Math.max(tN - t0, 0.001);
  packets.forEach(p => {
    p._nt = (p.timestamp - t0) / captureDuration;
  });

  // Protocols
  const protoSet = new Set(packets.map(p => p.protocol));
  protoSet.forEach(pr => { if (protoEnabled[pr] === undefined) protoEnabled[pr] = true; });
  buildProtoButtons(protoSet);

  // 3D Scene objects (only when WebGL available)
  if (scene) {
    hostPosMap = computeLayout(hosts, packets, hostPosMap);
    packets.forEach(p => {
      p._y = layoutMode === 'ring' ? p._nt * CFG.MAX_Y : hostPosMap[p.src]?.y ?? 0;
    });
    createHostNodes(hosts, raw.hostMeta || {}, raw.hostStats || {}, packets);
    syncTopologyPresentation();
    if (layoutMode === 'ring') createTimeline(t0, captureDuration);
    createConnectionLines(packets);
    createPacketArcs(packets);
    if (layoutMode === 'ring') createTimePlane();
  }

  // Stats (always update)
  updateStats(packets, hosts, protoSet);
  updatePacketLog(packets.slice(-20).reverse());
  updateInfoPanel(null);

  // Reset playback
  playbackTime = 1;
  const timeSlider = document.getElementById('time-slider');
  if (timeSlider) timeSlider.value = 1000;
  updateTimeDisplay();

  // Update ticker
  updateTicker();
  renderTabSummaries();
  renderGeoMap();
  
  renderHeartbeatChart();
  renderRivers();
  renderTLSFingerprints();
  renderAnomalies();
  
  // Populate Heartbeat IP dropdown
  const heartbeatSelect = document.getElementById('heartbeat-ip-select');
  if (heartbeatSelect && hosts.length > 0) {
    const currentVal = heartbeatTargetIP || hosts[0];
    heartbeatSelect.innerHTML = hosts.map(ip => {
      const name = currentData.hostMeta[ip] || ip;
      return `<option value="${escapeAttr(ip)}" ${ip === currentVal ? 'selected' : ''}>${escapeHTML(name)} (${escapeHTML(ip)})</option>`;
    }).join('');
    heartbeatTargetIP = heartbeatSelect.value;
    renderHeartbeatChart();
  }
}

function clearScene() {
  if (!scene) return;  // No WebGL — skip 3D cleanup
  // Dispose packet objects
  packetObjs.forEach(o => {
    disposeSceneObject(o.arc);
    o.trail.forEach(disposeSceneObject);
    disposeSceneObject(o.bead);
  });
  packetObjs = [];

  // Dispose host nodes
  hostSpheres = [];
  Object.values(hostNodeMap).forEach(n => {
    ['sphere','glow','label','ring','wireShell'].forEach(k => disposeSceneObject(n[k]));
  });
  hostNodeMap = {};

  // Dispose timeline
  timeRings.forEach(disposeSceneObject);
  timeRings = [];
  if (timePlane) {
    disposeSceneObject(timePlane.rimMesh);
    disposeSceneObject(timePlane);
    timePlane = null;
  }

  // Dispose connection lines
  connectionLines.forEach(disposeSceneObject);
  connectionLines = [];
}

function disposeSceneObject(obj) {
  if (!obj || !scene) return;
  scene.remove(obj);
  if (obj.geometry?.dispose && obj.geometry !== sharedBeadGeo) obj.geometry.dispose();
  const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
  materials.filter(Boolean).forEach(mat => {
    if (mat.map?.dispose) mat.map.dispose();
    if (mat.dispose) mat.dispose();
  });
}

function hostActivityScore(ip, stats = currentData?.hostStats || {}) {
  const s = stats?.[ip] || {};
  return (s.sent || 0) + (s.recv || 0) + ((s.bytes || 0) / 8192);
}

function syncTopologyPresentation() {
  const dashboardMode = activeView === 'dashboard';
  Object.entries(hostNodeMap).forEach(([ip, node]) => {
    if (!node.label) return;
    node.label.visible = !dashboardMode || dashboardLabelIPs.has(ip) || ip === selectedIP;
  });
}

// ═══════════════════════════════════════════════════════════════
//  HOST NODES
// ═══════════════════════════════════════════════════════════════
function createHostNodes(hosts, meta, stats, packets) {
  // Node size proportional to packet count
  const pktCount = {};
  packets.forEach(p => {
    pktCount[p.src] = (pktCount[p.src] || 0) + 1;
    pktCount[p.dst] = (pktCount[p.dst] || 0) + 1;
  });
  const maxCount = Math.max(...Object.values(pktCount), 1);

  hosts.forEach(ip => {
    const pos = hostPosMap[ip];
    if (!pos) return;

    const activity = (pktCount[ip] || 0) / maxCount;
    const nr = CFG.NODE_R * (0.7 + activity * 0.9);
    const topProto = (stats[ip] || {}).topProtocol || 'OTHER';
    const nodeColor = protoColor(topProto);

    // Core sphere
    const sg = new THREE.SphereGeometry(nr, CFG.SPHERE_SEGS, CFG.SPHERE_SEGS);
    const sm = new THREE.MeshStandardMaterial({
      color: nodeColor, emissive: nodeColor,
      emissiveIntensity: 0.6,
      roughness: 0.1, metalness: 0.9,
    });
    const sphere = new THREE.Mesh(sg, sm);
    sphere.position.copy(pos);
    sphere.userData.ip = ip;
    sphere.castShadow = true;
    scene.add(sphere);
    hostSpheres.push(sphere);

    const glowGeo = new THREE.SphereGeometry(nr * 2.6, CFG.SPHERE_SEGS, CFG.SPHERE_SEGS);
    const glowMat = new THREE.MeshBasicMaterial({
      color: nodeColor,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const glow = new THREE.Mesh(glowGeo, glowMat);
    glow.position.copy(pos);
    scene.add(glow);

    // Orbit ring (equatorial)
    const ringGeo = new THREE.TorusGeometry(nr * 1.8, 0.025, 8, 48);
    const ringMat = new THREE.MeshBasicMaterial({ color: nodeColor, transparent: true, opacity: 0.35 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.copy(pos);
    ring.rotation.x = Math.PI / 2;
    scene.add(ring);

    // Label sprite
    const name = (meta[ip] !== ip ? meta[ip] : null) || guessLabel(ip);
    const label = makeLabel(name, ip, pos);
    scene.add(label);

    // Holographic wireframe shell
    const wireGeo = new THREE.SphereGeometry(nr * 1.15, 8, 8);
    const wireMat = new THREE.MeshBasicMaterial({
      color: nodeColor,
      wireframe: true,
      transparent: true,
      opacity: 0.15,
      blending: THREE.AdditiveBlending
    });
    const wireShell = new THREE.Mesh(wireGeo, wireMat);
    wireShell.position.copy(pos);
    scene.add(wireShell);

    hostNodeMap[ip] = { sphere, glow, label, ring, wireShell };
  });
}

function guessLabel(ip) {
  const parts = ip.split('.');
  if (parts[0] === '192' && parts[1] === '168') {
    const last = parseInt(parts[3]);
    if (last === 1)  return 'Router';
    if (last < 50)   return `Srv-${last}`;
    return `Host-${last}`;
  }
  if (parts[0] === '10') return `LAN-${parts[3]}`;
  if (ip === '8.8.8.8')  return 'Google-DNS';
  if (ip === '1.1.1.1')  return 'Cloudflare';
  return ip;
}

function makeLabel(name, ip, pos) {
  const W = 320, H = 78;
  const cvs = document.createElement('canvas');
  cvs.width = W; cvs.height = H;
  const ctx = cvs.getContext('2d');
  ctx.clearRect(0, 0, W, H);

  const displayName = (name && name.length > 20) ? ip : name;
  const labelText = displayName.length > 24 ? `${displayName.slice(0, 21)}...` : displayName;

  // Background badge
  ctx.shadowColor = 'rgba(23,35,60,0.22)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.roundRect(7, 7, W - 14, H - 14, 12);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(25,118,210,0.18)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Device icon + Name
  const icon = getDeviceIcon(name || ip);
  ctx.font = '700 18px "Roboto", "Roboto Mono", sans-serif';
  ctx.fillStyle = '#17233c';
  ctx.textAlign = 'center';
  ctx.fillText(`${icon} ${labelText}`, W / 2, 32);

  // IP
  ctx.font = '600 13px "Roboto Mono", monospace';
  ctx.fillStyle = 'rgba(94,108,132,0.9)';
  ctx.fillText(name !== ip ? ip : '', W / 2, 55);

  const tex = new THREE.CanvasTexture(cvs);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sp  = new THREE.Sprite(mat);
  sp.position.set(pos.x, pos.y + 1.05, pos.z);
  sp.scale.set(4.7, 1.05, 1);
  return sp;
}

// ═══════════════════════════════════════════════════════════════
//  CONNECTION LINES (persistent edges)
// ═══════════════════════════════════════════════════════════════
function createConnectionLines(packets) {
  const edgeStats = {};

  // First pass: gather stats per edge to determine dominant protocol and volume
  packets.forEach(p => {
    const key = [p.src, p.dst].sort().join('|');
    if (!edgeStats[key]) edgeStats[key] = { count: 0, protocols: {} };
    edgeStats[key].count++;
    edgeStats[key].protocols[p.protocol] = (edgeStats[key].protocols[p.protocol] || 0) + 1;
  });

  const maxVolume = Math.max(...Object.values(edgeStats).map(e => e.count), 1);

  Object.keys(edgeStats).forEach(key => {
    const [src, dst] = key.split('|');
    const sp = hostPosMap[src], dp = hostPosMap[dst];
    if (!sp || !dp) return;

    // Find dominant protocol for this specific edge
    const edgeData = edgeStats[key];
    const topProto = Object.keys(edgeData.protocols).reduce((a, b) => edgeData.protocols[a] > edgeData.protocols[b] ? a : b);

    // Scale opacity based on volume (minimum 0.1, max 0.6)
    const edgeOpacity = 0.1 + (edgeData.count / maxVolume) * 0.5;

    const pts = [
      sp.clone(),
      new THREE.Vector3((sp.x+dp.x)/2, Math.max(sp.y,dp.y) + 1.5, (sp.z+dp.z)/2),
      dp.clone()
    ];
    const curve = new THREE.QuadraticBezierCurve3(pts[0], pts[1], pts[2]);
    const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(24));

    // Use the protocol color and Additive Blending for a glowing fiber-optic look
    const mat = new THREE.LineBasicMaterial({
      color: protoColor(topProto),
      transparent: true,
      opacity: edgeOpacity,
      blending: THREE.AdditiveBlending
    });

    const line = new THREE.Line(geo, mat);
    scene.add(line);
    connectionLines.push(line);
  });
}

// ═══════════════════════════════════════════════════════════════
//  TIMELINE (ring/space-time mode only)
// ═══════════════════════════════════════════════════════════════
function createTimeline(t0, dur) {
  const steps = 6;
  for (let i = 0; i <= steps; i++) {
    const y = (i / steps) * CFG.MAX_Y;
    const geo = new THREE.RingGeometry(CFG.RING_R - 0.03, CFG.RING_R + 0.03, 64);
    const mat = new THREE.MeshBasicMaterial({ color: 0x112233, opacity: 0.2, transparent: true, side: THREE.DoubleSide });
    const r = new THREE.Mesh(geo, mat);
    r.rotation.x = -Math.PI / 2;
    r.position.y = y;
    scene.add(r); timeRings.push(r);

    const secs = ((i / steps) * dur).toFixed(2);
    const lbl = makeTimeLabel(`+${secs}s`);
    lbl.position.set(CFG.RING_R + 1.3, y, 0);
    lbl.scale.set(2.5, 0.7, 1);
    scene.add(lbl); timeRings.push(lbl);
  }
}

function makeTimeLabel(text) {
  const cvs = document.createElement('canvas');
  cvs.width = 192; cvs.height = 48;
  const ctx = cvs.getContext('2d');
  ctx.clearRect(0, 0, 192, 48);
  ctx.font = '18px "Roboto Mono", monospace';
  ctx.fillStyle = 'rgba(80,100,160,0.85)';
  ctx.textAlign = 'left';
  ctx.fillText(text, 4, 32);
  const tex = new THREE.CanvasTexture(cvs);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  return new THREE.Sprite(mat);
}

// ═══════════════════════════════════════════════════════════════
//  TIME PLANE (ring mode)
// ═══════════════════════════════════════════════════════════════
function createTimePlane() {
  const geo = new THREE.CircleGeometry(CFG.RING_R + 2.5, 48);
  const mat = new THREE.MeshBasicMaterial({ color: 0x2244ff, transparent: true, opacity: 0.04, side: THREE.DoubleSide });
  timePlane = new THREE.Mesh(geo, mat);
  timePlane.rotation.x = -Math.PI / 2;
  timePlane.position.y = CFG.MAX_Y;
  scene.add(timePlane);

  const rimGeo = new THREE.RingGeometry(CFG.RING_R + 2.1, CFG.RING_R + 2.6, 64);
  const rimMat = new THREE.MeshBasicMaterial({ color: 0x4488ff, transparent: true, opacity: 0.35, side: THREE.DoubleSide });
  const rim = new THREE.Mesh(rimGeo, rimMat);
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = CFG.MAX_Y;
  scene.add(rim);
  timePlane.rimMesh = rim;
}

// ═══════════════════════════════════════════════════════════════
//  PACKET ARCS + BEADS WITH TRAILS
// ═══════════════════════════════════════════════════════════════
function createPacketArcs(packets) {
  packets.forEach(pkt => {
    const sp = hostPosMap[pkt.src];
    const dp = hostPosMap[pkt.dst];
    if (!sp || !dp) return;

    const col = protoColor(pkt.protocol);

    // In ring mode, use _y for arc height z-axis → time axis
    let p0, p2, ctrl;
    if (layoutMode === 'ring') {
      const y = pkt._y;
      p0   = new THREE.Vector3(sp.x, y, sp.z);
      p2   = new THREE.Vector3(dp.x, y, dp.z);
      const mid = new THREE.Vector3((sp.x+dp.x)/2, y, (sp.z+dp.z)/2);
      const od  = mid.clone(); od.y = 0;
      const ol  = od.length();
      if (ol > 0.01) od.normalize().multiplyScalar(Math.min(ol*0.6, CFG.RING_R*0.5));
      if (pkt.src === pkt.dst) {
        ctrl = new THREE.Vector3(sp.x+2, y+CFG.ARC_LIFT, sp.z+2);
      } else {
        ctrl = new THREE.Vector3(mid.x+od.x, y+CFG.ARC_LIFT, mid.z+od.z);
      }
    } else {
      p0   = sp.clone();
      p2   = dp.clone();
      const mid = new THREE.Vector3((sp.x+dp.x)/2, Math.max(sp.y,dp.y)+CFG.ARC_LIFT, (sp.z+dp.z)/2);
      ctrl = mid;
      if (pkt.src === pkt.dst) ctrl = new THREE.Vector3(sp.x+2, sp.y+CFG.ARC_LIFT, sp.z+2);
    }

    const curve  = new THREE.QuadraticBezierCurve3(p0, ctrl, p2);
    const pts    = curve.getPoints(32);
    const arcGeo = new THREE.BufferGeometry().setFromPoints(pts);
    const arcMat = new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending });
    const arc    = new THREE.Line(arcGeo, arcMat);
    arc.visible  = protoEnabled[pkt.protocol] !== false;
    scene.add(arc);

    // Main bead
    const bMat  = new THREE.MeshBasicMaterial({ color: col, blending: THREE.AdditiveBlending });
    const bead  = new THREE.Mesh(sharedBeadGeo, bMat.clone());
    bead.position.copy(p0);
    bead.visible = false;
    scene.add(bead);

    // Trail spheres
    const trail = [];
    for (let t = 0; t < CFG.TRAIL_LEN; t++) {
      const tm = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, blending: THREE.AdditiveBlending });
      const ts = new THREE.Mesh(sharedBeadGeo, tm);
      ts.position.copy(p0);
      ts.visible = false;
      ts.scale.setScalar(1 - t / CFG.TRAIL_LEN * 0.85);
      scene.add(ts);
      trail.push(ts);
    }

    packetObjs.push({
      arc, bead, trail, curve,
      pkt, progress: -1, firedAt: 0,
      trailHistory: [],      // stores past positions
    });
  });
}

// ═══════════════════════════════════════════════════════════════
//  ANIMATION LOOP
// ═══════════════════════════════════════════════════════════════
function animate() {
  animFrameId = requestAnimationFrame(animate);
  const now = performance.now();
  const dt  = Math.min((now - lastT) / 1000, 0.12);
  lastT = now;

  controls.update();

  // Advance playback
  if (isPlaying) {
    playbackTime += (dt * playbackSpeed) / captureDuration;
    if (playbackTime >= 1) {
      playbackTime = 1; isPlaying = false;
      document.getElementById('play-btn').textContent = '▶';
    }
    document.getElementById('time-slider').value = Math.round(playbackTime * 1000);
    updateTimeDisplay();
  }

  // Update time-plane (ring mode)
  if (timePlane) {
    const py = playbackTime * CFG.MAX_Y;
    timePlane.position.y = py;
    if (timePlane.rimMesh) timePlane.rimMesh.position.y = py;
  }

  // Packet visibility & bead animation
  const wallMs = performance.now();
  packetObjs.forEach(o => {
    const enabled  = protoEnabled[o.pkt.protocol] !== false;
    const pastTime = o.pkt._nt <= playbackTime;
    const vis = enabled && pastTime;
    o.arc.visible  = vis;

    if (!vis) {
      o.bead.visible = false;
      o.trail.forEach(t => { t.visible = false; });
      return;
    }

    // Fire bead when time plane crosses this packet
    if (o.progress === -1 && isPlaying) {
      o.progress = 0;
      o.firedAt  = wallMs;
      o.bead.visible = true;
      o.trailHistory = [];
      totalBeadsFired++;
      updateTicker();
    }

    // Animate bead along curve
    if (o.progress >= 0 && o.progress < 1) {
      o.progress = Math.min((wallMs - o.firedAt) / (CFG.BEAD_TIME * 1000), 1);
      const newPos = o.curve.getPoint(o.progress);
      o.bead.position.copy(newPos);

      // Trail history
      o.trailHistory.unshift(newPos.clone());
      if (o.trailHistory.length > CFG.TRAIL_LEN) o.trailHistory.pop();

      o.trail.forEach((ts, ti) => {
        if (ti < o.trailHistory.length) {
          ts.visible = true;
          ts.position.copy(o.trailHistory[ti]);
          ts.material.opacity = (1 - ti / CFG.TRAIL_LEN) * 0.55;
        } else {
          ts.visible = false;
        }
      });

      if (o.progress >= 1) {
        o.bead.visible = false;
        o.trail.forEach(t => { t.visible = false; });
        o.arc.material.opacity = 0.18;
      }
    }
  });

  // Node pulsing glow & ring spin
  const pulse = 0.07 + 0.04 * Math.sin(now * 0.0025);
  Object.entries(hostNodeMap).forEach(([ip, n]) => {
    if (n.glow) n.glow.material.opacity = ip === selectedIP ? 0.28 : pulse;
    if (n.ring) n.ring.rotation.z += 0.004;
    if (n.wireShell) n.wireShell.rotation.y -= 0.005;
    if (n.sphere && ip === selectedIP) {
      n.sphere.material.emissiveIntensity = 0.6 + 0.3 * Math.sin(now * 0.005);
    }
  });

  // Raycasting (hover)
  raycaster.setFromCamera(mouse, camera);
  const hits = raycaster.intersectObjects(hostSpheres);
  const tip  = document.getElementById('tooltip');
  if (hits.length) {
    const ip = hits[0].object.userData.ip;
    if (ip !== hoveredIP) {
      hoveredIP = ip;
      fillTooltip(ip);
      tip.style.display = 'block';
      positionTooltip(tooltipClientX, tooltipClientY);
    }
  } else {
    if (hoveredIP) { hoveredIP = null; tip.style.display = 'none'; }
  }

  // --- DYNAMIC TRON GRID ---
  if (movingGrid) {
    movingGrid.position.z = (movingGrid.position.z + (dt * 2)) % 4.16;
  }

  renderer.render(scene, camera);
}

// ═══════════════════════════════════════════════════════════════
//  RAYCASTING / INTERACTION
// ═══════════════════════════════════════════════════════════════
function onMouseMove(e) {

  const rect = renderer.domElement.getBoundingClientRect();
  mouse.x =  ((e.clientX - rect.left) / rect.width)  * 2 - 1;
  mouse.y = -((e.clientY - rect.top)  / rect.height) * 2 + 1;
  tooltipClientX = e.clientX;
  tooltipClientY = e.clientY;
  positionTooltip(e.clientX, e.clientY);
}

function positionTooltip(clientX, clientY) {
  const tip = document.getElementById('tooltip');
  if (!tip || tip.style.display === 'none') return;

  const gap = 16;
  const margin = 12;
  const rect = tip.getBoundingClientRect();
  const w = rect.width || 270;
  const h = rect.height || 130;
  const bounds = renderer?.domElement?.getBoundingClientRect?.();
  const minLeft = bounds ? Math.max(bounds.left + margin, margin) : margin;
  const maxRight = bounds ? Math.min(bounds.right - margin, window.innerWidth - margin) : window.innerWidth - margin;
  const minTop = bounds ? Math.max(bounds.top + margin, margin) : margin;
  const maxBottom = bounds ? Math.min(bounds.bottom - margin, window.innerHeight - margin) : window.innerHeight - margin;
  let x = clientX + gap;
  let y = clientY + gap;

  if (x + w > maxRight) x = clientX - w - gap;
  if (y + h > maxBottom) y = clientY - h - gap;

  x = Math.min(Math.max(minLeft, x), Math.max(minLeft, maxRight - w));
  y = Math.min(Math.max(minTop, y), Math.max(minTop, maxBottom - h));

  tip.style.left = `${x}px`;
  tip.style.top  = `${y}px`;
}

function onClick(e) {
  const rect = renderer.domElement.getBoundingClientRect();
  const m = new THREE.Vector2(
    ((e.clientX - rect.left) / rect.width)  * 2 - 1,
   -((e.clientY - rect.top)  / rect.height) * 2 + 1
  );
  raycaster.setFromCamera(m, camera);
  const hits = raycaster.intersectObjects(hostSpheres);
  selectHost(hits.length ? hits[0].object.userData.ip : null);
}

function selectHost(ip) {
  selectedIP = ip;
  Object.entries(hostNodeMap).forEach(([h, n]) => {
    const sel = h === ip;
    n.sphere.material.color.setHex(sel ? 0xffffff : protoColor(
      (currentData?.hostStats?.[h]?.topProtocol) || 'OTHER'
    ));
    n.sphere.material.emissiveIntensity = sel ? 0.6 : 0.3;
  });
  syncTopologyPresentation();
  updateInfoPanel(ip);
  const filtered = currentData
    ? currentData.packets.filter(p => p.src === ip || p.dst === ip).slice(-20).reverse()
    : [];
  document.getElementById('log-filter-label').textContent = ip ? `(${ip})` : '';
  updatePacketLog(filtered.length ? filtered : (currentData?.packets.slice(-20).reverse() || []));
  if (ip && hostPosMap[ip]) {
    const p = hostPosMap[ip];
    controls.target.lerp(new THREE.Vector3(p.x * 0.5, p.y + 2, p.z * 0.5), 0.5);
    controls.update();
  }
  // Cross-panel: sync heartbeat IP selector
  if (ip) {
    const heartbeatSelect = document.getElementById('heartbeat-ip-select');
    if (heartbeatSelect) {
      heartbeatSelect.value = ip;
      heartbeatTargetIP = ip;
    }
    applyGlobalFilter({ selectedIP: ip });
  } else {
    applyGlobalFilter({ selectedIP: null });
  }
}

// ═══════════════════════════════════════════════════════════════
//  TOOLTIP
// ═══════════════════════════════════════════════════════════════
function fillTooltip(ip) {
  if (!currentData) return;
  const pkts  = currentData.packets;
  const sent  = pkts.filter(p => p.src === ip).length;
  const recv  = pkts.filter(p => p.dst === ip).length;
  const bytes = pkts.filter(p => p.src === ip || p.dst === ip).reduce((s,p) => s+(p.length||0),0);
  const protos = {};
  pkts.filter(p => p.src === ip || p.dst === ip).forEach(p => protos[p.protocol]=(protos[p.protocol]||0)+1);
  const topP  = Object.entries(protos).sort((a,b)=>b[1]-a[1])[0];
  const name  = (currentData.hostMeta||{})[ip]||'';
  document.getElementById('tt-ip').textContent    = ip;
  document.getElementById('tt-name').textContent  = name !== ip ? name : '';
  document.getElementById('tt-sent').textContent  = sent;
  document.getElementById('tt-recv').textContent  = recv;
  document.getElementById('tt-bytes').textContent = fmtBytes(bytes);
  document.getElementById('tt-proto').textContent = topP ? topP[0] : '—';
}

// ═══════════════════════════════════════════════════════════════
//  INFO PANEL
// ═══════════════════════════════════════════════════════════════
function updateInfoPanel(ip) {
  const sec = document.getElementById('host-info-section');
  const logSec = document.getElementById('log-section');
  const canShowInspector = activeView === 'card-topology' || activeView === 'dashboard';
  if (!ip || !currentData || !canShowInspector) {
    sec.dataset.visible = 'false';
    sec.style.display = 'none';
    if (logSec && (!ip || !canShowInspector)) {
      logSec.dataset.visible = 'false';
      logSec.style.display = 'none';
    }
    return;
  }
  sec.dataset.visible = 'true';
  sec.style.display = 'block';
  logSec.dataset.visible = 'true';
  logSec.style.display = 'block';

  const pkts = currentData.packets;
  const sent = pkts.filter(p => p.src === ip).length;
  const recv = pkts.filter(p => p.dst === ip).length;
  const bytes = pkts.filter(p => p.src === ip || p.dst === ip).reduce((s,p) => s+(p.length||0),0);

  const protos = {};
  pkts.filter(p => p.src === ip || p.dst === ip).forEach(p => protos[p.protocol]=(protos[p.protocol]||0)+1);
  const topProtosArr = Object.entries(protos).sort((a,b)=>b[1]-a[1]);
  const topProto = topProtosArr[0] ? topProtosArr[0][0] : 'Unknown';

  const protoStr = topProtosArr.slice(0,3)
    .map(e=>`<span style="color:${protoHex(e[0])};font-weight:700;">${e[0]}</span><span style="font-size:0.75rem;color:var(--muted)">(${e[1]})</span>`).join(' &nbsp;');

  const name = (currentData.hostMeta||{})[ip]||ip;
  const peers = new Set();
  pkts.filter(p => p.src===ip||p.dst===ip).forEach(p=>peers.add(p.src===ip?p.dst:p.src));

  // --- INFERENCE ENGINE ---
  let role = "Endpoint Device";
  let roleColor = "var(--text)";

  if (ip.endsWith('.1') || ip.endsWith('.254')) {
    role = "Network Gateway / Router";
    roleColor = "var(--info)";
  } else if (topProto === 'DNS') {
    role = "DNS Resolver";
    roleColor = protoHex('DNS');
  } else if (sent > recv * 5 && bytes > 100000) {
    role = "Heavy Media Streamer / Sender";
    roleColor = "var(--warning)";
  } else if (recv > sent * 5) {
    role = "Data Consumer / Client";
  } else if (peers.size > 15) {
    role = "Hub / Central Node";
    roleColor = "var(--accent2)";
  }

  // Activity state
  const duration = currentData.meta?.duration || captureDuration || 1;
  const pktsPerSec = ((sent + recv) / duration).toFixed(1);
  let status = pktsPerSec > 50 ? "High Activity" : pktsPerSec < 2 ? "Idle / Standby" : "Normal Traffic";
  let statusColor = pktsPerSec > 50 ? "var(--danger)" : pktsPerSec < 2 ? "var(--muted)" : "var(--success)";

  document.getElementById('info-panel').innerHTML = `
    <div class="info-host" style="margin-bottom: 12px;">
      <div style="display:flex; justify-content:space-between; align-items:flex-start;">
        <div>
          <div class="info-host-ip">${ip}</div>
          <div class="info-host-name">${name !== ip ? name : 'Unknown Device'}</div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:0.7rem; color:var(--muted); text-transform:uppercase; letter-spacing:0.05em;">Inferred Role</div>
          <div style="font-size:0.85rem; font-weight:700; color:${roleColor};">${role}</div>
        </div>
      </div>
    </div>

    <div style="padding: 10px; background: var(--surface-3); border-radius: 8px; margin-bottom: 12px; display:flex; justify-content:space-between; align-items:center;">
       <span style="font-size:0.8rem; color:var(--text-2); font-weight:600;">Status</span>
       <span style="font-size:0.8rem; font-weight:700; padding: 2px 8px; border-radius: 12px; background: rgba(255,255,255,0.1); color:${statusColor};">${status} (${pktsPerSec} p/s)</span>
    </div>

    <div class="info-rows">
      <div class="info-row"><span class="k">Traffic Volume</span><span class="v">${fmtBytes(bytes)}</span></div>
      <div class="info-row"><span class="k">Packets (In/Out)</span><span class="v">${recv} / ${sent}</span></div>
      <div class="info-row"><span class="k">Connected Peers</span><span class="v">${peers.size}</span></div>
      <div class="info-row"><span class="k">Top Protocols</span><span class="v">${protoStr}</span></div>
    </div>`;
}

// ═══════════════════════════════════════════════════════════════
//  STATS
// ═══════════════════════════════════════════════════════════════
function updateStats(packets, hosts, protoSet) {
  document.getElementById('stat-packets').textContent = packets.length.toLocaleString();
  document.getElementById('stat-hosts').textContent   = hosts.length;
  document.getElementById('stat-dur').textContent     = captureDuration.toFixed(1);
  document.getElementById('stat-protos').textContent  = protoSet.size;

  // Topology overview strip — unique insights (not duplicated from sidebar)
  const miniTopProto = document.getElementById('topology-mini-topproto');
  const miniVolume = document.getElementById('topology-mini-volume');
  const miniSpan = document.getElementById('topology-mini-span');

  if (miniTopProto) {
    // Find top protocol by packet count
    const protoCounts = {};
    packets.forEach(p => { protoCounts[p.protocol] = (protoCounts[p.protocol] || 0) + 1; });
    const sorted = Object.entries(protoCounts).sort((a, b) => b[1] - a[1]);
    miniTopProto.textContent = sorted.length ? sorted[0][0] : '—';
  }
  if (miniVolume) {
    const totalBytes = packets.reduce((sum, p) => sum + (p.length || 0), 0);
    miniVolume.textContent = fmtBytes(totalBytes);
  }
  if (miniSpan) {
    miniSpan.textContent = captureDuration.toFixed(1) + 's';
  }
}

function updatePacketLog(pkts) {
  const tbody = document.getElementById('packet-log-body');
  const sec = document.getElementById('log-section');
  tbody.innerHTML = pkts.map(p => {
    const col = protoHex(p.protocol);
    return `<tr>
      <td style="color:${col};font-weight:600">${p.protocol}</td>
      <td>${shortIP(p.src)}</td>
      <td>${shortIP(p.dst)}</td>
      <td>${fmtBytes(p.length||0)}</td>
    </tr>`;
  }).join('');
  const canShowLog = activeView === 'card-topology' && !!selectedIP && pkts.length;
  sec.dataset.visible = canShowLog ? 'true' : 'false';
  sec.style.display = canShowLog ? 'block' : 'none';
}

function updateTicker() {
  const el = document.getElementById('packet-ticker');
  if (!currentData) { el.innerHTML = ''; return; }
  const showing = currentData.packets.slice(0, CFG.MAX_PKTS).length;
  el.innerHTML = `<div class="ticker-line">
    <span class="ticker-metric"><span class="ticker-stat">${showing.toLocaleString()}</span> packets</span>
    <span class="ticker-sep">/</span>
    <span class="ticker-metric"><span class="ticker-stat">${totalBeadsFired.toLocaleString()}</span> beads</span>
  </div>`;
  el.insertAdjacentHTML('beforeend', `<div class="ticker-source">${escapeHTML(sourceLabel())}</div>`);
}

// ═══════════════════════════════════════════════════════════════
//  UI — Protocol buttons
// ═══════════════════════════════════════════════════════════════
function buildProtoButtons(activeSet) {
  const grid   = document.getElementById('proto-grid');
  const protos = activeSet ? Array.from(activeSet) : Object.keys(PROTO_CFG);
  grid.innerHTML = protos.map(p => {
    const cfg = PROTO_CFG[p] || PROTO_CFG.OTHER;
    const on  = protoEnabled[p] !== false;
    return `<button class="proto-btn ${on?'active':''}" data-proto="${p}">
      <span class="dot" style="background:${cfg.hex};box-shadow:0 0 5px ${cfg.hex}"></span>${cfg.label||p}
    </button>`;
  }).join('');
  grid.querySelectorAll('.proto-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const pr = btn.dataset.proto;
      protoEnabled[pr] = !protoEnabled[pr];
      btn.classList.toggle('active', protoEnabled[pr]);
      applyProtoFilter();
      renderGeoMap();
    });
  });
}

function applyProtoFilter() {
  packetObjs.forEach(o => {
    const enabled = protoEnabled[o.pkt.protocol] !== false;
    o.arc.visible  = enabled;
    if (!enabled) {
      o.bead.visible = false;
      o.trail.forEach(t => { t.visible = false; });
    }
  });
}

function buildLegend() {
  document.getElementById('legend-items').innerHTML =
    Object.entries(PROTO_CFG).map(([k,v]) =>
      `<div class="leg-row">
        <div class="leg-dot" style="background:${v.hex};box-shadow:0 0 5px ${v.hex}"></div>
        ${v.label}
      </div>`
    ).join('');
}

// ═══════════════════════════════════════════════════════════════
//  UI — Event listeners
// ═══════════════════════════════════════════════════════════════
function setupUIListeners() {
  setupHybridNav();

  // Play / Pause
  document.getElementById('play-btn').addEventListener('click', () => {
    isPlaying = !isPlaying;
    document.getElementById('play-btn').textContent = isPlaying ? '⏸' : '▶';
    if (isPlaying && playbackTime >= 1) {
      playbackTime = 0;
      packetObjs.forEach(o => {
        o.progress = -1;
        o.arc.visible = false;
        o.bead.visible = false;
        o.trail.forEach(t => { t.visible = false; });
        o.arc.material.opacity = 0.5;
      });
    }
  });

  // Replay
  document.getElementById('replay-btn').addEventListener('click', () => {
    playbackTime = 0; isPlaying = true;
    document.getElementById('play-btn').textContent = '⏸';
    packetObjs.forEach(o => {
      o.progress = -1;
      o.arc.visible = false;
      o.bead.visible = false;
      o.trail.forEach(t => { t.visible = false; });
      o.arc.material.opacity = 0.5;
    });
    totalBeadsFired = 0; updateTicker();
  });

  // Speed
  document.getElementById('speed-select').addEventListener('change', e => {
    playbackSpeed = parseFloat(e.target.value);
  });

  // Slider (scrub)
  document.getElementById('time-slider').addEventListener('input', e => {
    playbackTime = parseInt(e.target.value) / 1000;
    applyProtoFilter();
    updateTimeDisplay();
  });

  // Search
  document.getElementById('search-input').addEventListener('input', e => {
    const q = e.target.value.trim().toLowerCase();
    Object.entries(hostNodeMap).forEach(([ip, n]) => {
      const match = !q || ip.toLowerCase().includes(q);
      n.sphere.material.color.setHex(match || !q
        ? protoColor((currentData?.hostStats?.[ip]?.topProtocol)||'OTHER')
        : 0x0a0f22);
      if (n.glow) n.glow.material.opacity = match && q ? 0.38 : 0.07;
    });
    if (q) {
      const found = Object.keys(hostNodeMap).find(ip => ip.includes(q));
      if (found) selectHost(found);
    }
  });

  // Reset camera
  document.getElementById('reset-btn').addEventListener('click', () => {
    camera.position.set(26, 22, 26);
    controls.target.set(0, 8, 0);
    controls.update();
    selectHost(null);
    document.getElementById('search-input').value = '';
    Object.entries(hostNodeMap).forEach(([ip,n]) => {
      n.sphere.material.color.setHex(protoColor((currentData?.hostStats?.[ip]?.topProtocol)||'OTHER'));
    });
  });

  // View-mode toggle
  document.querySelectorAll('.view-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.view-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      layoutMode = btn.dataset.mode;
      if (currentData) loadData(currentData);
    });
  });

  // PCAP file upload — try server first, fall back to client-side
  document.getElementById('file-input').addEventListener('change', async e => {
    const file = e.target.files[0];
    if (!file) return;

    showProgress(true, 'Reading file...');

    if (serverAvailable) {
      await uploadToServer(file);
    } else {
      await parseClientSide(file);
    }
    e.target.value = '';
  });

  setupCaptureControls();
  setupGeoControls();
  setupHeartbeatControls();
  setupRiverControls();
  updateSidebarForTab();

  // Global filter clear
  const clearBtn = document.getElementById('global-filter-clear');
  if (clearBtn) clearBtn.addEventListener('click', clearGlobalFilter);
}

async function uploadToServer(file) {
  try {
    showProgress(true, '📡 Uploading to Python server...', 30);
    const fd = new FormData();
    fd.append('file', file);

    const resp = await fetch(`${CFG.SERVER_URL}/api/parse`, { method: 'POST', body: fd });
    if (!resp.ok) throw new Error(`Server error: ${resp.status}`);

    showProgress(true, '⚙️ Parsing packets...', 70);
    const data = await resp.json();

    if (data.error) throw new Error(data.error);

    showProgress(true, '🎨 Building scene...', 90);
    data.meta.filename = file.name;
    document.getElementById('file-info').textContent =
      `${file.name} — ${(data.packets||[]).length} pkts via server`;

    setTimeout(() => {
      setStaticData(data);
      showProgress(false);
      showToast(`Loaded ${file.name}`, 'ok');
    }, 100);

  } catch (err) {
    console.warn('Server upload failed, falling back to client-side:', err);
    showProgress(true, '⚠️ Server unavailable, parsing locally...');
    await parseClientSide(file);
  }
}

async function parseClientSide(file) {
  const reader = new FileReader();
  reader.onload = ev => {
    try {
      showProgress(true, '⚙️ Parsing PCAP...', 60);
      const data = parsePCAP(ev.target.result);
      document.getElementById('file-info').textContent =
        `${file.name} — ${data.packets.length} pkts (client)`;
      setTimeout(() => {
        setStaticData(data);
        showProgress(false);
        showToast(`Loaded ${file.name}`, 'ok');
      }, 50);
    } catch (err) {
      showProgress(false);
      showToast('Could not parse PCAP: ' + err.message, 'error');
    }
  };
  reader.readAsArrayBuffer(file);
}

function showProgress(visible, msg = '', pct = 0) {
  const wrap = document.getElementById('upload-progress');
  const bar  = document.getElementById('upload-bar');
  const stat = document.getElementById('upload-status');
  if (!visible) {
    wrap.style.display = 'none';
    return;
  }
  wrap.style.display = 'block';
  bar.style.width = pct + '%';
  stat.textContent = msg;
}

// ═══════════════════════════════════════════════════════════════
//  HELPERS
// ═══════════════════════════════════════════════════════════════
function setupHybridNav() {
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      // Update active state on buttons
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      const targetView = btn.dataset.view;
      activeView = targetView;
      document.body.dataset.activeView = targetView;
      const mainStage = document.getElementById('main-stage');
      const allCards = mainStage.querySelectorAll('.card');

      if (targetView === 'dashboard') {
        // Dashboard Mode
        mainStage.classList.remove('layout-single');
        mainStage.classList.add('layout-dashboard');
        allCards.forEach(card => card.classList.remove('hidden'));
      } else {
        // Single View Mode
        mainStage.classList.remove('layout-dashboard');
        mainStage.classList.add('layout-single');
        allCards.forEach(card => {
          if (card.id === targetView) {
            card.classList.remove('hidden');
          } else {
            card.classList.add('hidden');
          }
        });
      }

      updateSidebarForTab(targetView);
      refreshHostInspector();
      syncTopologyPresentation();
      refreshViewPanels(targetView);

      // Trigger window resize to force ECharts/Canvas to adjust
      window.dispatchEvent(new Event('resize'));
    });
  });
  document.body.dataset.activeView = activeView;
}

function refreshViewPanels(view) {
  if (view === 'dashboard' || view === 'card-geomap') renderGeoMap();
  if (view === 'dashboard' || view === 'card-heartbeat') renderHeartbeatChart();
  if (view === 'dashboard' || view === 'card-rivers') renderRivers();
  if (view === 'card-tls') renderTLSFingerprints();
  if (view === 'card-anomalies') renderAnomalies();
}

function refreshHostInspector() {
  if (activeView === 'card-topology' && selectedIP) {
    updateInfoPanel(selectedIP);
    const filtered = currentData
      ? currentData.packets.filter(p => p.src === selectedIP || p.dst === selectedIP).slice(-20).reverse()
      : [];
    updatePacketLog(filtered);
  } else {
    updateInfoPanel(null);
  }
}

function updateSidebarForTab(view = activeView) {
  const showGeoControls = view === 'card-geomap';
  document.querySelectorAll('.sidebar-geo').forEach(el => {
    el.style.display = showGeoControls ? 'block' : 'none';
  });

  document.querySelectorAll('.sidebar-heartbeat').forEach(el => {
    el.style.display = view === 'card-heartbeat' ? 'block' : 'none';
  });

  document.querySelectorAll('.sidebar-tls').forEach(el => {
    el.style.display = view === 'card-tls' ? 'block' : 'none';
  });

  document.querySelectorAll('.sidebar-anomalies').forEach(el => {
    el.style.display = view === 'card-anomalies' ? 'block' : 'none';
  });

  const showHostInspector = view === 'card-topology' || view === 'dashboard';
  ['host-info-section', 'log-section'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.style.display = showHostInspector && el.dataset.visible === 'true' ? 'block' : 'none';
  });

  const commandBar = document.getElementById('topology-command-bar');
  if (commandBar) {
    commandBar.style.display = view === 'card-topology' ? 'flex' : 'none';
  }
}

function setupHeartbeatControls() {
  const select = document.getElementById('heartbeat-ip-select');
  if (select) {
    select.addEventListener('change', e => {
      heartbeatTargetIP = e.target.value;
      if (heartbeatOverlayMode) {
        heartbeatOverlayIPs.add(e.target.value);
        refreshOverlayChips();
      }
      renderHeartbeatChart();
    });
  }
  const overlayCheck = document.getElementById('heartbeat-overlay-check');
  if (overlayCheck) {
    overlayCheck.addEventListener('change', e => {
      heartbeatOverlayMode = e.target.checked;
      const chipsEl = document.getElementById('heartbeat-overlay-chips');
      if (chipsEl) chipsEl.style.display = heartbeatOverlayMode ? 'flex' : 'none';
      if (heartbeatOverlayMode && heartbeatTargetIP) {
        heartbeatOverlayIPs.add(heartbeatTargetIP);
      }
      refreshOverlayChips();
      renderHeartbeatChart();
    });
  }
}

const OVERLAY_COLORS = ['#00dcff','#ff9500','#aa44ff','#00ff99','#ff44cc','#44ffcc','#ff8844','#88ff44','#ff4455','#44aaff'];

function refreshOverlayChips() {
  const chipsEl = document.getElementById('heartbeat-overlay-chips');
  if (!chipsEl || !currentData) return;
  const hosts = Object.keys(currentData.hostStats || {});
  chipsEl.innerHTML = hosts.map((ip, i) => {
    const name = currentData.hostMeta?.[ip] || ip;
    const icon = getDeviceIcon(name);
    const active = heartbeatOverlayIPs.has(ip);
    const color = OVERLAY_COLORS[i % OVERLAY_COLORS.length];
    return `<span class="overlay-chip ${active ? 'active' : ''}" data-ip="${escapeAttr(ip)}">
      <span class="chip-dot" style="background:${color};"></span>
      ${icon} ${escapeHTML(name.length > 12 ? name.slice(0, 12) + '…' : name)}
    </span>`;
  }).join('');
  chipsEl.querySelectorAll('.overlay-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      const ip = chip.dataset.ip;
      if (heartbeatOverlayIPs.has(ip)) {
        heartbeatOverlayIPs.delete(ip);
      } else {
        heartbeatOverlayIPs.add(ip);
      }
      refreshOverlayChips();
      renderHeartbeatChart();
    });
  });
}

function renderHeartbeatChart() {
  if (typeof echarts === 'undefined') return;
  const container = document.getElementById('heartbeat-chart');
  if (!container) return;
  const compactDashboard = activeView === 'dashboard';
  
  if (!heartbeatChart) {
    heartbeatChart = echarts.init(container);
    window.addEventListener('resize', () => heartbeatChart.resize());
    setupHeartbeatTimeBrush();
  }

  if (!currentData || !currentData.packets) {
    heartbeatChart.clear();
    return;
  }

  // Determine which IPs to show
  const targetIPs = heartbeatOverlayMode && heartbeatOverlayIPs.size > 0
    ? Array.from(heartbeatOverlayIPs)
    : heartbeatTargetIP ? [heartbeatTargetIP] : [];

  if (!targetIPs.length) { heartbeatChart.clear(); return; }

  const packets = currentData.packets;
  const t0 = packets[0].timestamp;
  const tN = packets[packets.length - 1].timestamp;
  const dur = Math.max(tN - t0, 1);
  
  // Create 100ms or 500ms buckets depending on capture duration
  const bucketSize = dur > 600 ? 1.0 : dur > 60 ? 0.5 : 0.1;
  const buckets = Math.ceil(dur / bucketSize) + 1;

  const hosts = Object.keys(currentData.hostStats || {});
  const series = targetIPs.map((ip, idx) => {
    const counts = new Float32Array(buckets);
    packets.forEach(p => {
      if (p.src === ip || p.dst === ip) {
        if (protoEnabled[p.protocol] !== false) {
          const i = Math.floor((p.timestamp - t0) / bucketSize);
          if (i >= 0 && i < buckets) counts[i]++;
        }
      }
    });
    const data = [];
    for (let i = 0; i < buckets; i++) {
      data.push([+(i * bucketSize).toFixed(2), counts[i]]);
    }
    const hostIdx = hosts.indexOf(ip);
    const color = OVERLAY_COLORS[(hostIdx >= 0 ? hostIdx : idx) % OVERLAY_COLORS.length];
    const name = currentData.hostMeta?.[ip] || ip;
    const icon = getDeviceIcon(name);
    return {
      name: `${icon} ${name}`,
      type: 'line',
      smooth: false,
      symbol: 'none',
      sampling: 'lttb',
      itemStyle: { color },
      areaStyle: targetIPs.length === 1 ? {
        color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
          { offset: 0, color: color.replace(')', ',0.5)').replace('rgb', 'rgba').replace('#', '') ? `${color}99` : 'rgba(0,220,255,0.5)' },
          { offset: 1, color: 'rgba(0,0,0,0)' }
        ])
      } : { opacity: 0.08 },
      data: data
    };
  });

  const option = {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis', axisPointer: { type: 'cross' } },
    legend: targetIPs.length > 1 ? {
      data: series.map(s => s.name),
      textStyle: { color: '#9CA3AF', fontSize: compactDashboard ? 10 : 13, fontFamily: 'Inter, sans-serif' },
      top: 5,
      type: 'scroll',
    } : undefined,
    grid: {
      left: compactDashboard ? '1%' : '3%',
      right: compactDashboard ? '3%' : '4%',
      bottom: compactDashboard ? '4%' : 72,
      top: targetIPs.length > 1 ? (compactDashboard ? '16%' : '12%') : (compactDashboard ? '4%' : '5%'),
      containLabel: true
    },
    xAxis: {
      type: 'value',
      name: compactDashboard ? '' : 'Time (s)',
      nameLocation: 'middle',
      nameGap: compactDashboard ? 30 : 42,
      nameTextStyle: { color: '#9CA3AF', fontSize: 13 },
      axisLabel: { color: '#9CA3AF', fontSize: compactDashboard ? 10 : 12 },
      axisLine: { lineStyle: { color: '#374151' } },
      min: 0,
      max: +dur.toFixed(2),
      splitLine: { show: false }
    },
    yAxis: {
      type: 'value',
      name: compactDashboard ? '' : 'Packets / sec',
      nameTextStyle: { color: '#9CA3AF', fontSize: 13 },
      axisLabel: { color: '#9CA3AF', fontSize: compactDashboard ? 10 : 12 },
      axisLine: { show: false },
      splitLine: { lineStyle: { color: '#1F2937', type: 'dashed' } }
    },
    dataZoom: compactDashboard
      ? [{ type: 'inside' }]
      : [
        {
          type: 'slider',
          show: true,
          bottom: 16,
          height: 24,
          textStyle: { color: '#9CA3AF', fontSize: 12 },
          borderColor: '#374151',
          backgroundColor: '#111827',
          dataBackground: {
            lineStyle: { color: '#64748B' },
            areaStyle: { color: 'rgba(99,102,241,0.16)' }
          },
          selectedDataBackground: {
            lineStyle: { color: '#67E8F9' },
            areaStyle: { color: 'rgba(6,182,212,0.26)' }
          },
          fillerColor: 'rgba(6,182,212,0.16)',
          handleStyle: { color: '#67E8F9', borderColor: '#0F172A' },
          moveHandleStyle: { color: '#67E8F9' },
          emphasis: { handleStyle: { color: '#22D3EE' } }
        },
        { type: 'inside' }
      ],
    series: series
  };
  
  heartbeatChart.setOption(option, true);
}

function renderTLSFingerprints() {
  const tbody = document.getElementById('tls-fingerprint-body');
  if (!tbody || typeof echarts === 'undefined') return;

  const chartContainer = document.getElementById('tls-radar-chart');
  if (!tlsRadarChart && chartContainer) {
    tlsRadarChart = echarts.init(chartContainer);
    window.addEventListener('resize', () => tlsRadarChart.resize());
  }

  const packets = currentData?.packets || [];
  const handshakes = [];

  packets.forEach(p => {
    if (p.protocol === 'HTTPS' || p.protocol === 'HTTP' || p.protocol === 'TCP') {
      if (p.tcpFlags !== undefined && (p.tcpFlags & 0x02) !== 0 && (p.tcpFlags & 0x10) === 0) {
        handshakes.push(p);
      }
    }
  });

  if (handshakes.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" style="padding: 10px; color: var(--dim);">No TCP SYN handshakes found in capture.</td></tr>`;
    if (tlsRadarChart) tlsRadarChart.clear();
    updateTLSContext(0, 0, 0, []);
    return;
  }

  const uniqueFps = new Map();
  handshakes.forEach(p => {
    const fpStr = `${p.tcpWin}:${p.ipTtl}:${p.length}`;
    if (!uniqueFps.has(fpStr)) uniqueFps.set(fpStr, p);
  });

  const uniqueArr = Array.from(uniqueFps.values());

  const rows = uniqueArr.map((p, i) => {
    const timeStr = new Date(p.timestamp * 1000).toISOString().split('T')[1].replace('Z', '');
    const fpStr = `${p.tcpWin}:${p.ipTtl}:${p.length}`;
    return `
      <tr class="fp-row" data-idx="${i}">
        <td style="color: var(--muted);">${escapeHTML(timeStr)}</td>
        <td style="color: var(--primary); font-weight: 600;">${escapeHTML(p.src)}</td>
        <td style="color: var(--text);">${escapeHTML(p.dst)}</td>
        <td style="font-weight: 700; color: var(--accent2);">${escapeHTML(fpStr)}</td>
      </tr>
    `;
  });

  tbody.innerHTML = rows.join('');

  selectedFingerprints.clear();

  // Add click listeners to rows
  tbody.querySelectorAll('.fp-row').forEach(row => {
    row.addEventListener('click', () => {
      const idx = parseInt(row.dataset.idx, 10);
      if (selectedFingerprints.has(idx)) {
        selectedFingerprints.delete(idx);
        row.classList.remove('selected-fp');
      } else {
        selectedFingerprints.add(idx);
        row.classList.add('selected-fp');
      }
      updateRadarChart(uniqueArr);
      updateTLSContext(handshakes.length, uniqueArr.length, selectedFingerprints.size, uniqueArr);
    });
  });

  // Render the first one by default if exists
  if (uniqueArr.length > 0) {
    selectedFingerprints.add(0);
    const firstRow = tbody.querySelector('.fp-row');
    if (firstRow) firstRow.classList.add('selected-fp');
    updateRadarChart(uniqueArr);
    updateTLSContext(handshakes.length, uniqueArr.length, selectedFingerprints.size, uniqueArr);
  }

  setTimeout(() => tlsRadarChart?.resize(), 80);
}

function updateTLSContext(handshakeCount = 0, signatureCount = 0, selectedCount = 0, uniqueArr = []) {
  const handshakesEl = document.getElementById('tls-side-handshakes');
  const signaturesEl = document.getElementById('tls-side-signatures');
  const selectedEl = document.getElementById('tls-side-selected');
  const noteEl = document.getElementById('tls-side-note');

  if (handshakesEl) handshakesEl.textContent = handshakeCount.toLocaleString();
  if (signaturesEl) signaturesEl.textContent = signatureCount.toLocaleString();
  if (selectedEl) selectedEl.textContent = selectedCount.toLocaleString();
  if (!noteEl) return;

  if (handshakeCount === 0) {
    noteEl.textContent = 'No TCP SYN handshakes were found in this capture, so no handshake fingerprints can be compared yet.';
    return;
  }

  if (selectedCount === 0) {
    noteEl.textContent = 'Select one or more signatures to compare TCP window size, initial TTL, and SYN packet length.';
    return;
  }

  const selectedProfiles = Array.from(selectedFingerprints)
    .map(idx => uniqueArr[idx])
    .filter(Boolean);

  if (selectedProfiles.length === 1) {
    const p = selectedProfiles[0];
    noteEl.textContent = `${p.src} to ${p.dst}: window ${p.tcpWin}, TTL ${p.ipTtl}, SYN length ${p.length}.`;
    return;
  }

  const topSources = selectedProfiles.slice(0, 3).map(p => p.src).join(', ');
  noteEl.textContent = `${selectedProfiles.length} signatures selected for radar comparison. Sources in view: ${topSources}${selectedProfiles.length > 3 ? ', ...' : ''}.`;
}

function updateRadarChart(uniqueArr) {
  if (!tlsRadarChart) return;
  
  if (selectedFingerprints.size === 0) {
    tlsRadarChart.clear();
    return;
  }

  const colors = ['#4F46E5', '#7C3AED', '#0EA5E9', '#10B981', '#F59E0B'];
  const areaColors = ['rgba(79,70,229,0.32)', 'rgba(124,58,237,0.32)', 'rgba(14,165,233,0.32)', 'rgba(16,185,129,0.32)', 'rgba(245,158,11,0.32)'];

  const seriesData = Array.from(selectedFingerprints).map((idx, i) => {
    const p = uniqueArr[idx];
    const fpStr = `${p.tcpWin}:${p.ipTtl}:${p.length}`;
    const color = colors[i % colors.length];
    const areaColor = areaColors[i % areaColors.length];
    
    return {
      value: [p.tcpWin, p.ipTtl, p.length],
      name: `${p.src} (${fpStr})`,
      areaStyle: { color: areaColor },
      lineStyle: { color: color, width: 2 },
      itemStyle: { color: color }
    };
  });

  const option = {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'item' },
    legend: {
      data: seriesData.map(d => d.name),
      bottom: 4,
      textStyle: { color: '#9CA3AF', fontSize: 12, fontFamily: 'Inter, sans-serif' },
      type: 'scroll'
    },
    radar: {
      indicator: [
        { name: 'TCP Window (Max 65k)', max: 65535 },
        { name: 'IP TTL (Max 255)', max: 255 },
        { name: 'Pkt Len (Max 1500)', max: 1500 }
      ],
      shape: 'polygon',
      center: ['50%', '52%'],
      radius: '50%',
      axisLabel: { show: false },
      name: { textStyle: { color: '#E2E8F0', fontSize: 12, fontWeight: 600 } },
      splitArea: { areaStyle: { color: ['rgba(79,70,229,0.025)', 'rgba(79,70,229,0.05)', 'rgba(79,70,229,0.07)', 'rgba(79,70,229,0.09)'] } },
      axisLine: { lineStyle: { color: '#374151' } },
      splitLine: { lineStyle: { color: '#1F2937' } }
    },
    series: [{
      name: 'Fingerprints',
      type: 'radar',
      data: seriesData
    }]
  };
  tlsRadarChart.setOption(option, true);
}




function renderTabSummaries() {
  const packets = currentData?.packets || [];
  const hosts = Object.keys(currentData?.hostStats || {});
  const publicPackets = packets.filter(p => isPublicIP(p.dst) || isPublicIP(p.src));
  const totalBytes = packets.reduce((sum, p) => sum + Number(p.length || 0), 0);
  const protocols = Object.keys(currentData?.protocolCounts || {});
  const topProtocol = protocols.sort((a, b) =>
    (currentData.protocolCounts[b] || 0) - (currentData.protocolCounts[a] || 0)
  )[0] || 'None';
  const uniquePorts = new Set(packets.flatMap(p => [p.sport, p.dport].filter(Boolean)));
  const externalHosts = new Set(packets.flatMap(p => [p.src, p.dst].filter(isPublicIP)));
  const geoHosts = getGeoTaggedHosts();
  const heartbeatPeak = getHeartbeatPeakRate(packets, hosts);

  fillInsightGrid('geo-summary', [
    ['External IPs', externalHosts.size],
    ['Geo tagged', geoHosts.length],
    ['Internet packets', publicPackets.length],
    ['Next build', 'World arcs'],
  ]);
  fillInsightGrid('heartbeat-summary', [
    ['Devices', hosts.length],
    ['Packets', packets.length],
    ['Duration', `${captureDuration.toFixed(1)}s`],
    ['Peak rate', `${heartbeatPeak}/s`],
  ]);
  fillInsightGrid('anomaly-summary', [
    ['Hosts', hosts.length],
    ['Foreign IPs', externalHosts.size],
    ['Ports seen', uniquePorts.size],
    ['Next build', 'Alert feed'],
  ]);
}

function getGeoTaggedHosts() {
  return Object.keys(currentData?.geo || {}).filter(ip => isPublicIP(ip));
}

function getHeartbeatPeakRate(packets, hosts) {
  if (!packets.length || !hosts.length) return 0;
  const t0 = packets[0].timestamp;
  const hostSet = new Set(hosts);
  const bucketsByHost = new Map();
  packets.forEach(pkt => {
    [pkt.src, pkt.dst].forEach(ip => {
      if (!ip || !hostSet.has(ip)) return;
      const bucket = Math.floor((pkt.timestamp - t0));
      const key = `${ip}|${bucket}`;
      bucketsByHost.set(key, (bucketsByHost.get(key) || 0) + 1);
    });
  });
  return Math.max(0, ...bucketsByHost.values());
}

function fillInsightGrid(id, items) {
  const el = document.getElementById(id);
  if (!el) return;
  el.innerHTML = items.map(([label, value]) => `
    <div class="insight-stat">
      <div class="insight-value">${escapeHTML(value)}</div>
      <div class="insight-label">${escapeHTML(label)}</div>
    </div>
  `).join('');
}

function isPublicIP(ip) {
  if (!ip || typeof ip !== 'string') return false;
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some(n => Number.isNaN(n))) return false;
  if (parts[0] === 10 || parts[0] === 127 || parts[0] === 0) return false;
  if (parts[0] === 192 && parts[1] === 168) return false;
  if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return false;
  if (parts[0] === 169 && parts[1] === 254) return false;
  if (parts[0] >= 224) return false;
  return true;
}

function setupGeoControls() {
  document.getElementById('geo-country-select').addEventListener('change', e => {
    geoCountryFilter = e.target.value;
    renderGeoMap();
  });
  const citySelect = document.getElementById('geo-city-select');
  if (citySelect) {
    citySelect.addEventListener('change', e => {
      geoCityFilter = e.target.value;
      renderGeoMap();
    });
  }
  const minSlider = document.getElementById('geo-min-packets');
  if (minSlider) {
    minSlider.addEventListener('input', e => {
      geoMinPackets = parseInt(e.target.value, 10) || 0;
      const valSpan = document.getElementById('geo-min-packets-val');
      if (valSpan) valSpan.textContent = geoMinPackets;
      renderGeoMap();
    });
  }
  document.getElementById('geo-ip-search').addEventListener('input', e => {
    geoSearchFilter = e.target.value.trim().toLowerCase();
    renderGeoMap();
  });
  document.getElementById('geo-clear-btn').addEventListener('click', () => {
    geoCountryFilter = '';
    geoCityFilter = '';
    geoSearchFilter = '';
    geoMinPackets = 0;
    document.getElementById('geo-country-select').value = '';
    if (citySelect) citySelect.value = '';
    document.getElementById('geo-ip-search').value = '';
    if (minSlider) { minSlider.value = 0; document.getElementById('geo-min-packets-val').textContent = '0'; }
    renderGeoMap();
  });
}

function geoForIP(ip) {
  if (!ip) return null;
  if (!isPublicIP(ip)) return HOME_GEO;
  return currentData?.geo?.[ip] || GEO_FALLBACK[ip] || null;
}

function buildGeoFlows() {
  const packets = currentData?.packets || [];
  const flows = new Map();

  packets.forEach(pkt => {
    if (protoEnabled[pkt.protocol] === false) return;
    const sg = geoForIP(pkt.src);
    const dg = geoForIP(pkt.dst);
    if (!sg || !dg) return;
    if (sg === HOME_GEO && dg === HOME_GEO) return;

    const countryText = `${sg.country || ''} ${dg.country || ''}`.toLowerCase();
    const endpointText = `${pkt.src} ${pkt.dst} ${countryText}`.toLowerCase();
    const external = isPublicIP(pkt.src) ? pkt.src : isPublicIP(pkt.dst) ? pkt.dst : '';
    const externalGeo = currentData?.geo?.[external] || GEO_FALLBACK[external] || null;
    const country = externalGeo?.country || (sg !== HOME_GEO ? sg.country : dg.country) || 'Unknown';
    const city = externalGeo?.city || (sg !== HOME_GEO ? sg.city : dg.city) || '';
    if (geoCountryFilter && country !== geoCountryFilter) return;
    if (geoCityFilter && city !== geoCityFilter) return;
    if (geoSearchFilter && !endpointText.includes(geoSearchFilter)) return;

    const key = `${pkt.src}|${pkt.dst}|${pkt.protocol}`;
    if (!flows.has(key)) {
      flows.set(key, { src: pkt.src, dst: pkt.dst, protocol: pkt.protocol, sg, dg, country, city, count: 0, bytes: 0 });
    }
    const flow = flows.get(key);
    flow.count += 1;
    flow.bytes += Number(pkt.length || 0);
  });

  return Array.from(flows.values())
    .filter(f => f.count >= geoMinPackets)
    .sort((a, b) => b.count - a.count).slice(0, 90);
}

function renderGeoMap() {
  const mapEl = document.getElementById('geo-map');
  if (!mapEl || typeof L === 'undefined') {
    const health = document.getElementById('geo-health');
    if (health) health.textContent = 'Leaflet map library not loaded';
    return;
  }

  ensureLeafletMap();
  const flows = buildGeoFlows();
  const geo = currentData?.geo || {};
  const countries = Array.from(new Set([
    ...Object.values(geo).map(g => g.country).filter(Boolean),
    ...Object.values(GEO_FALLBACK).map(g => g.country).filter(Boolean),
  ])).sort();
  const countrySelect = document.getElementById('geo-country-select');
  if (countrySelect) {
    const selected = countrySelect.value;
    countrySelect.innerHTML = '<option value="">All countries</option>' +
      countries.map(c => `<option value="${escapeAttr(c)}">${escapeHTML(c)}</option>`).join('');
    countrySelect.value = countries.includes(selected) ? selected : '';
  }

  const cities = Array.from(new Set([
    ...Object.values(geo).map(g => g.city).filter(Boolean),
    ...Object.values(GEO_FALLBACK).map(g => g.city).filter(Boolean),
  ])).sort();
  const citySelect = document.getElementById('geo-city-select');
  if (citySelect) {
    const selected = citySelect.value;
    citySelect.innerHTML = '<option value="">All cities</option>' +
      cities.map(c => `<option value="${escapeAttr(c)}">${escapeHTML(c)}</option>`).join('');
    citySelect.value = cities.includes(selected) ? selected : '';
  }

  geoLayers.clearLayers();
  const maxCount = Math.max(...flows.map(f => f.count), 1);
  const points = new Map();
  flows.forEach(f => {
    [[f.src, f.sg], [f.dst, f.dg]].forEach(([ip, g]) => {
      const key = g === HOME_GEO ? 'LOCAL_NETWORK' : ip;
      const existing = points.get(key) || { ip: key, geo: g, count: 0, protocols: new Set() };
      existing.count += f.count;
      existing.protocols.add(f.protocol);
      points.set(key, existing);
    });
  });

  renderLeafletFlows(flows, maxCount);
  renderCountryHoverZones(flows);
  renderLeafletPoints(Array.from(points.values()));

  const tagged = getGeoTaggedHosts().length;
  const health = document.getElementById('geo-health');
  if (health) {
    health.textContent = tagged
      ? `${tagged} GeoLite hosts tagged - ${flows.length} visible flows`
      : 'No GeoLite tags yet - showing known public IP fallbacks';
  }
  renderTabSummaries();
  renderGeoFlowList(flows.slice(0, 10));
  setTimeout(() => geoMap?.invalidateSize(), 60);
  setTimeout(addGeoCountryClickHandlers, 100);
}

function ensureLeafletMap() {
  if (geoMap) return;
  geoMap = L.map('geo-map', {
    worldCopyJump: true,
    zoomControl: true,
    attributionControl: true,
  }).setView([22, 12], 2);

  L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
  }).addTo(geoMap);

  geoLayers = L.layerGroup().addTo(geoMap);
}

function renderLeafletFlows(flows, maxCount) {
  const hostMeta = currentData?.hostMeta || {};
  flows.forEach(flow => {
    const latlngs = buildGreatCircle([flow.sg.lat, flow.sg.lon], [flow.dg.lat, flow.dg.lon]);
    const weight = 0.8 + (flow.count / maxCount) * 1.9;
    const srcName = hostMeta[flow.src] || flow.src;
    const dstName = hostMeta[flow.dst] || flow.dst;
    const line = L.polyline(latlngs, {
      color: geoProtocolColor(flow.protocol),
      weight: weight + 1,
      opacity: 0.62,
      interactive: true,
      className: 'leaflet-geo-flow',
    })
      .bindTooltip(`
        <strong>${escapeHTML(flow.protocol)} flow</strong>
        <span class="muted">${escapeHTML(srcName)} -> ${escapeHTML(dstName)}</span>
        <span class="muted">${escapeHTML(flow.country)} · ${flow.count} packets</span>
      `, {
        sticky: true,
        direction: 'top',
        className: 'leaflet-geo-tooltip',
      })
      .bindPopup(`
        <strong style="color:${geoProtocolColor(flow.protocol)}">${escapeHTML(flow.protocol)} Flow</strong><br>
        <span style="color:#64748b">From:</span> ${escapeHTML(srcName)}<br>
        <span style="color:#64748b">To:</span> ${escapeHTML(dstName)}<br>
        <hr style="border:0;border-top:1px solid #e2e8f0;margin:6px 0">
        ${flow.count} packets / ${fmtBytes(flow.bytes)}
      `)
      .addTo(geoLayers);
    bindGeoHover(line);
  });
}

function bindGeoHover(layer) {
  layer.on('mouseover', () => layer.openTooltip());
  layer.on('mousemove', () => layer.openTooltip());
  layer.on('mouseout', () => layer.closeTooltip());
}

function renderCountryHoverZones(flows) {
  const countries = new Map();
  flows.forEach(flow => {
    const endpoints = [
      { ip: flow.src, geo: flow.sg },
      { ip: flow.dst, geo: flow.dg },
    ];
    endpoints.forEach(({ ip, geo }) => {
      if (!geo || geo === HOME_GEO || !isPublicIP(ip)) return;
      const country = geo.country || 'Unknown';
      const existing = countries.get(country) || {
        country,
        latSum: 0,
        lonSum: 0,
        weight: 0,
        packets: 0,
        protocols: new Set(),
      };
      const weight = Math.max(flow.count, 1);
      existing.latSum += geo.lat * weight;
      existing.lonSum += geo.lon * weight;
      existing.weight += weight;
      existing.packets += flow.count;
      existing.protocols.add(flow.protocol);
      countries.set(country, existing);
    });
  });

  countries.forEach(country => {
    const latlng = [country.latSum / country.weight, country.lonSum / country.weight];
    const radius = Math.min(24, 12 + Math.sqrt(country.packets) * 0.45);
    const zone = L.circleMarker(latlng, {
      radius,
      stroke: false,
      fillColor: '#0F172A',
      fillOpacity: 0.01,
      opacity: 0,
      interactive: true,
      className: 'leaflet-geo-hover-zone',
    })
      .bindTooltip(`
        <strong>${escapeHTML(country.country)}</strong>
        <span class="muted">${country.packets} packets · ${escapeHTML(Array.from(country.protocols).join(', '))}</span>
      `, {
        sticky: true,
        direction: 'top',
        className: 'leaflet-geo-tooltip',
      })
      .addTo(geoLayers);
    zone._geoCountry = country.country;
    bindGeoHover(zone);
  });
}

function renderLeafletPoints(points) {
  const bounds = [];
  const hostMeta = currentData?.hostMeta || {};
  points.forEach(point => {
    const isHome = point.ip === 'LOCAL_NETWORK';
    const proto = Array.from(point.protocols)[0] || 'OTHER';
    const color = isHome ? '#2f8f5b' : geoProtocolColor(proto);
    const radius = Math.min(8, 2.8 + Math.sqrt(point.count) * 0.42);
    const latlng = [point.geo.lat, point.geo.lon];
    bounds.push(latlng);
    const hostName = isHome ? 'Home / LAN' : (hostMeta[point.ip] || point.ip);
    const icon = getDeviceIcon(hostName);
    const country = point.geo.country || '';
    const city = point.geo.city || '';
    const tooltipTitle = isHome ? 'Local network' : `${city ? `${city}, ` : ''}${country || 'Unknown location'}`;
    const tooltipHTML = `
      <strong>${icon} ${escapeHTML(tooltipTitle)}</strong>
      <span class="muted">${escapeHTML(hostName)}</span>
      <span class="muted">${point.count} packets · ${escapeHTML(Array.from(point.protocols).join(', '))}</span>
    `;
    const hitArea = L.circleMarker(latlng, {
      radius: Math.max(14, radius + 8),
      stroke: false,
      fillColor: '#0F172A',
      fillOpacity: 0.01,
      opacity: 0,
      interactive: true,
      className: 'leaflet-geo-hit-area',
    })
      .bindTooltip(tooltipHTML, {
        sticky: true,
        direction: 'top',
        className: 'leaflet-geo-tooltip',
      })
      .addTo(geoLayers);
    hitArea._geoCountry = country;
    hitArea._geoIP = point.ip;
    bindGeoHover(hitArea);

    const marker = L.circleMarker(latlng, {
      radius: Math.max(radius, 5.5),
      color: isHome ? '#065F46' : '#0F172A',
      weight: 1.4,
      fillColor: color,
      fillOpacity: 0.82,
      opacity: 0.9,
      className: isHome ? 'leaflet-geo-home' : 'leaflet-geo-point',
    })
      .bindTooltip(tooltipHTML, {
        sticky: true,
        direction: 'top',
        className: 'leaflet-geo-tooltip',
      })
      .bindPopup(`
        <strong>${icon} ${escapeHTML(hostName)}</strong><br>
        ${!isHome && point.ip !== hostName ? `<span style="color:#64748b">${escapeHTML(point.ip)}</span><br>` : ''}
        ${escapeHTML(point.geo.city || '')} ${escapeHTML(country)}<br>
        <hr style="border:0;border-top:1px solid #e2e8f0;margin:6px 0">
        ${point.count} packets seen
      `)
      .addTo(geoLayers);
    // Store country for robust click handler
    marker._geoCountry = country;
    marker._geoIP = point.ip;
    bindGeoHover(marker);
    marker.bringToFront();
  });

  // Removed fitBounds to ensure the map stays globally zoomed out initially
}

function buildGreatCircle(start, end) {
  const [lat1, lon1] = start;
  const [lat2, lon2] = end;
  const points = [];
  const steps = 32;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const lat = lat1 + (lat2 - lat1) * t + Math.sin(Math.PI * t) * 8;
    const lon = lon1 + (lon2 - lon1) * t;
    points.push([lat, lon]);
  }
  return points;
}

function geoProtocolColor(protocol) {
  return protoHex(protocol);
}

function renderGeoFlowList(flows) {
  const list = document.getElementById('geo-flow-list');
  if (!list) return;
  if (!flows.length) {
    list.innerHTML = '<div class="geo-flow-row"><span></span><span class="geo-flow-path">No geolocated public flows for current filters</span><span></span></div>';
    return;
  }
  list.innerHTML = flows.map(flow => `
    <div class="geo-flow-row">
      <span class="geo-flow-proto" style="color:${protoHex(flow.protocol)}">${escapeHTML(flow.protocol)}</span>
      <span class="geo-flow-path">${escapeHTML(shortIP(flow.src))} -> ${escapeHTML(shortIP(flow.dst))} / ${escapeHTML(flow.country)}</span>
      <span class="geo-flow-count">${flow.count}</span>
    </div>
  `).join('');
}

function setupCaptureControls() {
  const modal = document.getElementById('capture-modal');
  const ifaceSelect = document.getElementById('iface-select');

  document.getElementById('capture-open-btn').addEventListener('click', () => {
    if (liveMode !== 'idle') return;
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    loadCaptureInterfaces();
    setTimeout(() => ifaceSelect.focus(), 30);
  });

  document.getElementById('capture-close-btn').addEventListener('click', closeCaptureModal);
  modal.addEventListener('click', e => {
    if (e.target === modal) closeCaptureModal();
  });

  document.getElementById('confirm-capture-btn').addEventListener('click', () => {
    const iface = ifaceSelect.value || 'Wi-Fi';
    closeCaptureModal();
    startLiveCapture(iface);
  });

  document.getElementById('simulate-live-btn').addEventListener('click', () => {
    const iface = ifaceSelect.value || 'simulation';
    closeCaptureModal();
    startLiveSimulation(iface);
  });

  document.getElementById('capture-stop-btn').addEventListener('click', stopLiveCapture);
}

async function loadCaptureInterfaces() {
  const select = document.getElementById('iface-select');
  if (select.dataset.loaded === 'true') return;

  try {
    const resp = await fetch(`${CFG.SERVER_URL}/api/interfaces`, { signal: AbortSignal.timeout(1200) });
    if (!resp.ok) throw new Error('No interface API');
    const data = await resp.json();
    const interfaces = Array.isArray(data.interfaces) ? data.interfaces : [];
    if (!interfaces.length) return;

    const current = select.value;
    select.innerHTML = interfaces.map(iface => {
      const label = iface.label || iface.name;
      return `<option value="${escapeAttr(iface.name)}">${escapeHTML(label)}</option>`;
    }).join('');
    if (interfaces.some(iface => iface.name === current)) select.value = current;
    select.dataset.loaded = 'true';
  } catch (_) {
    select.dataset.loaded = 'fallback';
  }
}

function closeCaptureModal() {
  const modal = document.getElementById('capture-modal');
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
}

function startLiveCapture(iface) {
  stopLiveCapture();
  const wsUrl = `${CFG.SERVER_URL.replace('http', 'ws')}/ws/live?mode=capture&iface=${encodeURIComponent(iface)}`;
  liveSource = 'checking';
  setCaptureState('connecting', `Connecting to ${iface}... auto-sim fallback armed`);

  try {
    liveSocket = new WebSocket(wsUrl);
  } catch (err) {
    fallbackToSimulation(iface, err.message);
    return;
  }

  liveFallbackTimer = setTimeout(() => {
    if (liveMode === 'connecting') {
      fallbackToSimulation(iface, 'No live backend response');
    }
  }, 1800);

  liveSocket.onopen = () => {
    clearLiveFallback();
    livePacketCount = 0;
    liveSource = 'websocket';
    setCaptureState('capture', `Recording on ${iface}`);
    showToast(`Live capture started on ${iface}`, 'ok');
  };

  liveSocket.onmessage = event => {
    try {
      const msg = JSON.parse(event.data);
      if (msg.error) {
        fallbackToSimulation(iface, msg.error);
        return;
      }
      if (msg.source === 'simulation') liveSource = 'server-simulation';
      if (msg.source === 'capture') liveSource = 'real';
      const payload = Array.isArray(msg) ? msg : (msg.packets || msg.packet || []);
      const normalized = (Array.isArray(payload) ? payload : [payload]).map(normalizeLivePacket).filter(Boolean);
      queueLivePackets(normalized);
    } catch (_) {
      showToast('Dropped malformed live packet batch', 'error');
    }
  };

  liveSocket.onerror = () => {
    fallbackToSimulation(iface, 'Live socket failed');
  };

  liveSocket.onclose = () => {
    if (liveMode === 'connecting') {
      fallbackToSimulation(iface, 'Live socket closed before data arrived');
    } else if (liveMode === 'capture') {
      setCaptureState('idle', 'Capture stopped');
    }
    liveSocket = null;
  };
}

function startLiveSimulation(iface) {
  stopLiveCapture();
  const source = (currentData?.packets?.length ? currentData.packets : window.SAMPLE_DATA.packets).slice();
  if (!source.length) {
    showToast('No packets available to simulate', 'error');
    return;
  }

  let i = 0;
  livePacketCount = 0;
  liveSource = 'simulation';
  setCaptureState('simulate', `Simulating ${iface}`);
  showToast(`Real-time simulation running for ${iface}`, 'ok');
  liveSimTimer = setInterval(() => {
    const burst = [];
    const now = Date.now() / 1000;
    for (let n = 0; n < 4; n++) {
      burst.push({ ...source[i % source.length], timestamp: now + n * 0.02 });
      i += 1;
    }
    queueLivePackets(burst);
  }, 700);
}

function stopLiveCapture() {
  clearLiveFallback();
  if (liveSocket) {
    liveSocket.onclose = null;
    liveSocket.close();
    liveSocket = null;
  }
  if (liveSimTimer) {
    clearInterval(liveSimTimer);
    liveSimTimer = null;
  }
  flushLivePackets();
  liveSource = 'idle';
  setCaptureState('idle', livePacketCount ? `Stopped after ${livePacketCount.toLocaleString()} packets` : 'Idle');
}

function fallbackToSimulation(iface, reason) {
  clearLiveFallback();
  if (liveSocket) {
    liveSocket.onclose = null;
    liveSocket.onerror = null;
    liveSocket.close();
    liveSocket = null;
  }
  showToast(`${reason}. Switching to real-time simulation.`, 'error');
  startLiveSimulation(iface);
}

function clearLiveFallback() {
  if (liveFallbackTimer) {
    clearTimeout(liveFallbackTimer);
    liveFallbackTimer = null;
  }
}

function queueLivePackets(packets) {
  if (!packets.length) return;
  liveBatch.push(...packets);
  livePacketCount += packets.length;
  const verb = liveSource === 'real' ? 'Real capture' :
    liveSource === 'server-simulation' ? 'Server simulation' :
    liveMode === 'simulate' ? 'Browser simulation' : 'Recording';
  setCaptureState(liveMode, `${verb} - ${livePacketCount.toLocaleString()} packets`);

  if (!liveFlushTimer) {
    liveFlushTimer = setTimeout(flushLivePackets, 900);
  }
}

function flushLivePackets() {
  if (liveFlushTimer) {
    clearTimeout(liveFlushTimer);
    liveFlushTimer = null;
  }
  if (!liveBatch.length) return;
  const batch = liveBatch.splice(0, liveBatch.length);
  addLivePackets(batch);
}

function setCaptureState(mode, label) {
  liveMode = mode;
  const dot = document.getElementById('capture-dot');
  const btn = document.getElementById('capture-open-btn');
  const stop = document.getElementById('capture-stop-btn');
  const source = document.getElementById('capture-source');
  document.getElementById('capture-status').textContent = label;
  document.getElementById('capture-btn-text').textContent =
    mode === 'idle' ? 'Start Capture' : mode === 'connecting' ? 'Connecting' : 'Recording';
  dot.className = `capture-dot ${mode !== 'idle' ? 'recording' : ''}`;
  btn.disabled = mode !== 'idle';
  stop.disabled = mode === 'idle';
  source.textContent = `SOURCE: ${sourceLabel()}`;
  source.className = `capture-source ${liveSource}`;
}

function sourceLabel() {
  if (liveSource === 'real') return 'REAL CAPTURE';
  if (liveSource === 'websocket') return 'WEBSOCKET STREAM';
  if (liveSource === 'server-simulation') return 'SERVER SIMULATION';
  if (liveSource === 'simulation') return 'BROWSER SIMULATION';
  if (liveSource === 'checking') return 'CHECKING BACKEND';
  return 'IDLE';
}

function normalizeLivePacket(p) {
  if (!p || typeof p !== 'object') return null;
  const src = p.src || p.source || p.src_ip || p.source_ip;
  const dst = p.dst || p.destination || p.dst_ip || p.destination_ip;
  if (!src || !dst) return null;
  return {
    src,
    dst,
    protocol: p.protocol || p.proto || 'OTHER',
    length: Number(p.length || p.bytes || p.size || 0),
    timestamp: Number(p.timestamp || p.time || Date.now() / 1000),
    sport: Number(p.sport || p.src_port || 0),
    dport: Number(p.dport || p.dst_port || 0),
  };
}

function setStaticData(data) {
  currentData = summarizeData(data);
  loadData(currentData);
  // Auto-request GeoLite2 lookups for public IPs if server is available
  requestGeoLocation();
}

function addLivePackets(packets) {
  const base = currentData ? { ...currentData, packets: currentData.packets.slice() } : { packets: [] };
  base.packets.push(...packets);
  base.packets.sort((a, b) => a.timestamp - b.timestamp);
  if (base.packets.length > CFG.MAX_PKTS) base.packets = base.packets.slice(-CFG.MAX_PKTS);
  currentData = summarizeData(base);
  loadData(currentData);
  playbackTime = 1;
  document.getElementById('time-slider').value = 1000;
  updatePacketLog(currentData.packets.slice(-20).reverse());
}

function summarizeData(raw) {
  const packets = (raw?.packets || []).filter(p => p.src && p.dst);
  const hostMeta = { ...(raw?.hostMeta || {}) };
  const hostStats = {};
  const protocolCounts = {};
  const edges = {};

  packets.forEach(p => {
    p.protocol = p.protocol || 'OTHER';
    p.length = Number(p.length || 0);
    p.timestamp = Number(p.timestamp || 0);
    protocolCounts[p.protocol] = (protocolCounts[p.protocol] || 0) + 1;

    [p.src, p.dst].forEach(ip => {
      if (!ip || ip === '0.0.0.0') return;
      if (!hostStats[ip]) hostStats[ip] = { bytes: 0, sent: 0, recv: 0, protocols: {} };
      hostStats[ip].bytes += p.length;
      hostStats[ip].protocols[p.protocol] = (hostStats[ip].protocols[p.protocol] || 0) + 1;
      if (!hostMeta[ip]) hostMeta[ip] = guessLabel(ip);
    });
    if (hostStats[p.src]) hostStats[p.src].sent += 1;
    if (hostStats[p.dst]) hostStats[p.dst].recv += 1;

    const key = [p.src, p.dst].sort().join('|');
    if (!edges[key]) edges[key] = { src: p.src, dst: p.dst, count: 0, bytes: 0, protocols: new Set() };
    edges[key].count += 1;
    edges[key].bytes += p.length;
    edges[key].protocols.add(p.protocol);
  });

  Object.values(hostStats).forEach(stats => {
    stats.topProtocol = Object.entries(stats.protocols).sort((a, b) => b[1] - a[1])[0]?.[0] || 'OTHER';
  });

  const startTime = packets[0]?.timestamp || 0;
  const endTime = packets[packets.length - 1]?.timestamp || startTime;

  return {
    ...raw,
    packets,
    hostMeta,
    hostStats,
    protocolCounts,
    edges: Object.values(edges).map(e => ({ ...e, protocols: Array.from(e.protocols) })),
    meta: {
      ...(raw?.meta || {}),
      startTime,
      endTime,
      duration: Math.max(endTime - startTime, 0),
      totalPackets: packets.length,
      totalHosts: Object.keys(hostStats).length,
    },
  };
}

function showToast(message, type = 'info') {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.className = `toast show ${type}`;
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toast.className = 'toast';
  }, 3200);
}

function updateTimeDisplay() {
  const s = (playbackTime * captureDuration).toFixed(3);
  document.getElementById('time-display').textContent = s + ' s';
}

function shortIP(ip) {
  if (!ip) return '?';
  return ip.length > 15 ? ip.split('.').slice(-2).join('.') : ip;
}

function fmtBytes(b) {
  if (b >= 1048576) return (b/1048576).toFixed(1) + ' MB';
  if (b >= 1024)    return (b/1024).toFixed(1) + ' KB';
  return b + ' B';
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch]));
}

function escapeAttr(value) {
  return escapeHTML(value);
}

// ═══════════════════════════════════════════════════════════════
//  RIVERS (Sankey Flow Visualization)
// ═══════════════════════════════════════════════════════════════

function setupRiverControls() {
  const select = document.getElementById('river-mode-select');
  if (select) select.addEventListener('change', () => renderRivers());

  const slider = document.getElementById('river-time-slider');
  const label = document.getElementById('river-time-label');
  if (slider) {
    slider.addEventListener('input', () => {
      const pct = parseInt(slider.value);
      if (pct >= 100) {
        label.textContent = 'Full capture';
      } else {
        const dur = captureDuration || 1;
        label.textContent = `0 – ${(pct / 100 * dur).toFixed(1)}s`;
      }
      renderRivers();
    });
  }

  const animBtn = document.getElementById('river-animate-btn');
  if (animBtn) {
    animBtn.addEventListener('click', () => {
      if (riverAnimTimer) {
        clearInterval(riverAnimTimer);
        riverAnimTimer = null;
        animBtn.textContent = '▶ Animate';
        animBtn.classList.remove('animating');
        slider.value = 100;
        if (label) label.textContent = 'Full capture';
        renderRivers();
        return;
      }
      animBtn.textContent = '⏹ Stop';
      animBtn.classList.add('animating');
      slider.value = 5;
      riverAnimTimer = setInterval(() => {
        let val = parseInt(slider.value) + 2;
        if (val > 100) {
          val = 100;
          clearInterval(riverAnimTimer);
          riverAnimTimer = null;
          animBtn.textContent = '▶ Animate';
          animBtn.classList.remove('animating');
        }
        slider.value = val;
        if (label) {
          const dur = captureDuration || 1;
          label.textContent = val >= 100 ? 'Full capture' : `0 – ${(val / 100 * dur).toFixed(1)}s`;
        }
        renderRivers();
      }, 350);
    });
  }
}

function renderRivers() {
  if (typeof echarts === 'undefined') return;
  const container = document.getElementById('river-chart');
  if (!container) return;

  if (!riverChart) {
    riverChart = echarts.init(container);
    window.addEventListener('resize', () => riverChart?.resize());
  }

  let packets = getFilteredPackets();
  if (!packets.length) { riverChart.clear(); return; }

  // Apply time slider filter
  const slider = document.getElementById('river-time-slider');
  const sliderPct = slider ? parseInt(slider.value) : 100;
  if (sliderPct < 100 && packets.length > 0) {
    const t0 = packets[0].timestamp;
    const tN = packets[packets.length - 1].timestamp;
    const cutoff = t0 + (tN - t0) * (sliderPct / 100);
    packets = packets.filter(p => p.timestamp <= cutoff);
  }
  if (!packets.length) { riverChart.clear(); return; }

  const mode = document.getElementById('river-mode-select')?.value || 'country';
  const hostMeta = currentData?.hostMeta || {};

  // Build flows: source device → destination group
  const flows = new Map();
  const srcNodes = new Set();
  const dstNodes = new Set();

  packets.forEach(pkt => {
    if (protoEnabled[pkt.protocol] === false) return;
    const srcIsLocal = !isPublicIP(pkt.src);
    const dstIsLocal = !isPublicIP(pkt.dst);

    // We want local → external flows for the most interesting view
    let srcLabel, dstLabel;
    if (mode === 'country') {
      srcLabel = srcIsLocal ? (hostMeta[pkt.src] || pkt.src) : (hostMeta[pkt.src] || pkt.src);
      const dstGeo = geoForIP(pkt.dst);
      const srcGeo = geoForIP(pkt.src);
      dstLabel = isPublicIP(pkt.dst) ? (dstGeo?.country || 'Unknown') : (hostMeta[pkt.dst] || pkt.dst);
      if (isPublicIP(pkt.src)) srcLabel = srcGeo?.country || 'Unknown';
    } else if (mode === 'protocol') {
      srcLabel = srcIsLocal ? (hostMeta[pkt.src] || pkt.src) : pkt.src;
      dstLabel = pkt.protocol;
    } else {
      srcLabel = hostMeta[pkt.src] || pkt.src;
      dstLabel = hostMeta[pkt.dst] || pkt.dst;
    }

    if (srcLabel === dstLabel) return;

    // Prefix to avoid name collisions between src/dst
    const srcKey = `src:${srcLabel}`;
    const dstKey = `dst:${dstLabel}`;
    const flowKey = `${srcKey}→${dstKey}`;

    srcNodes.add(srcKey);
    dstNodes.add(dstKey);

    if (!flows.has(flowKey)) {
      flows.set(flowKey, { source: srcKey, target: dstKey, value: 0, bytes: 0, protocols: new Set() });
    }
    const f = flows.get(flowKey);
    f.value += 1;
    f.bytes += Number(pkt.length || 0);
    f.protocols.add(pkt.protocol);
  });

  if (!flows.size) { riverChart.clear(); return; }

  // Clean display names (remove src:/dst: prefix)
  const cleanName = n => n.replace(/^(src|dst):/, '');
  const isIPOrHost = n => !PROTO_CFG[cleanName(n)];

  // Group low-volume flows
  const nodeVolumes = new Map();
  flows.forEach(f => {
    nodeVolumes.set(f.source, (nodeVolumes.get(f.source) || 0) + f.value);
    nodeVolumes.set(f.target, (nodeVolumes.get(f.target) || 0) + f.value);
  });

  const topNodes = new Set(
    Array.from(nodeVolumes.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(e => e[0])
  );

  const groupedFlows = new Map();
  flows.forEach(f => {
    const s = (topNodes.has(f.source) || !isIPOrHost(f.source)) ? f.source : 'src:External (Low Volume)';
    const t = (topNodes.has(f.target) || !isIPOrHost(f.target)) ? f.target : 'dst:External (Low Volume)';
    if (s === t) return;
    const key = `${s}→${t}`;
    if (!groupedFlows.has(key)) {
      groupedFlows.set(key, { source: s, target: t, value: 0, bytes: 0, protocols: new Set() });
    }
    const gf = groupedFlows.get(key);
    gf.value += f.value;
    gf.bytes += f.bytes;
    f.protocols.forEach(p => gf.protocols.add(p));
  });

  const sortedFlows = Array.from(groupedFlows.values()).sort((a, b) => b.value - a.value).slice(0, 40);

  const usedNodes = new Set();
  sortedFlows.forEach(f => { usedNodes.add(f.source); usedNodes.add(f.target); });

  const colorPalette = ['#00dcff','#ff9500','#aa44ff','#00ff99','#ff44cc','#44ffcc','#ff8844','#88ff44','#ff4455','#44aaff'];
  const nodeColors = {};
  let ci = 0;
  usedNodes.forEach(n => {
    const clean = cleanName(n);
    if (PROTO_CFG[clean]) {
      nodeColors[n] = protoHex(clean);
    } else {
      nodeColors[n] = colorPalette[ci++ % colorPalette.length];
    }
  });

  const nodes = Array.from(usedNodes).map(n => ({
    name: n,
    depth: srcNodes.has(n) && !dstNodes.has(n) ? 0 : dstNodes.has(n) && !srcNodes.has(n) ? 1 : undefined,
    itemStyle: { color: nodeColors[n], borderColor: 'rgba(15,23,42,0.16)' },
    label: { color: '#F8FAFC', fontSize: 13, fontWeight: 600, fontFamily: 'Inter, sans-serif' }
  }));

  const links = sortedFlows.map(f => ({
    source: f.source,
    target: f.target,
    value: f.value,
    lineStyle: {
      color: protoHex(Array.from(f.protocols)[0]),
      opacity: 0.55,
    }
  }));

  const option = {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'item',
      formatter: params => {
        if (params.dataType === 'edge') {
          const f = sortedFlows[params.dataIndex];
          return `<b>${cleanName(params.data.source)} → ${cleanName(params.data.target)}</b><br/>` +
            `${params.data.value} packets / ${fmtBytes(f?.bytes || 0)}<br/>` +
            `Protocols: ${Array.from(f?.protocols || []).join(', ')}`;
        }
        return `<b>${cleanName(params.name)}</b>`;
      }
    },
    series: [{
      type: 'sankey',
      emphasis: { focus: 'adjacency' },
      nodeWidth: 20,
      nodeGap: 14,
      layoutIterations: 64,
      left: '3%', right: '18%', top: '5%', bottom: '5%',
      orient: 'horizontal',
      draggable: true,
      data: nodes,
      links: links,
      label: {
        formatter: params => cleanName(params.name),
        color: '#F8FAFC',
        fontSize: 13,
        fontWeight: 600,
        fontFamily: 'Inter, sans-serif',
        position: 'right',
      },
      lineStyle: { curveness: 0.5 },
      itemStyle: { borderWidth: 1, borderColor: 'rgba(15,23,42,0.16)' },
    }]
  };

  riverChart.setOption(option, true);

  if (!riverChart._hasClickListener) {
    riverChart.on('click', params => {
      if (params.dataType === 'node') {
        const clean = cleanName(params.name);
        
        let ipMatch = clean;
        if (currentData && currentData.hostMeta) {
          const entry = Object.entries(currentData.hostMeta).find(([ip, name]) => name === clean);
          if (entry) ipMatch = entry[0];
        }

        const isIP = /^\d{1,3}(\.\d{1,3}){3}$/.test(ipMatch);

        if (isIP) {
          if (hostNodeMap && hostNodeMap[ipMatch]) {
            selectHost(ipMatch);
          } else {
            applyGlobalFilter({ selectedIP: ipMatch });
          }
        } else if (!PROTO_CFG[clean]) {
          applyGlobalFilter({ selectedCountry: clean });
        }
      }
    });
    riverChart._hasClickListener = true;
  }

  // River summary stats
  const totalFlows = flows.size;
  const totalBytes = Array.from(flows.values()).reduce((s, f) => s + f.bytes, 0);
  const topFlow = sortedFlows[0];
  fillInsightGrid('river-summary', [
    ['Active Flows', totalFlows],
    ['Total Volume', fmtBytes(totalBytes)],
    ['Top Flow', topFlow ? `${cleanName(topFlow.source)} → ${cleanName(topFlow.target)}` : '—'],
    ['Packets', packets.length],
  ]);
}

// ═══════════════════════════════════════════════════════════════
//  ENHANCED ANOMALY DETECTION (σ-deviation, 3AM, foreign IP)
// ═══════════════════════════════════════════════════════════════
function renderAnomalies() {
  const tbody = document.getElementById('anomaly-body');
  if (!tbody) return;

  const packets = getFilteredPackets();
  const alerts = [];
  const srcPortsMap = new Map();

  // Per-device packet rate baseline
  const deviceRates = {};
  const t0 = packets.length ? packets[0].timestamp : 0;
  const tN = packets.length ? packets[packets.length - 1].timestamp : 0;
  const dur = Math.max(tN - t0, 1);
  const bucketSize = Math.max(dur / 20, 1);

  packets.forEach(p => {
    // 1. Suspicious Ports
    const suspPorts = { 21: 'FTP', 22: 'SSH', 23: 'Telnet', 3389: 'RDP', 445: 'SMB' };
    if (suspPorts[p.dport]) {
      alerts.push({
        sev: 'Medium', type: 'Suspicious Port',
        target: `${p.src} → ${p.dst}`,
        desc: `Communication on port ${p.dport} (${suspPorts[p.dport]}), frequently targeted by ransomware and lateral movement.`,
        ip: p.src, timestamp: p.timestamp,
      });
    }

    // 2. Port Scan tracking
    if (p.protocol === 'TCP' || p.protocol === 'HTTP' || p.protocol === 'HTTPS' || p.protocol === 'FTP' || p.protocol === 'SSH') {
      const key = `${p.src} → ${p.dst}`;
      if (!srcPortsMap.has(key)) srcPortsMap.set(key, new Set());
      srcPortsMap.get(key).add(p.dport);
    }

    // 3. Track per-device rates for σ-deviation
    const bucket = Math.floor((p.timestamp - t0) / bucketSize);
    [p.src, p.dst].forEach(ip => {
      if (!deviceRates[ip]) deviceRates[ip] = {};
      deviceRates[ip][bucket] = (deviceRates[ip][bucket] || 0) + 1;
    });
  });

  // Check port scans
  srcPortsMap.forEach((ports, key) => {
    if (ports.size >= 4) {
      alerts.push({
        sev: 'High', type: 'Port Scan',
        target: key,
        desc: `Host contacted ${ports.size} distinct ports in a short timeframe. High probability of network reconnaissance.`,
        ip: key.split(' → ')[0], timestamp: t0,
      });
    }
  });

  // 4. σ-deviation anomaly: device with a bucket > mean + 2σ
  Object.entries(deviceRates).forEach(([ip, buckets]) => {
    const vals = Object.values(buckets);
    if (vals.length < 3) return;
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
    const std = Math.sqrt(vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length);
    if (std < 1) return;
    const threshold = mean + 2 * std;
    const spikeBuckets = Object.entries(buckets).filter(([, v]) => v > threshold);
    if (spikeBuckets.length > 0) {
      const maxBucket = spikeBuckets.sort((a, b) => b[1] - a[1])[0];
      const spikeTime = t0 + parseInt(maxBucket[0]) * bucketSize;
      const name = currentData?.hostMeta?.[ip] || ip;
      alerts.push({
        sev: 'Medium', type: 'Traffic Spike (>2σ)',
        target: `${name} (${ip})`,
        desc: `Device exceeded 2× standard deviation in activity (${maxBucket[1]} pkts in window vs avg ${mean.toFixed(1)}). Possible exfiltration or scan burst.`,
        ip: ip, timestamp: spikeTime,
      });
    }
  });

  // 5. 3 AM Activity Detection (IoT devices active during idle hours)
  packets.forEach(p => {
    const date = new Date(p.timestamp * 1000);
    const hour = date.getHours();
    if (hour >= 1 && hour <= 5) {
      const srcIsLocal = !isPublicIP(p.src);
      if (srcIsLocal && p.protocol !== 'DNS' && p.protocol !== 'ARP') {
        const name = currentData?.hostMeta?.[p.src] || p.src;
        alerts.push({
          sev: 'Low', type: 'Late-Night Activity',
          target: `${name} (${p.src}) → ${p.dst}`,
          desc: `IoT device active at ${hour}:${String(date.getMinutes()).padStart(2,'0')} AM. ${p.protocol} traffic during typical sleep hours may indicate background telemetry.`,
          ip: p.src, timestamp: p.timestamp,
        });
      }
    }
  });

  // 6. Large data transfer detection
  const hostBytes = {};
  packets.forEach(p => {
    hostBytes[p.src] = (hostBytes[p.src] || 0) + (p.length || 0);
  });
  Object.entries(hostBytes).forEach(([ip, bytes]) => {
    if (bytes > 50000 && isPublicIP(ip)) {
      alerts.push({
        sev: 'Medium', type: 'Large Upload',
        target: `${currentData?.hostMeta?.[ip] || ip}`,
        desc: `${fmtBytes(bytes)} sent from this host. Check for potential data exfiltration.`,
        ip: ip, timestamp: t0,
      });
    }
  });

  // 7. New Foreign IP Detection (device suddenly contacts a never-seen-before external IP)
  const devicePeers = {};  // local_ip → Set of external IPs seen in first half
  const halfIdx = Math.floor(packets.length / 2);
  // Build baseline from first half
  packets.slice(0, halfIdx).forEach(p => {
    if (!isPublicIP(p.src) && isPublicIP(p.dst)) {
      if (!devicePeers[p.src]) devicePeers[p.src] = new Set();
      devicePeers[p.src].add(p.dst);
    }
    if (!isPublicIP(p.dst) && isPublicIP(p.src)) {
      if (!devicePeers[p.dst]) devicePeers[p.dst] = new Set();
      devicePeers[p.dst].add(p.src);
    }
  });
  // Check second half for new contacts
  const newContactsSeen = new Set();
  packets.slice(halfIdx).forEach(p => {
    const localIP = !isPublicIP(p.src) ? p.src : (!isPublicIP(p.dst) ? p.dst : null);
    const extIP = isPublicIP(p.dst) ? p.dst : (isPublicIP(p.src) ? p.src : null);
    if (localIP && extIP && devicePeers[localIP] && !devicePeers[localIP].has(extIP)) {
      const sig = `${localIP}-${extIP}`;
      if (!newContactsSeen.has(sig)) {
        newContactsSeen.add(sig);
        const name = currentData?.hostMeta?.[localIP] || localIP;
        const extName = currentData?.hostMeta?.[extIP] || extIP;
        const geo = geoForIP(extIP);
        const country = geo?.country || 'Unknown';
        alerts.push({
          sev: 'Low', type: 'New Foreign IP',
          target: `${name} → ${extName}`,
          desc: `Device contacted ${extName} (${country}) for the first time mid-capture. New external connections may indicate C2 callback or firmware update.`,
          ip: localIP, timestamp: p.timestamp,
        });
      }
    }
  });

  // Deduplicate
  const uniqueAlerts = [];
  const seen = new Set();
  alerts.forEach(a => {
    const sig = a.type + a.target;
    if (!seen.has(sig)) {
      seen.add(sig);
      uniqueAlerts.push(a);
    }
  });

  // Sort by severity (High first, then Medium, then Low)
  const sevOrder = { 'High': 0, 'Medium': 1, 'Low': 2 };
  uniqueAlerts.sort((a, b) => (sevOrder[a.sev] ?? 3) - (sevOrder[b.sev] ?? 3));

  if (uniqueAlerts.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" style="padding: 15px 10px; color: var(--dim);">No anomalies detected in the current capture.</td></tr>`;
    renderAnomalyTimeline([]);
    renderInsightCards(packets, []);
    return;
  }

  const sevBg = { 'High': 'var(--danger-soft)', 'Medium': 'var(--warning-soft)', 'Low': 'var(--primary-soft)' };
  const sevColors = { 'High': 'var(--danger)', 'Medium': 'var(--warning)', 'Low': 'var(--primary)' };
  const rows = uniqueAlerts.map((a, i) => {
    const sevColor = sevColors[a.sev] || 'var(--warning)';
    const sevBgColor = sevBg[a.sev] || 'var(--warning-soft)';
    return `
      <tr class="anomaly-row" data-anomaly-ip="${escapeAttr(a.ip || '')}" data-anomaly-idx="${i}">
        <td><span class="sev-pill" style="background:${sevBgColor}; color:${sevColor};"><span class="sev-dot" style="background:${sevColor};"></span>${a.sev}</span></td>
        <td style="font-family: var(--mono); font-weight: 600;">${escapeHTML(a.type)}</td>
        <td style="color: var(--primary); font-family: var(--mono); font-size: .8rem; font-weight: 600;">${getDeviceIcon(a.target)} ${escapeHTML(a.target)}</td>
        <td style="color: var(--text-2); line-height: 1.45;">${escapeHTML(a.desc)}</td>
      </tr>
    `;
  });

  tbody.innerHTML = rows.join('');

  // Add click handlers for cross-panel linking
  tbody.querySelectorAll('.anomaly-row').forEach(row => {
    row.addEventListener('click', () => {
      const ip = row.dataset.anomalyIp;
      if (ip) {
        // Switch to heartbeat tab with this IP
        const heartbeatSelect = document.getElementById('heartbeat-ip-select');
        if (heartbeatSelect && Array.from(heartbeatSelect.options).some(o => o.value === ip)) {
          heartbeatSelect.value = ip;
          heartbeatTargetIP = ip;
        }
        applyGlobalFilter({ selectedIP: ip });
        document.querySelector('.nav-btn[data-view="card-heartbeat"]')?.click();
      }
    });
  });

  renderAnomalyTimeline(uniqueAlerts);
  renderInsightCards(packets, uniqueAlerts);
}

// ── Anomaly Timeline Mini-Chart ──
function renderAnomalyTimeline(alerts) {
  if (typeof echarts === 'undefined') return;
  const container = document.getElementById('anomaly-timeline-chart');
  if (!container) return;

  if (!anomalyTimelineChart) {
    anomalyTimelineChart = echarts.init(container);
    window.addEventListener('resize', () => anomalyTimelineChart?.resize());
  }

  if (!alerts.length || !currentData?.packets?.length) {
    anomalyTimelineChart.clear();
    return;
  }

  const t0 = currentData.packets[0].timestamp;
  const tN = currentData.packets[currentData.packets.length - 1].timestamp;
  const dur = Math.max(tN - t0, 1);

  const sevColors = { 'High': '#ff4455', 'Medium': '#ff9500', 'Low': '#aa44ff' };
  const data = alerts.filter(a => a.timestamp).map(a => ({
    value: [+((a.timestamp - t0)).toFixed(2), a.sev === 'High' ? 3 : a.sev === 'Medium' ? 2 : 1],
    itemStyle: { color: sevColors[a.sev] || '#ff9500' },
    name: `${a.type}: ${a.target}`,
  }));

  anomalyTimelineChart.setOption({
    backgroundColor: 'transparent',
    tooltip: { trigger: 'item', formatter: p => p.name },
    grid: { left: 28, right: 18, top: 16, bottom: 26, containLabel: true },
    xAxis: {
      type: 'value',
      name: 'Time (s)',
      min: 0,
      max: +dur.toFixed(2),
      nameTextStyle: { color: '#9CA3AF', fontFamily: 'Inter, sans-serif', fontWeight: 600 },
      axisLabel: { color: '#9CA3AF', fontFamily: 'JetBrains Mono, monospace', fontSize: 11 },
      axisLine: { lineStyle: { color: '#374151' } },
      axisTick: { lineStyle: { color: '#374151' } },
      splitLine: { lineStyle: { color: 'rgba(148,163,184,.10)' } }
    },
    yAxis: { type: 'value', show: false, min: 0, max: 4 },
    series: [{
      type: 'scatter',
      symbolSize: 12,
      data: data,
      emphasis: { scale: 1.35 }
    }]
  }, true);

  setTimeout(() => anomalyTimelineChart?.resize(), 60);
}

// ═══════════════════════════════════════════════════════════════
//  INSIGHT CARDS (Auto-generated findings)
// ═══════════════════════════════════════════════════════════════
function renderInsightCards(packets, alerts) {
  const cardsEl = document.getElementById('anomaly-sidebar-cards');
  if (!cardsEl) return;

  const hostMeta = currentData?.hostMeta || {};

  // Card 1: Most talkative device
  const devicePkts = {};
  packets.forEach(p => {
    if (!isPublicIP(p.src)) devicePkts[p.src] = (devicePkts[p.src] || 0) + 1;
  });
  const topDevice = Object.entries(devicePkts).sort((a, b) => b[1] - a[1])[0];
  const topDeviceName = topDevice ? (hostMeta[topDevice[0]] || topDevice[0]) : 'No local sender';
  const topDeviceBody = topDevice
    ? `${topDevice[0]} generated ${topDevice[1].toLocaleString()} outbound packets in this view.`
    : 'No local source traffic is available in the current view.';

  // Card 2: External servers contacted
  const externalIPs = new Set(
    packets.flatMap(p => [p.src, p.dst]).filter(ip => ip && isPublicIP(ip))
  );
  const countries = new Set();
  externalIPs.forEach(ip => {
    const geo = geoForIP(ip);
    if (geo?.country && geo.country !== 'Home / LAN') countries.add(geo.country);
  });

  // Card 3: Alert summary
  const highAlerts = alerts.filter(a => a.sev === 'High').length;
  const medAlerts = alerts.filter(a => a.sev === 'Medium').length;
  const lowAlerts = alerts.filter(a => a.sev === 'Low').length;
  const posture = highAlerts > 0 ? 'Needs Review' : medAlerts > 0 ? 'Watchlist' : 'Stable';
  const postureTone = highAlerts > 0 ? 'danger' : medAlerts > 0 ? 'warning' : 'success';

  const cards = [
    {
      title: 'Most Active Device',
      value: topDeviceName,
      body: topDeviceBody,
      tone: 'info',
    },
    {
      title: 'External Reach',
      value: `${externalIPs.size.toLocaleString()} hosts`,
      body: `${countries.size.toLocaleString()} countr${countries.size === 1 ? 'y' : 'ies'} represented among public endpoints.`,
      tone: 'primary',
    },
    {
      title: 'Security Posture',
      value: posture,
      body: `${alerts.length.toLocaleString()} alerts: ${highAlerts} high, ${medAlerts} medium, ${lowAlerts} low.`,
      tone: postureTone,
    },
  ];

  cardsEl.innerHTML = cards.map(c => `
    <div class="anomaly-side-card ${escapeAttr(c.tone)}">
      <span class="anomaly-side-label">${escapeHTML(c.title)}</span>
      <strong>${escapeHTML(c.value)}</strong>
      <p>${escapeHTML(c.body)}</p>
    </div>
  `).join('');
}

// ═══════════════════════════════════════════════════════════════
//  HEARTBEAT — Time Brush Cross-Linking
// ═══════════════════════════════════════════════════════════════
function setupHeartbeatTimeBrush() {
  if (!heartbeatChart) return;
  heartbeatChart.on('datazoom', params => {
    if (params.batch) {
      const dz = params.batch[0];
      const start = (dz.start ?? 0) / 100;
      const end = (dz.end ?? 100) / 100;
      if (start > 0.01 || end < 0.99) {
        GLOBAL_FILTER.timeRange = [start, end];
      } else {
        GLOBAL_FILTER.timeRange = null;
      }
      updateFilterBadge();
    }
  });
}

// ═══════════════════════════════════════════════════════════════
//  GEO MAP — Country Click Cross-Linking
// ═══════════════════════════════════════════════════════════════
function addGeoCountryClickHandlers() {
  if (!geoLayers) return;
  geoLayers.eachLayer(layer => {
    if (layer instanceof L.CircleMarker) {
      layer.on('click', e => {
        // Use stored country data instead of parsing HTML
        const country = layer._geoCountry;
        if (country && country !== 'Home / LAN' && country.length > 1) {
          applyGlobalFilter({ selectedCountry: country });
        }
      });
    }
  });
}

// ═══════════════════════════════════════════════════════════════
//  AUTO GEOLITE2 REQUEST (when server is available)
// ═══════════════════════════════════════════════════════════════
async function requestGeoLocation() {
  if (!serverAvailable || !currentData?.packets) return;
  const publicIPs = new Set();
  currentData.packets.forEach(p => {
    if (isPublicIP(p.src)) publicIPs.add(p.src);
    if (isPublicIP(p.dst)) publicIPs.add(p.dst);
  });
  if (!publicIPs.size) return;

  try {
    const resp = await fetch(`${CFG.SERVER_URL}/api/geolocate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ips: Array.from(publicIPs) }),
      signal: AbortSignal.timeout(5000),
    });
    if (!resp.ok) return;
    const data = await resp.json();
    if (data.geo && Object.keys(data.geo).length) {
      if (!currentData.geo) currentData.geo = {};
      Object.assign(currentData.geo, data.geo);
      // Re-render geo map if visible
      renderGeoMap();
      showToast(`GeoLite2: tagged ${data.count} IPs`, 'ok');
    }
  } catch (_) { /* silent */ }
}

// ═══════════════════════════════════════════════════════════════
//  START
// ═══════════════════════════════════════════════════════════════
window.addEventListener('DOMContentLoaded', init);
