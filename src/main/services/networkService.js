/* eslint-disable no-console */
import os from 'os'

// Virtual adapters identified by interface name (case-insensitive substring).
const VIRTUAL_NAME_PATTERNS = [
  'vmware', 'virtualbox', 'vbox', 'hyper-v', 'vethernet',
  'zerotier', 'tailscale', 'wireguard', 'openvpn', 'nordvpn',
  'clash', 'sing-box', 'mihomo', 'docker', 'wsl', 'tap',
  'tun', 'vpn', 'loopback', 'bluetooth', 'npcap', 'pcap',
  '虚拟', '蓝牙', '环回'
]

// MAC prefixes assigned to common virtual adapters.
const VIRTUAL_MAC_PREFIXES = [
  '00:50:56', // VMware
  '00:0c:29', // VMware
  '00:05:69', // VMware
  '08:00:27', // VirtualBox
  '00:15:5d', // Hyper-V
  '00:1c:42'  // Parallels
]

function normalizeMac (mac) {
  return String(mac || '').toLowerCase().replace(/-/g, ':')
}

function isVirtual (name, mac) {
  const lowerName = String(name || '').toLowerCase()
  if (VIRTUAL_NAME_PATTERNS.some(pattern => lowerName.includes(pattern))) return true
  const normalized = normalizeMac(mac)
  return VIRTUAL_MAC_PREFIXES.some(prefix => normalized.startsWith(prefix))
}

function isIPv4 (family) {
  return family === 'IPv4' || family === 4
}

function isPrivate (address) {
  const parts = String(address).split('.').map(Number)
  if (parts.length !== 4 || parts.some(p => !Number.isInteger(p) || p < 0 || p > 255)) return false
  if (parts[0] === 10) return true
  if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true
  if (parts[0] === 192 && parts[1] === 168) return true
  return false
}

function isWireless (name) {
  return /wlan|wifi|wireless|无线/i.test(String(name || ''))
}

function isWired (name) {
  const lower = String(name || '').toLowerCase()
  if (isWireless(name)) return false
  return /ethernet|eth|以太/.test(lower)
}

function score (name, address) {
  let value = isPrivate(address) ? 100 : 0
  if (isWired(name)) value += 10
  else if (isWireless(name)) value += 5
  return value
}

function getLanAddress (interfaces) {
  const source = interfaces || os.networkInterfaces()
  const candidates = []
  for (const name of Object.keys(source)) {
    for (const addr of source[name] || []) {
      if (!isIPv4(addr.family) || addr.internal) continue
      if (isVirtual(name, addr.mac)) continue
      candidates.push({
        name,
        address: addr.address,
        mac: addr.mac,
        score: score(name, addr.address)
      })
    }
  }

  if (!candidates.length) {
    console.log('no usable LAN interface found')
    return null
  }

  candidates.sort((a, b) => b.score - a.score)
  const chosen = candidates[0]
  console.log(`LAN interface selected: ${chosen.name} ${chosen.address} (score ${chosen.score})`)
  return chosen.address
}

export default { getLanAddress }
export { getLanAddress }
