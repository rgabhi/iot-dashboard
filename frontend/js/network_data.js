// network_data.js — Deterministic sample PCAP dataset for demo
// Enhanced with realistic IoT device patterns and diverse traffic scenarios
(function () {
  function mulberry32(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const rng = mulberry32(1337);

  const HOSTS = [
    { ip: '192.168.1.1',   name: 'Router'         },
    { ip: '192.168.1.100', name: 'Workstation-A'   },
    { ip: '192.168.1.101', name: 'Workstation-B'   },
    { ip: '192.168.1.200', name: 'NAS-Server'      },
    { ip: '8.8.8.8',       name: 'Google-DNS'      },
    { ip: '142.250.80.46', name: 'Google-Srv'      },
    { ip: '93.184.216.34', name: 'Example.com'     },
    { ip: '13.107.42.14',  name: 'Microsoft'       },
    { ip: '104.21.44.232', name: 'Cloudflare'      },
    { ip: '52.219.16.14',  name: 'AWS-Japan'       },
    { ip: '45.57.17.200',  name: 'Netflix-UK'      },
    { ip: '110.242.68.3',  name: 'Baidu-CN'        },
    // IoT Devices
    { ip: '192.168.1.50',  name: 'Smart-Thermostat'},
    { ip: '192.168.1.51',  name: 'Security-Camera' },
    { ip: '192.168.1.52',  name: 'Smart-TV'        },
    { ip: '192.168.1.53',  name: 'Voice-Assistant' },
    { ip: '192.168.1.54',  name: 'Smart-Plug'      },
    // External IoT Clouds
    { ip: '54.239.28.85',  name: 'AWS-IoT-Cloud'   },
    { ip: '35.186.224.25', name: 'Google-Home-API' },
    { ip: '23.43.123.10',  name: 'Akamai-CDN'     },
  ];

  // [srcIdx, dstIdx, protocol, dport, minLen, maxLen]
  const PATTERNS = [
    // DNS Queries
    [1, 4, 'DNS',   53,  60,  90],
    [2, 4, 'DNS',   53,  60,  90],
    [4, 1, 'DNS',   53, 100, 220],
    
    // Web Traffic (US)
    [1, 5, 'HTTPS',443, 400,1460],
    [5, 1, 'HTTPS',443,1200,1460],
    [2, 7, 'HTTPS',443, 400,1460],
    [7, 2, 'HTTPS',443,1200,1460],
    
    // CDN & Streaming (UK & Canada)
    [2, 8, 'HTTPS',443, 400, 1460],
    [8, 2, 'HTTPS',443,1200, 1460],
    [1, 10,'HTTPS',443, 300, 1460],
    [10,1, 'HTTPS',443,1400, 1460],
    
    // Cloud APIs (Japan)
    [3, 9, 'HTTPS',443, 800, 1200],
    [9, 3, 'HTTPS',443, 800, 1200],
    
    // Search (China)
    [2, 11,'HTTP',  80, 400, 800],
    [11,2, 'HTTP',  80, 800, 1400],
    
    // Internal LAN
    [1, 0, 'ICMP',   0,  64,  64],
    [0, 1, 'ICMP',   0,  64,  64],
    [1, 3, 'TCP',  445, 200, 800],
    [3, 1, 'TCP',  445, 200, 800],
    [2, 3, 'TCP',  445, 200, 800],
    
    // Background chatter
    [1, 6, 'HTTP',  80, 400, 1400],
    [6, 1, 'HTTP',  80, 800, 1400],

    // ── IoT Device Traffic ──
    // Smart Thermostat → AWS IoT Cloud (telemetry every ~2s)
    [12, 17,'HTTPS',443,  80, 200],
    [17, 12,'HTTPS',443, 120, 300],
    [12, 4, 'DNS',   53,  60,  90],
    
    // Security Camera → Akamai CDN (streaming video chunks)
    [13, 19,'HTTPS',443,1200, 1460],
    [19, 13,'HTTPS',443,1400, 1460],
    [13, 17,'HTTPS',443, 400, 800],
    
    // Smart TV → Netflix (large downloads)
    [14, 10,'HTTPS',443,1400, 1460],
    [10, 14,'HTTPS',443,1400, 1460],
    [14, 4, 'DNS',   53,  60,  90],
    
    // Voice Assistant → Google Home API
    [15, 18,'HTTPS',443, 200, 600],
    [18, 15,'HTTPS',443, 400, 1000],
    [15, 4, 'DNS',   53,  60,  90],
    
    // Smart Plug → AWS IoT (small heartbeats)
    [16, 17,'HTTPS',443,  40, 100],
    [17, 16,'HTTPS',443,  60, 120],

    // IoT DNS queries
    [13, 4, 'DNS', 53, 60, 90],
    [15, 4, 'DNS', 53, 60, 90],
    [16, 4, 'DNS', 53, 60, 90],
  ];

  const BASE_TIME = 1710000000;
  const DURATION  = 45; // 45 seconds of sample data
  const packets   = [];

  // Generate 800 packets to make the map look busy and impressive
  for (let i = 0; i < 800; i++) {
    const p = PATTERNS[Math.floor(rng() * PATTERNS.length)];
    const [si, di, proto, dport, mn, mx] = p;
    
    // Simulate a TCP SYN handshake for the first packet of a connection roughly 10% of the time
    let isSyn = (proto === 'TCP' || proto === 'HTTP' || proto === 'HTTPS') && rng() > 0.90;
    
    packets.push({
      src:       HOSTS[si].ip,
      dst:       HOSTS[di].ip,
      protocol:  proto,
      length:    Math.floor(mn + rng() * (mx - mn)),
      timestamp: BASE_TIME + rng() * DURATION,
      sport:     dport > 0 ? Math.floor(49152 + rng() * 16383) : 0,
      dport:     dport,
      tcpFlags:  isSyn ? 0x02 : 0x10, // SYN(2) or ACK(16)
      tcpWin:    isSyn ? [65535, 64240, 29200][Math.floor(rng() * 3)] : 0,
      ipTtl:     [64, 128, 255][Math.floor(rng() * 3)],
    });
  }
  
  // ── Inject Anomaly Scenarios ──
  // 1. Port scan from NAS to Router
  const scanPorts = [21, 22, 23, 80, 443, 8080];
  scanPorts.forEach((port, idx) => {
    packets.push({
      src:       HOSTS[3].ip,
      dst:       HOSTS[0].ip,
      protocol:  'TCP',
      length:    60,
      timestamp: BASE_TIME + 15 + (idx * 0.1), // burst scan at 15s
      sport:     Math.floor(49152 + rng() * 16383),
      dport:     port,
      tcpFlags:  0x02, // SYN
      tcpWin:    1024,
      ipTtl:     64,
    });
  });

  // 2. Traffic spike burst from Smart-Thermostat (20 packets in 0.5s)
  for (let i = 0; i < 20; i++) {
    packets.push({
      src:       HOSTS[12].ip,
      dst:       HOSTS[17].ip,
      protocol:  'HTTPS',
      length:    Math.floor(800 + rng() * 660),
      timestamp: BASE_TIME + 25 + (i * 0.025),
      sport:     Math.floor(49152 + rng() * 16383),
      dport:     443,
      tcpFlags:  0x10,
      tcpWin:    0,
      ipTtl:     64,
    });
  }

  // 3. Late-night SSH from external IP (suspicious remote access)
  for (let i = 0; i < 5; i++) {
    packets.push({
      src:       HOSTS[11].ip,
      dst:       HOSTS[1].ip,
      protocol:  'SSH',
      length:    Math.floor(200 + rng() * 400),
      timestamp: BASE_TIME + 30 + (i * 0.3),
      sport:     Math.floor(49152 + rng() * 16383),
      dport:     22,
      tcpFlags:  0x02,
      tcpWin:    65535,
      ipTtl:     128,
    });
  }

  packets.sort((a, b) => a.timestamp - b.timestamp);

  window.SAMPLE_DATA = {
    packets,
    hostMeta: Object.fromEntries(HOSTS.map(h => [h.ip, h.name])),
    meta: {
      filename:     'demo_iot_capture.pcap',
      startTime:    BASE_TIME,
      endTime:      BASE_TIME + DURATION,
      totalPackets: packets.length,
    },
  };
})();
