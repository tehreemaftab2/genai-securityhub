import { Camera } from 'lucide-react'
import DomainScannerWorkspace from '../components/security/DomainScannerWorkspace.jsx'

export default function InstagramSecurity() {
  return (
    <DomainScannerWorkspace
      platform="Instagram"
      eyebrow="Instagram Security"
      title="Instagram Profile & DM Threat Detection"
      description="Analyze authorized Instagram Business/Creator accounts via official Meta Graph APIs, or manually scan suspicious DMs, scam comments, bio links, profile URLs, and screenshots."
      icon={Camera}
      apiNotice="Official Meta Graph API access applies only to authorized Instagram Business/Creator accounts within granted permissions. Manual screenshot, DM, URL, and profile-link scanning is always available."
      placeholder="Paste Instagram DM, scam comment, bio text, profile link, or suspicious @handle…"
      checksList={[
        'Fake Meta/Instagram copyright takedown & blue-badge phishing lures',
        'Impersonation handle & suspicious bio link analysis',
        'Scam comment & off-platform redirect detection',
        'Screenshot upload with OCR for DM and profile inspection',
        'Correlates bio/DM domains directly against Gmail, Outlook & WhatsApp threats',
      ]}
    />
  )
}
