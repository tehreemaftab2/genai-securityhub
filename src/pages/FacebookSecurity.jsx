import { Globe } from 'lucide-react'
import DomainScannerWorkspace from '../components/security/DomainScannerWorkspace.jsx'

export default function FacebookSecurity() {
  return (
    <DomainScannerWorkspace
      platform="Facebook"
      eyebrow="Facebook Security"
      title="Facebook Page & Messenger Protection"
      description="Monitor authorized Facebook Business Pages and eligible Messenger integrations via official Meta APIs, plus scan suspicious Page links, posts, comments, scam messages, and screenshots manually."
      icon={Globe}
      apiNotice="Official Meta Graph API integration supports authorized Business Pages and eligible Messenger permissions only. Manual scanning covers any copied message, Page URL, comment, or screenshot."
      placeholder="Paste Facebook Messenger text, Page URL, scam comment, or fake security notice…"
      checksList={[
        'Fake Page, Meta Security takedown & trademark-violation phishing checks',
        'Marketplace/payment fraud & prize-claim scam detection',
        'Suspicious Page links, shortened URLs & credential harvesting analysis',
        'Screenshot upload with OCR for Messenger and Page inspection',
        'Cross-platform correlation linking Facebook IOCs to unified threat incidents',
      ]}
    />
  )
}
