import { ScanSearch } from 'lucide-react'
import DomainScannerWorkspace from '../components/security/DomainScannerWorkspace.jsx'

export default function UnifiedScanner() {
  return (
    <DomainScannerWorkspace
      platform="Scanner"
      eyebrow="Unified Manual Scanner"
      title="Multi-Format Security Scanner"
      description="Submit pasted messages, email content, .eml files, screenshots (OCR), URLs, domains, IP addresses, SHA-256/SHA-1/MD5 file hashes, or social profile links for unified threat analysis and cross-platform correlation."
      icon={ScanSearch}
      allowEml
      allowPlatformSelect
      placeholder="Paste any text, message, URL, domain, IP address, file hash, or social profile link…"
      checksList={[
        'Normalizes URLs (strips tracking params) & refangs hxxp/[.] indicators',
        'Extracts domains, IPs, emails, phones, handles & file hashes',
        'Safe .eml parsing & image OCR (uploads are never executed)',
        'Automatic VirusTotal API v3 enrichment when configured',
        'Matches overlapping indicators across all platforms to prevent duplicate incidents',
      ]}
    />
  )
}
