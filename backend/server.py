"""
server.py — IoT Network Analytics Server
Run with: python server.py
Then open: http://localhost:5000
"""

import os
import sys
import json
import struct
import socket
import math
import time
import ipaddress
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS

try:
    from flask_sock import Sock
except Exception:
    Sock = None

try:
    import maxminddb
except Exception:
    maxminddb = None

try:
    from scapy.all import sniff
    from scapy.arch import get_if_list
    from scapy.layers.inet import IP, TCP, UDP, ICMP
    from scapy.layers.l2 import ARP
except Exception:
    sniff = None
    get_if_list = None
    IP = TCP = UDP = ICMP = ARP = None

app = Flask(__name__, static_folder='../frontend', static_url_path='/')
CORS(app)
sock = Sock(app) if Sock else None

def _find_geolite_path():
    """Auto-discover GeoLite2-City.mmdb in common locations."""
    env_path = os.environ.get('GEOLITE2_CITY_MMDB')
    if env_path and os.path.exists(env_path):
        return env_path
    base = os.path.dirname(os.path.abspath(__file__))
    # Walk directory tree for any .mmdb file
    for root, dirs, files in os.walk(base):
        for f in files:
            if f.endswith('.mmdb') and 'City' in f:
                return os.path.join(root, f)
    # Common flat paths
    for name in ['GeoLite2-City.mmdb', 'geolite2/GeoLite2-City.mmdb']:
        p = os.path.join(base, name)
        if os.path.exists(p):
            return p
    return os.path.join(base, 'GeoLite2-City.mmdb')  # fallback (won't exist)

GEOLITE_PATH = _find_geolite_path()

# ─────────────────────────────────────────────────────────────
#  Pure-Python PCAP parser (no scapy dependency)
# ─────────────────────────────────────────────────────────────

PCAP_MAGIC_LE   = 0xd4c3b2a1
PCAP_MAGIC_LE_N = 0x4d3cb2a1   # nano-seconds variant
PCAP_MAGIC_BE   = 0xa1b2c3d4
PCAP_MAGIC_BE_N = 0xa1b23c4d

TCP_PROTO_MAP = {
    80: 'HTTP', 8080: 'HTTP',
    443: 'HTTPS',
    22: 'SSH',
    21: 'FTP',
    25: 'SMTP', 587: 'SMTP', 465: 'SMTP',
    3306: 'MySQL',
    5432: 'PostgreSQL',
    6379: 'Redis',
    27017: 'MongoDB',
    3389: 'RDP',
    23: 'Telnet',
}

def ip4_str(b, off):
    return f"{b[off]}.{b[off+1]}.{b[off+2]}.{b[off+3]}"

def tcp_proto(sp, dp):
    return TCP_PROTO_MAP.get(dp) or TCP_PROTO_MAP.get(sp) or 'TCP'

def parse_ipv4(data, off, remaining, ts, orig_len):
    if remaining < 20:
        return None
    ihl = (data[off] & 0x0f) * 4
    if ihl < 20 or ihl > remaining:
        return None
    ip_proto = data[off + 9]
    src = ip4_str(data, off + 12)
    dst = ip4_str(data, off + 16)
    off += ihl; remaining -= ihl

    if ip_proto == 6 and remaining >= 4:        # TCP
        sp = struct.unpack_from('>H', data, off)[0]
        dp = struct.unpack_from('>H', data, off+2)[0]
        proto = tcp_proto(sp, dp)
        return dict(src=src, dst=dst, protocol=proto, sport=sp, dport=dp,
                    timestamp=ts, length=orig_len)

    elif ip_proto == 17 and remaining >= 4:     # UDP
        sp = struct.unpack_from('>H', data, off)[0]
        dp = struct.unpack_from('>H', data, off+2)[0]
        if sp == 53 or dp == 53:
            proto = 'DNS'
        elif sp in (67,68) or dp in (67,68):
            proto = 'DHCP'
        else:
            proto = 'UDP'
        return dict(src=src, dst=dst, protocol=proto, sport=sp, dport=dp,
                    timestamp=ts, length=orig_len)

    elif ip_proto == 1:                         # ICMP
        return dict(src=src, dst=dst, protocol='ICMP', sport=0, dport=0,
                    timestamp=ts, length=orig_len)

    return dict(src=src, dst=dst, protocol='OTHER', sport=0, dport=0,
                timestamp=ts, length=orig_len)

def parse_frame(data, base, ln, link_type, ts, orig_len):
    off = base; remaining = ln
    if link_type == 1:          # Ethernet
        if remaining < 14: return None
        etype = struct.unpack_from('>H', data, off+12)[0]
        off += 14; remaining -= 14
        if etype == 0x8100 and remaining >= 4:  # VLAN
            etype = struct.unpack_from('>H', data, off+2)[0]
            off += 4; remaining -= 4
        if etype == 0x0806:     # ARP
            # Extract ARP sender/target IPs if possible
            if remaining >= 28:
                try:
                    src = ip4_str(data, off + 14)
                    dst = ip4_str(data, off + 24)
                    return dict(src=src, dst=dst, protocol='ARP', sport=0, dport=0,
                                timestamp=ts, length=orig_len)
                except:
                    pass
            return dict(src='0.0.0.0', dst='0.0.0.0', protocol='ARP', sport=0, dport=0,
                        timestamp=ts, length=orig_len)
        if etype != 0x0800: return None
        return parse_ipv4(data, off, remaining, ts, orig_len)

    elif link_type == 101:      # Raw IP
        return parse_ipv4(data, off, remaining, ts, orig_len)

    elif link_type == 113:      # Linux cooked (SLL)
        if remaining < 16: return None
        etype = struct.unpack_from('>H', data, off+14)[0]
        off += 16; remaining -= 16
        if etype != 0x0800: return None
        return parse_ipv4(data, off, remaining, ts, orig_len)

    return None

def parse_pcap_bytes(data: bytes, max_packets: int = 2000) -> dict:
    if len(data) < 24:
        raise ValueError('File too small')

    magic = struct.unpack_from('<I', data, 0)[0]
    if magic in (0xa1b2c3d4, 0xa1b23c4d):
        LE = True
        nanos = (magic == 0xa1b23c4d)
    elif magic in (0xd4c3b2a1, 0x4d3cb2a1):
        LE = False
        nanos = (magic == 0x4d3cb2a1)
    else:
        raise ValueError(f'Bad PCAP magic: 0x{magic:08x}')

    endian = '<' if LE else '>'
    off = 4
    # Read global header fields
    ver_maj = struct.unpack_from(f'{endian}H', data, off)[0]; off += 2
    ver_min = struct.unpack_from(f'{endian}H', data, off)[0]; off += 2
    off += 4   # thiszone
    off += 4   # sigfigs
    off += 4   # snaplen
    link_type = struct.unpack_from(f'{endian}I', data, off)[0]; off += 4

    packets = []
    while off + 16 <= len(data) and len(packets) < max_packets:
        try:
            ts_sec  = struct.unpack_from(f'{endian}I', data, off)[0]; off += 4
            ts_frac = struct.unpack_from(f'{endian}I', data, off)[0]; off += 4
            incl_len= struct.unpack_from(f'{endian}I', data, off)[0]; off += 4
            orig_len= struct.unpack_from(f'{endian}I', data, off)[0]; off += 4

            if incl_len > 65536 or off + incl_len > len(data):
                break

            ts = ts_sec + (ts_frac / 1e9 if nanos else ts_frac / 1e6)
            pkt = parse_frame(data, off, incl_len, link_type, ts, orig_len)
            if pkt:
                packets.append(pkt)
            off += incl_len
        except Exception:
            break

    packets.sort(key=lambda p: p['timestamp'])

    # ── Build host metadata ──────────────────────────────────
    host_bytes = {}   # ip → bytes transferred
    host_pkts  = {}   # ip → {sent, recv}
    host_protos= {}   # ip → {proto → count}

    for p in packets:
        for ip in (p['src'], p['dst']):
            if ip == '0.0.0.0': continue
            if ip not in host_bytes:
                host_bytes[ip] = 0
                host_pkts[ip]  = {'sent': 0, 'recv': 0}
                host_protos[ip]= {}
            host_bytes[ip] += p.get('length', 0)
            proto = p['protocol']
            host_protos[ip][proto] = host_protos[ip].get(proto, 0) + 1

        if p['src'] != '0.0.0.0': host_pkts[p['src']]['sent'] += 1
        if p['dst'] != '0.0.0.0': host_pkts[p['dst']]['recv'] += 1

    # ── Build edges (connection summary) ────────────────────
    edges = {}
    for p in packets:
        key = tuple(sorted([p['src'], p['dst']]))
        if key not in edges:
            edges[key] = {'count': 0, 'bytes': 0, 'protocols': set()}
        edges[key]['count'] += 1
        edges[key]['bytes'] += p.get('length', 0)
        edges[key]['protocols'].add(p['protocol'])

    edge_list = [
        {'src': k[0], 'dst': k[1], 'count': v['count'],
         'bytes': v['bytes'], 'protocols': list(v['protocols'])}
        for k, v in edges.items()
        if k[0] != '0.0.0.0' and k[1] != '0.0.0.0'
    ]

    # ── Protocol summary ─────────────────────────────────────
    proto_counts = {}
    for p in packets:
        pr = p['protocol']
        proto_counts[pr] = proto_counts.get(pr, 0) + 1

    # Build extended host meta
    host_meta = {}
    host_stats = {}
    all_ips = list(host_bytes.keys())
    for ip in all_ips:
        # Try to guess a friendly name
        name = guess_hostname(ip)
        host_meta[ip] = name
        top_proto = max(host_protos[ip], key=lambda k: host_protos[ip][k]) if host_protos[ip] else 'OTHER'
        host_stats[ip] = {
            'bytes': host_bytes[ip],
            'sent':  host_pkts[ip]['sent'],
            'recv':  host_pkts[ip]['recv'],
            'topProtocol': top_proto,
            'protocols': host_protos[ip],
        }

    start_time = packets[0]['timestamp'] if packets else 0
    end_time   = packets[-1]['timestamp'] if packets else 0

    geo = geolocate_ips(all_ips)

    return {
        'packets': packets,
        'edges': edge_list,
        'hostMeta': host_meta,
        'hostStats': host_stats,
        'geo': geo,
        'protocolCounts': proto_counts,
        'meta': {
            'filename': 'uploaded.pcap',
            'startTime': start_time,
            'endTime': end_time,
            'duration': end_time - start_time,
            'totalPackets': len(packets),
            'totalHosts': len(all_ips),
            'geoLocatedHosts': len(geo),
        }
    }


KNOWN_IPS = {
    '8.8.8.8':      'Google-DNS', '8.8.4.4':       'Google-DNS2',
    '1.1.1.1':      'Cloudflare', '1.0.0.1':        'Cloudflare2',
    '9.9.9.9':      'Quad9-DNS',
    '208.67.222.222':'OpenDNS',
    '142.250.':     'Google',    '172.217.':        'Google',
    '216.58.':      'Google',
    '104.21.':      'Cloudflare','104.16.':         'Cloudflare',
    '151.101.':     'Fastly',    '13.107.':         'Microsoft',
    '13.64.':       'Azure',     '40.90.':          'Azure',
    '52.':          'AWS',       '54.':             'AWS',
    '3.':           'AWS',
    '93.184.216.34':'Example.com',
}

def guess_hostname(ip: str) -> str:
    # Exact match
    if ip in KNOWN_IPS:
        return KNOWN_IPS[ip]
    # Prefix match
    for prefix, name in KNOWN_IPS.items():
        if ip.startswith(prefix):
            return name
    # RFC 1918 private address heuristics
    if ip.startswith('192.168.1.1') and len(ip) == len('192.168.1.1'):
        return 'Gateway'
    if ip.startswith('192.168.'):
        octets = ip.split('.')
        last = int(octets[-1]) if octets[-1].isdigit() else 0
        if last == 1:   return 'Router'
        if last < 50:   return f'Server-{last}'
        return f'Host-{last}'
    if ip.startswith('10.'):
        return f'Internal-{ip.split(".")[-1]}'
    if ip.startswith('172.16.') or ip.startswith('172.31.'):
        return f'LAN-{ip.split(".")[-1]}'
    if ip == '0.0.0.0':
        return 'Broadcast'
    if ip == '255.255.255.255':
        return 'Broadcast'
    return ip   # fallback: just the IP

# ─────────────────────────────────────────────────────────────
#  Flask Routes
# ─────────────────────────────────────────────────────────────

def is_public_ip(ip: str) -> bool:
    try:
        obj = ipaddress.ip_address(ip)
        return obj.version == 4 and obj.is_global
    except Exception:
        return False

def geolite_available() -> bool:
    return bool(maxminddb and os.path.exists(GEOLITE_PATH))

def geolocate_ips(ips):
    if not geolite_available():
        return {}

    result = {}
    try:
        with maxminddb.open_database(GEOLITE_PATH) as reader:
            for ip in ips:
                if not is_public_ip(ip):
                    continue
                record = reader.get(ip) or {}
                loc = record.get('location') or {}
                lat = loc.get('latitude')
                lon = loc.get('longitude')
                if lat is None or lon is None:
                    continue
                country = (record.get('country') or {}).get('names', {}).get('en')
                city = (record.get('city') or {}).get('names', {}).get('en')
                result[ip] = {
                    'lat': lat,
                    'lon': lon,
                    'country': country or 'Unknown',
                    'city': city or '',
                    'isoCode': (record.get('country') or {}).get('iso_code', ''),
                }
    except Exception:
        return {}

    return result

@app.route('/')
def index():
    return send_from_directory(app.static_folder, 'index.html')

@app.route('/<path:filename>')
def static_files(filename):
    return send_from_directory(app.static_folder, filename)

@app.route('/api/parse', methods=['POST'])
def api_parse():
    if 'file' not in request.files:
        return jsonify({'error': 'No file uploaded'}), 400

    f = request.files['file']
    raw = f.read()

    try:
        result = parse_pcap_bytes(raw, max_packets=2000)
        result['meta']['filename'] = f.filename or 'upload.pcap'
        return jsonify(result)
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/api/health')
def health():
    return jsonify({
        'status': 'ok',
        'version': '2.0',
        'websocket': bool(sock),
        'scapy': bool(sniff),
        'geolite': geolite_available(),
        'geolitePath': GEOLITE_PATH if os.path.exists(GEOLITE_PATH) else '',
    })

@app.route('/api/geolocate', methods=['POST'])
def api_geolocate():
    payload = request.get_json(silent=True) or {}
    ips = payload.get('ips') or []
    if not isinstance(ips, list):
        return jsonify({'error': 'ips must be a list'}), 400
    geo = geolocate_ips(ips[:2000])
    return jsonify({
        'geo': geo,
        'available': geolite_available(),
        'count': len(geo),
    })

@app.route('/api/interfaces')
def api_interfaces():
    defaults = [
        {'name': 'Wi-Fi', 'label': 'Wi-Fi'},
        {'name': 'Ethernet', 'label': 'Ethernet'},
        {'name': 'eth0', 'label': 'eth0'},
        {'name': 'wlan0', 'label': 'wlan0'},
        {'name': 'lo', 'label': 'Loopback / lo'},
    ]

    if not get_if_list:
        return jsonify({'interfaces': defaults, 'source': 'defaults'})

    try:
        names = get_if_list()
        interfaces = [{'name': name, 'label': name} for name in names]
        return jsonify({'interfaces': interfaces or defaults, 'source': 'scapy'})
    except Exception:
        return jsonify({'interfaces': defaults, 'source': 'defaults'})

def scapy_packet_to_dict(pkt):
    ts = float(getattr(pkt, 'time', time.time()))
    length = int(len(pkt)) if hasattr(pkt, '__len__') else 0

    if IP and IP in pkt:
        src = pkt[IP].src
        dst = pkt[IP].dst
        sport = dport = 0
        proto = 'OTHER'

        if TCP and TCP in pkt:
            sport = int(pkt[TCP].sport)
            dport = int(pkt[TCP].dport)
            proto = tcp_proto(sport, dport)
        elif UDP and UDP in pkt:
            sport = int(pkt[UDP].sport)
            dport = int(pkt[UDP].dport)
            if sport == 53 or dport == 53:
                proto = 'DNS'
            elif sport in (67, 68) or dport in (67, 68):
                proto = 'DHCP'
            else:
                proto = 'UDP'
        elif ICMP and ICMP in pkt:
            proto = 'ICMP'

        return {
            'src': src, 'dst': dst, 'protocol': proto,
            'sport': sport, 'dport': dport,
            'timestamp': ts, 'length': length,
        }

    if ARP and ARP in pkt:
        return {
            'src': pkt[ARP].psrc or '0.0.0.0',
            'dst': pkt[ARP].pdst or '0.0.0.0',
            'protocol': 'ARP',
            'sport': 0, 'dport': 0,
            'timestamp': ts, 'length': length,
        }

    return None

def simulated_live_packets():
    hosts = [
        '192.168.1.100', '192.168.1.101', '192.168.1.1',
        '8.8.8.8', '142.250.80.46', '104.21.44.232',
    ]
    patterns = [
        (0, 3, 'DNS', 53, 78), (1, 4, 'HTTPS', 443, 1040),
        (0, 2, 'ICMP', 0, 64), (1, 5, 'HTTPS', 443, 1280),
        (2, 0, 'UDP', 68, 320),
    ]
    i = 0
    while True:
        si, di, proto, dport, length = patterns[i % len(patterns)]
        yield {
            'src': hosts[si], 'dst': hosts[di], 'protocol': proto,
            'sport': 49152 + (i % 12000), 'dport': dport,
            'timestamp': time.time(), 'length': length + (i % 90),
        }
        i += 1

if sock:
    @sock.route('/ws/live')
    def ws_live(ws):
        mode = request.args.get('mode', 'simulate')
        iface = request.args.get('iface') or None

        if mode == 'capture' and sniff:
            def send_packet(pkt):
                parsed = scapy_packet_to_dict(pkt)
                if parsed:
                    ws.send(json.dumps({'source': 'capture', 'packet': parsed}))

            try:
                sniff(iface=iface, prn=send_packet, store=False)
            except Exception as e:
                ws.send(json.dumps({'error': str(e)}))
            return

        for pkt in simulated_live_packets():
            try:
                ws.send(json.dumps({'source': 'simulation', 'packet': pkt}))
                time.sleep(0.35)
            except Exception:
                break

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5001))
    
    # Attempt to free the port automatically
    import subprocess
    try:
        pids = subprocess.check_output(['lsof', '-t', '-i', f':{port}']).decode().strip()
        if pids:
            for pid in pids.split('\n'):
                print(f"  ⚠️   Port {port} is in use by process {pid}. Terminating it automatically...")
                os.system(f'kill -9 {pid}')
            time.sleep(1) # Allow OS to release the port
    except subprocess.CalledProcessError:
        pass # lsof returns non-zero if no process is found, which is normal

    print(f'\n  🌐  IoT Network Analytics Server starting...')
    print(f'  📡  Open: http://localhost:{port}')
    print('  ⚠️   macOS tip: if port 5000 is busy, AirPlay Receiver uses it. We default to 5001.')
    print(f'  📂  Serving from: {os.path.abspath("../frontend")}')
    print()
    app.run(host='0.0.0.0', port=port, debug=False)
