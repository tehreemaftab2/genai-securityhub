export type IndicatorType =
  | 'url'
  | 'domain'
  | 'ip'
  | 'sha256'
  | 'sha1'
  | 'md5'
  | 'email'
  | 'phone'
  | 'handle'

export interface ExtractedIndicator {
  type: IndicatorType
  value: string
  normalized: string
  label: string
  suspicious: boolean
  reason?: string
}

const TRACKING_PARAMS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'fbclid',
  'gclid',
  'igshid',
  'mc_cid',
  'mc_eid',
  'ref',
])

const SUSPICIOUS_TLDS = new Set([
  'xyz',
  'top',
  'click',
  'zip',
  'mov',
  'gq',
  'tk',
  'ml',
  'cf',
  'ga',
  'buzz',
  'rest',
  'support',
  'secure',
  'shop',
  'online',
  'live',
  'info',
  'icu',
  'cyou',
  'sbs',
  'monster',
])

const SHORTENER_DOMAINS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'rb.gy',
  'shorturl.at',
  'cutt.ly',
  'is.gd',
  'ow.ly',
  'goo.gl',
])

const BRAND_TOKENS = [
  'paypal',
  'microsoft',
  'outlook',
  'office365',
  'google',
  'gmail',
  'apple',
  'icloud',
  'amazon',
  'netflix',
  'whatsapp',
  'instagram',
  'facebook',
  'meta',
  'binance',
  'coinbase',
  'chase',
  'wells-fargo',
  'dhl',
  'fedex',
  'usps',
]

const TRUSTED_DOMAINS = new Set([
  'google.com',
  'gmail.com',
  'accounts.google.com',
  'microsoft.com',
  'login.microsoftonline.com',
  'outlook.com',
  'apple.com',
  'amazon.com',
  'paypal.com',
  'instagram.com',
  'facebook.com',
  'meta.com',
  'whatsapp.com',
  'virustotal.com',
  'github.com',
  'wazuh.com',
])

const SAFE_DOC_DOMAINS = ['.example', 'example.com', 'example.org', 'example.net']

export function defangRefang(input: string): string {
  return input
    .replace(/hxxps?:\/\//gi, (m) => m.toLowerCase().startsWith('hxxps') ? 'https://' : 'http://')
    .replace(/\[\.\]/g, '.')
    .replace(/\(\.\)/g, '.')
}

export function normalizeDomain(raw: string): string {
  let d = defangRefang(raw).trim().toLowerCase()
  d = d.replace(/^https?:\/\//, '').split('/')[0].split('?')[0].split('#')[0]
  d = d.replace(/:\d+$/, '').replace(/^www\./, '').replace(/\.$/, '')
  return d
}

export function normalizeUrl(raw: string): string | null {
  const cleaned = defangRefang(raw).trim().replace(/[),.;'"<>]+$/, '')
  try {
    const withScheme = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`
    const u = new URL(withScheme)
    u.hostname = u.hostname.toLowerCase().replace(/^www\./, '')
    for (const key of [...u.searchParams.keys()]) {
      if (TRACKING_PARAMS.has(key.toLowerCase())) {
        u.searchParams.delete(key)
      }
    }
    const sorted = new URLSearchParams([...u.searchParams.entries()].sort())
    u.search = sorted.toString()
    u.hash = ''
    if (u.pathname.length > 1) {
      u.pathname = u.pathname.replace(/\/+$/, '')
    }
    return u.toString()
  } catch {
    return null
  }
}

export function assessDomainSuspicion(domain: string): { suspicious: boolean; reason?: string } {
  const d = normalizeDomain(domain)
  if (!d) return { suspicious: false }

  if (SAFE_DOC_DOMAINS.some((s) => d.endsWith(s))) {
    return { suspicious: true, reason: 'Reserved test/example domain indicator' }
  }
  if (SHORTENER_DOMAINS.has(d)) {
    return { suspicious: true, reason: 'URL shortener hides final destination' }
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(d)) {
    return { suspicious: true, reason: 'Raw IP address used in place of domain name' }
  }
  if (d.includes('xn--')) {
    return { suspicious: true, reason: 'Punycode/IDN homograph domain detected' }
  }

  const parts = d.split('.')
  const tld = parts[parts.length - 1]
  const baseDomain = parts.slice(-2).join('.')
  const reasons: string[] = []

  if (SUSPICIOUS_TLDS.has(tld)) {
    reasons.push(`High-abuse TLD (.${tld})`)
  }
  if (parts.length >= 4) {
    reasons.push('Deeply nested subdomain structure')
  }
  if ((d.match(/-/g) || []).length >= 2) {
    reasons.push('Multiple hyphens common in lookalike domains')
  }
  if (/(login|verify|secure|account|update|wallet|reset|support|bonus|claim|otp|billing|auth)/i.test(d)) {
    reasons.push('Credential/urgency keyword in domain name')
  }
  for (const brand of BRAND_TOKENS) {
    if (d.includes(brand) && !TRUSTED_DOMAINS.has(baseDomain)) {
      reasons.push(`Potential brand impersonation (${brand})`)
      break
    }
  }
  if (/(paypa1|g00gle|rnicrosoft|micros0ft|amaz0n|faceb00k|lnstagram|whatsap[^p])/i.test(d)) {
    reasons.push('Typosquatting character substitution detected')
  }

  if (reasons.length > 0) {
    return { suspicious: true, reason: reasons.join('; ') }
  }
  return { suspicious: false }
}

export function extractIndicators(text: string): ExtractedIndicator[] {
  const refanged = defangRefang(text || '')
  const map = new Map<string, ExtractedIndicator>()

  const add = (ind: ExtractedIndicator) => {
    const key = `${ind.type}:${ind.normalized}`
    if (!map.has(key)) map.set(key, ind)
  }

  // URLs
  const urlMatches = refanged.match(/\bhttps?:\/\/[^\s<>"'`]+/gi) || []
  for (const raw of urlMatches) {
    const norm = normalizeUrl(raw)
    if (!norm) continue
    const domain = normalizeDomain(norm)
    const domainCheck = assessDomainSuspicion(domain)
    const urlSuspicious =
      domainCheck.suspicious ||
      /@/.test(raw) ||
      /http:\/\//i.test(raw) ||
      /(login|verify|reset|otp|claim|gift|wallet|invoice|secure)/i.test(norm)
    add({
      type: 'url',
      value: raw.replace(/[),.;'"<>]+$/, ''),
      normalized: norm,
      label: domain,
      suspicious: urlSuspicious,
      reason: domainCheck.reason || (urlSuspicious ? 'Suspicious URL pattern or insecure scheme' : undefined),
    })
    if (domain && domain.includes('.')) {
      add({
        type: 'domain',
        value: domain,
        normalized: domain,
        label: domain,
        suspicious: domainCheck.suspicious,
        reason: domainCheck.reason,
      })
    }
  }

  // Emails
  const emailMatches = refanged.match(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g) || []
  for (const raw of emailMatches) {
    const email = raw.toLowerCase()
    const dom = email.split('@')[1]
    const dc = assessDomainSuspicion(dom)
    add({
      type: 'email',
      value: email,
      normalized: email,
      label: dom,
      suspicious: dc.suspicious,
      reason: dc.reason,
    })
    if (dom) {
      add({
        type: 'domain',
        value: dom,
        normalized: dom,
        label: dom,
        suspicious: dc.suspicious,
        reason: dc.reason,
      })
    }
  }

  // Bare domains (exclude ones already captured as part of email/url filenames)
  const domainMatches = refanged.match(/\b(?:[a-zA-Z0-9-]+\.)+(?:com|org|net|io|co|xyz|top|click|zip|mov|info|online|shop|support|secure|live|example|gov|edu|uk|pk|de|ru|cn|tk|ml|ga|cf|gq|buzz|sbs|icu|cyou)\b/gi) || []
  for (const raw of domainMatches) {
    const dom = normalizeDomain(raw)
    if (dom.length < 4) continue
    if ([...map.values()].some((x) => x.type === 'domain' && x.normalized === dom)) continue
    const dc = assessDomainSuspicion(dom)
    add({
      type: 'domain',
      value: dom,
      normalized: dom,
      label: dom,
      suspicious: dc.suspicious,
      reason: dc.reason,
    })
  }

  // IPv4
  const ipMatches = refanged.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g) || []
  for (const ip of ipMatches) {
    const parts = ip.split('.').map(Number)
    if (parts.some((p) => p < 0 || p > 255)) continue
    const isPrivate =
      parts[0] === 10 ||
      parts[0] === 127 ||
      (parts[0] === 192 && parts[1] === 168) ||
      (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31)
    const isDoc =
      (parts[0] === 192 && parts[1] === 0 && parts[2] === 2) ||
      (parts[0] === 198 && parts[1] === 51 && parts[2] === 100) ||
      (parts[0] === 203 && parts[1] === 0 && parts[2] === 113)
    add({
      type: 'ip',
      value: ip,
      normalized: ip,
      label: isPrivate ? 'Private IP' : isDoc ? 'Documentation IP' : 'Public IP',
      suspicious: !isPrivate,
      reason: isPrivate ? undefined : isDoc ? 'Reserved documentation range IP' : 'External IPv4 address',
    })
  }

  // Hashes (SHA-256, SHA-1, MD5)
  const sha256Matches = refanged.match(/\b[a-fA-F0-9]{64}\b/g) || []
  for (const h of sha256Matches) {
    add({ type: 'sha256', value: h.toLowerCase(), normalized: h.toLowerCase(), label: 'SHA-256 hash', suspicious: false })
  }
  const sha1Matches = refanged.match(/\b[a-fA-F0-9]{40}\b/g) || []
  for (const h of sha1Matches) {
    add({ type: 'sha1', value: h.toLowerCase(), normalized: h.toLowerCase(), label: 'SHA-1 hash', suspicious: false })
  }
  const md5Matches = refanged.match(/\b[a-fA-F0-9]{32}\b/g) || []
  for (const h of md5Matches) {
    add({ type: 'md5', value: h.toLowerCase(), normalized: h.toLowerCase(), label: 'MD5 hash', suspicious: false })
  }

  // Phone numbers
  const phoneMatches = refanged.match(/(?:\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/g) || []
  for (const p of phoneMatches) {
    const digits = p.replace(/\D/g, '')
    if (digits.length < 10 || digits.length > 15) continue
    add({ type: 'phone', value: p.trim(), normalized: digits, label: 'Phone number', suspicious: false })
  }

  // Social handles (@handle, ignoring emails)
  const handleMatches = refanged.match(/(?:^|\s)@([A-Za-z0-9_.]{3,30})/g) || []
  for (const raw of handleMatches) {
    const handle = raw.trim().toLowerCase()
    add({ type: 'handle', value: handle, normalized: handle, label: 'Social handle', suspicious: false })
  }

  return [...map.values()]
}

export interface HeuristicSignal {
  category: string
  label: string
  severity: 'Critical' | 'High' | 'Medium' | 'Low'
  weight: number
  evidence: string
}

export function analyzeThreatSignals(
  text: string,
  platform: string,
  indicators: ExtractedIndicator[],
): {
  signals: HeuristicSignal[]
  score: number
  riskLevel: 'Critical' | 'High' | 'Medium' | 'Low'
  confidence: number
  classification: string
  verdict: 'Confirmed Malicious' | 'Suspicious' | 'Unverified' | 'Low Risk'
  recommendations: string[]
} {
  const lower = (text || '').toLowerCase()
  const signals: HeuristicSignal[] = []

  const patterns: Array<{
    regex: RegExp
    category: string
    label: string
    severity: HeuristicSignal['severity']
    weight: number
  }> = [
    {
      regex: /\b(otp|one[- ]time password|verification code|6[- ]digit code|send (me )?(the )?code|share code)\b/i,
      category: 'OTP Scam',
      label: 'OTP / verification code harvesting language',
      severity: 'High',
      weight: 30,
    },
    {
      regex: /\b(wire transfer|gift card|crypto|usdt|bitcoin|urgent payment|invoice overdue|bank details changed|new account number|send money|easypaisa|jazzcash)\b/i,
      category: 'Payment Fraud',
      label: 'Urgent payment, wire, crypto, or gift-card lure',
      severity: 'High',
      weight: 28,
    },
    {
      regex: /\b(won a prize|congratulations.*winner|lottery|lucky draw|free iphone|claim your reward|cash prize|airdrop|guaranteed profit|double your money)\b/i,
      category: 'Prize / Investment Scam',
      label: 'Unrealistic prize, lottery, or guaranteed return promise',
      severity: 'High',
      weight: 26,
    },
    {
      regex: /\b(password (expir|reset)|account (suspended|locked|disabled|compromised)|verify your (identity|account)|unusual sign[- ]in|login immediately|click here to verify|confirm credentials)\b/i,
      category: 'Phishing / Credential Theft',
      label: 'Account suspension or credential verification pressure',
      severity: 'High',
      weight: 27,
    },
    {
      regex: /\b(ceo|director|hr department|it helpdesk|payroll|confidential task|are you at your desk|need a favor urgently)\b/i,
      category: 'BEC / Impersonation',
      label: 'Executive, HR, or IT support impersonation pattern',
      severity: 'Medium',
      weight: 20,
    },
    {
      regex: /\b(urgent|immediately|within 24 hours|act now|final notice|last warning|expires today|limited time)\b/i,
      category: 'Social Engineering',
      label: 'Artificial urgency / pressure tactic',
      severity: 'Medium',
      weight: 14,
    },
    {
      regex: /\.(exe|scr|bat|cmd|ps1|vbs|js|jar|iso|hta|lnk|zip|rar|7z|docm|xlsm)\b/i,
      category: 'Malware Indicator',
      label: 'Executable, script, archive, or macro-enabled attachment reference',
      severity: 'High',
      weight: 25,
    },
    {
      regex: /\b(blue badge|copyright violation|page will be deleted|trademark infringement|meta support|instagram support|facebook security team)\b/i,
      category: 'Social Platform Scam',
      label: 'Fake Meta / copyright-violation takedown lure',
      severity: 'High',
      weight: 28,
    },
    {
      regex: /\b(dm for|whatsapp me at|telegram|contact admin on)\b/i,
      category: 'Off-Platform Redirect',
      label: 'Attempts to move conversation off-platform',
      severity: 'Medium',
      weight: 12,
    },
  ]

  for (const p of patterns) {
    const match = lower.match(p.regex)
    if (match) {
      signals.push({
        category: p.category,
        label: p.label,
        severity: p.severity,
        weight: p.weight,
        evidence: `Matched phrase: "${match[0]}"`,
      })
    }
  }

  const suspiciousInds = indicators.filter((i) => i.suspicious)
  for (const ind of suspiciousInds.slice(0, 6)) {
    const w = ind.type === 'url' ? 22 : ind.type === 'domain' ? 16 : 12
    signals.push({
      category: 'Suspicious Indicator',
      label: `Suspicious ${ind.type.toUpperCase()}: ${ind.value.slice(0, 80)}`,
      severity: ind.reason?.includes('impersonation') || ind.reason?.includes('Typosquatting') ? 'High' : 'Medium',
      weight: w,
      evidence: ind.reason || 'Flagged by indicator heuristics',
    })
  }

  const hasShortener = indicators.some((i) => i.type === 'domain' && SHORTENER_DOMAINS.has(i.normalized))
  if (hasShortener) {
    signals.push({
      category: 'Obfuscated Link',
      label: 'Shortened URL conceals true destination',
      severity: 'Medium',
      weight: 14,
      evidence: 'URL shortener domain extracted from content',
    })
  }

  const rawScore = signals.reduce((sum, s) => sum + s.weight, 0)
  const score = Math.min(98, rawScore)
  const riskLevel: 'Critical' | 'High' | 'Medium' | 'Low' =
    score >= 75 ? 'Critical' : score >= 50 ? 'High' : score >= 25 ? 'Medium' : 'Low'

  const topCategory =
    signals.sort((a, b) => b.weight - a.weight)[0]?.category ||
    (indicators.length > 0 ? 'Unverified Indicator Review' : 'Benign / Low Signal')

  const verdict: 'Confirmed Malicious' | 'Suspicious' | 'Unverified' | 'Low Risk' =
    score >= 60 ? 'Suspicious' : score >= 25 ? 'Suspicious' : indicators.length > 0 ? 'Unverified' : 'Low Risk'

  const confidence = Math.min(
    94,
    Math.max(
      38,
      40 + signals.length * 10 + (suspiciousInds.length > 0 ? 12 : 0),
    ),
  )

  const recommendations = buildRecommendations(topCategory, riskLevel, platform, suspiciousInds.length > 0)

  return {
    signals,
    score,
    riskLevel,
    confidence,
    classification: topCategory,
    verdict,
    recommendations,
  }
}

function buildRecommendations(
  category: string,
  riskLevel: string,
  platform: string,
  hasSuspiciousLinks: boolean,
): string[] {
  const recs: string[] = []
  if (hasSuspiciousLinks) {
    recs.push('Do not click extracted links; verify URLs via VirusTotal or an isolated sandbox.')
  }
  if (category.includes('OTP')) {
    recs.push('Never share OTP or 2FA codes. Immediately rotate your password if a code was disclosed.')
  }
  if (category.includes('Payment') || category.includes('BEC')) {
    recs.push('Verify payment or bank-account change requests using a trusted out-of-band phone number.')
  }
  if (category.includes('Phishing') || category.includes('Credential')) {
    recs.push('Check account login sessions, revoke suspicious tokens, and enforce phishing-resistant MFA.')
  }
  if (category.includes('Malware')) {
    recs.push('Quarantine any attachment immediately; do not open macro-enabled documents or executables.')
  }
  if (category.includes('Impersonation') || category.includes('Social')) {
    recs.push(`Report the impersonating account directly inside ${platform} and warn affected contacts.`)
  }
  if (riskLevel === 'Critical' || riskLevel === 'High') {
    recs.push('Check the Unified Threat Correlation view to see if the same indicators appeared on other platforms.')
  }
  if (recs.length === 0) {
    recs.push('No high-confidence malicious pattern was detected. Keep monitoring and verify the sender independently if unexpected.')
  }
  return recs
}
