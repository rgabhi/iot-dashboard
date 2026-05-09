// pcap_parser.js — Client-side binary PCAP reader
// Returns: { packets: [{src,dst,protocol,length,timestamp,sport,dport}], meta: {...} }

function parsePCAP(arrayBuffer) {
  const view = new DataView(arrayBuffer);

  if (arrayBuffer.byteLength < 24) throw new Error('File too small to be a PCAP');

  const magic = view.getUint32(0, true); // read as LE first
  let LE, nanos;

  if      (magic === 0xa1b2c3d4) { LE = true;  nanos = false; }
  else if (magic === 0xa1b23c4d) { LE = true;  nanos = true;  }
  else if (magic === 0xd4c3b2a1) { LE = false; nanos = false; }
  else if (magic === 0x4d3cb2a1) { LE = false; nanos = true;  }
  else throw new Error('Not a valid PCAP file (bad magic: 0x' + magic.toString(16) + ')');

  let offset = 4;
  offset += 8; // skip versionMajor, versionMinor, thiszone, sigfigs (already read magic)
  // Actually read properly
  offset = 4;
  const vMaj    = view.getUint16(offset, LE); offset += 2;
  const vMin    = view.getUint16(offset, LE); offset += 2;
  /* thiszone */ offset += 4;
  /* sigfigs  */ offset += 4;
  /* snaplen  */ offset += 4;
  const network = view.getUint32(offset, LE); offset += 4;

  const packets   = [];
  const MAX_PKTS  = 500;

  while (offset + 16 <= arrayBuffer.byteLength && packets.length < MAX_PKTS) {
    try {
      const tsSec  = view.getUint32(offset,     LE); offset += 4;
      const tsFrac = view.getUint32(offset,     LE); offset += 4;
      const inclLen= view.getUint32(offset,     LE); offset += 4;
      const origLen= view.getUint32(offset,     LE); offset += 4;

      if (inclLen > 65536 || offset + inclLen > arrayBuffer.byteLength) break;

      const timestamp = tsSec + (nanos ? tsFrac / 1e9 : tsFrac / 1e6);
      const pkt = parseFrame(view, offset, inclLen, network, timestamp, origLen);
      if (pkt) packets.push(pkt);

      offset += inclLen;
    } catch (_) { break; }
  }

  packets.sort((a, b) => a.timestamp - b.timestamp);
  const startTime = packets.length ? packets[0].timestamp : 0;
  const endTime   = packets.length ? packets[packets.length - 1].timestamp : 0;

  return {
    packets,
    hostMeta: {},
    meta: { filename: 'uploaded.pcap', startTime, endTime, totalPackets: packets.length },
  };
}

/* ──────────────────────────────────────────────── */
function parseFrame(view, base, len, linkType, ts, origLen) {
  let off = base;
  let remaining = len;

  if (linkType === 1) {          // Ethernet
    if (remaining < 14) return null;
    let etype = view.getUint16(off + 12, false);
    off += 14; remaining -= 14;
    if (etype === 0x8100 && remaining >= 4) { // VLAN
      etype = view.getUint16(off + 2, false);
      off += 4; remaining -= 4;
    }
    if (etype === 0x0806) return tag('0.0.0.0','0.0.0.0','ARP',0,0,ts,origLen);
    if (etype !== 0x0800) return null;
    return parseIPv4(view, off, remaining, ts, origLen);

  } else if (linkType === 101) { // Raw IP
    return parseIPv4(view, off, remaining, ts, origLen);

  } else if (linkType === 113) { // Linux cooked (SLL)
    if (remaining < 16) return null;
    const etype = view.getUint16(off + 14, false);
    off += 16; remaining -= 16;
    if (etype !== 0x0800) return null;
    return parseIPv4(view, off, remaining, ts, origLen);
  }
  return null;
}

function parseIPv4(view, off, remaining, ts, origLen) {
  if (remaining < 20) return null;
  const ihl   = (view.getUint8(off) & 0x0f) * 4;
  if (ihl < 20 || ihl > remaining) return null;

  const ttl = view.getUint8(off + 8);
  const ipProto = view.getUint8(off + 9);
  const src = ip4(view, off + 12);
  const dst = ip4(view, off + 16);
  off += ihl; remaining -= ihl;

  if (ipProto === 6 && remaining >= 14) {       // TCP
    const sp = view.getUint16(off,     false);
    const dp = view.getUint16(off + 2, false);
    const flags = view.getUint8(off + 13);
    const win = view.getUint16(off + 14, false);
    const proto = tcpProto(sp, dp);
    return tag(src, dst, proto, sp, dp, ts, origLen, flags, win, ttl);

  } else if (ipProto === 17 && remaining >= 4) { // UDP
    const sp = view.getUint16(off,     false);
    const dp = view.getUint16(off + 2, false);
    const proto = (sp === 53 || dp === 53) ? 'DNS'
                : (sp === 67 || dp === 68 || sp === 68 || dp === 67) ? 'DHCP'
                : 'UDP';
    return tag(src, dst, proto, sp, dp, ts, origLen, 0, 0, ttl);

  } else if (ipProto === 1) {
    return tag(src, dst, 'ICMP', 0, 0, ts, origLen, 0, 0, ttl);
  }
  return tag(src, dst, 'OTHER', 0, 0, ts, origLen, 0, 0, ttl);
}

function ip4(view, off) {
  return `${view.getUint8(off)}.${view.getUint8(off+1)}.${view.getUint8(off+2)}.${view.getUint8(off+3)}`;
}
function tcpProto(sp, dp) {
  if (sp===80   || dp===80)   return 'HTTP';
  if (sp===443  || dp===443)  return 'HTTPS';
  if (sp===22   || dp===22)   return 'SSH';
  if (sp===21   || dp===21)   return 'FTP';
  if (sp===25   || dp===25)   return 'SMTP';
  if (sp===3306 || dp===3306) return 'MySQL';
  return 'TCP';
}
function tag(src, dst, protocol, sport, dport, timestamp, length, tcpFlags=0, tcpWin=0, ipTtl=0) {
  return { src, dst, protocol, sport, dport, timestamp, length, tcpFlags, tcpWin, ipTtl };
}
