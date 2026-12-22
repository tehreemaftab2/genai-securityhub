import crypto from 'node:crypto'
import { simpleParser } from 'mailparser'

export interface ParsedEmlResult {
  subject: string
  from: string
  replyTo: string
  returnPath: string
  to: string
  date: string
  textBody: string
  spf: string
  dkim: string
  dmarc: string
  spoofingDetected: boolean
  spoofingReasons: string[]
  attachments: Array<{
    filename: string
    content_type: string
    size: number
    risky: boolean
    sha256: string
  }>
}

const RISKY_EXT = /\.(exe|scr|bat|cmd|ps1|vbs|js|jar|iso|hta|lnk|docm|xlsm|pptm|zip|rar|7z|dll|msi)$/i

function extractDomain(address: string): string {
  const m = (address || '').match(/@([A-Za-z0-9.-]+\.[A-Za-z]{2,})/)
  return m ? m[1].toLowerCase() : ''
}

function parseAuthResult(header: string, mechanism: 'spf' | 'dkim' | 'dmarc'): string {
  if (!header) return 'not present'
  const m = header.match(new RegExp(`${mechanism}\\s*=\\s*(pass|fail|softfail|neutral|none|temperror|permerror|bestguesspass)`, 'i'))
  return m ? m[1].toLowerCase() : 'not present'
}

export async function parseEmlBuffer(buffer: Buffer): Promise<ParsedEmlResult> {
  const parsed = await simpleParser(buffer)

  const from = parsed.from?.text || ''
  const to = Array.isArray(parsed.to) ? parsed.to.map((t) => t.text).join(', ') : parsed.to?.text || ''
  const replyTo = parsed.replyTo?.text || ''
  const returnPathHeader = parsed.headers.get('return-path')
  const returnPath = typeof returnPathHeader === 'string'
    ? returnPathHeader
    : (returnPathHeader as any)?.text || ''
  const authResultsRaw = String(parsed.headers.get('authentication-results') || '')
  const receivedSpf = String(parsed.headers.get('received-spf') || '')

  let spf = parseAuthResult(authResultsRaw, 'spf')
  if (spf === 'not present' && receivedSpf) {
    const m = receivedSpf.match(/^(pass|fail|softfail|neutral|none)/i)
    if (m) spf = m[1].toLowerCase()
  }
  const dkim = parseAuthResult(authResultsRaw, 'dkim')
  const dmarc = parseAuthResult(authResultsRaw, 'dmarc')

  const fromDom = extractDomain(from)
  const replyDom = extractDomain(replyTo)
  const returnDom = extractDomain(returnPath)
  const spoofingReasons: string[] = []

  if (fromDom && replyDom && fromDom !== replyDom) {
    spoofingReasons.push(`Reply-To domain (${replyDom}) does not match From domain (${fromDom}).`)
  }
  if (fromDom && returnDom && fromDom !== returnDom) {
    spoofingReasons.push(`Return-Path domain (${returnDom}) differs from From domain (${fromDom}).`)
  }
  if (spf === 'fail' || spf === 'softfail') {
    spoofingReasons.push(`SPF authentication returned ${spf}.`)
  }
  if (dkim === 'fail') {
    spoofingReasons.push('DKIM signature verification failed.')
  }
  if (dmarc === 'fail') {
    spoofingReasons.push('DMARC alignment check failed.')
  }

  const attachments = (parsed.attachments || []).map((att) => ({
    filename: att.filename || 'unnamed_attachment',
    content_type: att.contentType || 'application/octet-stream',
    size: att.size || att.content?.length || 0,
    risky: RISKY_EXT.test(att.filename || ''),
    sha256: crypto.createHash('sha256').update(att.content || Buffer.alloc(0)).digest('hex'),
  }))

  return {
    subject: parsed.subject || '(No subject)',
    from,
    replyTo,
    returnPath,
    to,
    date: parsed.date ? parsed.date.toISOString() : new Date().toISOString(),
    textBody: (parsed.text || '').slice(0, 12000),
    spf,
    dkim,
    dmarc,
    spoofingDetected: spoofingReasons.length > 0,
    spoofingReasons,
    attachments,
  }
}
