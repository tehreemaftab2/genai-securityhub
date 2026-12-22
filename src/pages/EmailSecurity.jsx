import { Mail } from 'lucide-react'
import DomainScannerWorkspace from '../components/security/DomainScannerWorkspace.jsx'

export default function EmailSecurity() {
  return (
    <DomainScannerWorkspace
      platform="Email"
      eyebrow="Email Security"
      title="Email & Header Forensics"
      description="Analyze suspicious emails manually, inspect raw .eml files with SPF/DKIM/DMARC verification, run screenshot OCR, and connect authorized Gmail API or Microsoft Graph (Outlook) accounts."
      icon={Mail}
      allowEml
      apiNotice="Gmail API (Google OAuth 2.0) and Microsoft Graph (Outlook) access only accounts you explicitly authorize. Without OAuth credentials, full manual analysis, .eml forensics, and correlation remain active."
      placeholder="Paste email headers, sender, subject, body, or suspicious links…"
      checksList={[
        'Gmail API & Microsoft Graph OAuth 2.0 integration support',
        'Safe in-memory .eml MIME parsing (attachments hashed, never executed)',
        'SPF, DKIM, DMARC & Reply-To / Return-Path spoofing checks',
        'BEC, wire fraud, credential phishing & lookalike domain detection',
        'Automatic correlation with WhatsApp, Instagram & Facebook indicators',
      ]}
    />
  )
}
