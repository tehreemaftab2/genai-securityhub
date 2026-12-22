import { MessageSquare } from 'lucide-react'
import DomainScannerWorkspace from '../components/security/DomainScannerWorkspace.jsx'

export default function WhatsAppSecurity() {
  return (
    <DomainScannerWorkspace
      platform="WhatsApp"
      eyebrow="WhatsApp Security"
      title="WhatsApp Message & Scam Protection"
      description="Analyze copied WhatsApp messages, forwarded links, and chat screenshots (OCR) for OTP scams, fake prizes, payment fraud, impersonation, and phishing domains."
      icon={MessageSquare}
      apiNotice="Privacy boundary: Sentinel AI does NOT access private personal WhatsApp chats via unsupported APIs. Use manual text/screenshot analysis, or connect the official WhatsApp Business Cloud API within Meta integration where authorized."
      placeholder="Paste copied WhatsApp message, forwarded link, or suspicious OTP/payment request…"
      checksList={[
        '6-digit OTP & account takeover scam detection',
        'Fake prize, lottery, job & crypto investment lure detection',
        'Suspicious shortened URLs, lookalike domains & payment fraud checks',
        'Screenshot upload with Gemini Vision OCR when configured',
        'Cross-platform correlation linking WhatsApp URLs to Email & social threats',
      ]}
    />
  )
}
