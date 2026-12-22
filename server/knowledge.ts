export interface KnowledgeDoc {
  id: string
  title: string
  reference: string
  keywords: string[]
  content: string
}

export const KNOWLEDGE_BASE: KnowledgeDoc[] = [
  {
    id: 'knowledge:phishing',
    title: 'Phishing & Credential Theft — Response Playbook',
    reference: 'phishing.md',
    keywords: ['phishing', 'credential', 'login', 'spoof', 'link', 'password', 'spf', 'dkim', 'dmarc'],
    content:
      'Phishing attacks impersonate trusted brands, IT helpdesks, or executives to steal credentials or trigger fraudulent actions. Key indicators include mismatched Reply-To and From domains, failed SPF/DKIM/DMARC authentication, lookalike/punycode domains, URL shorteners, and urgent account-suspension language. Response steps: 1) Do not click links or enter credentials. 2) Preserve raw .eml headers and inspect Authentication-Results. 3) Search across Email, WhatsApp, Instagram, and Facebook for the same normalized domain. 4) Submit suspicious URLs/hashes to VirusTotal. 5) Reset compromised credentials, revoke active sessions, and enforce MFA.',
  },
  {
    id: 'knowledge:bec',
    title: 'Business Email Compromise (BEC) & Payment Fraud',
    reference: 'bec.md',
    keywords: ['bec', 'invoice', 'wire', 'payment', 'ceo', 'payroll', 'bank', 'gift card'],
    content:
      'BEC attacks rely on executive impersonation, lookalike domains, or hijacked vendor accounts to redirect wire transfers, update payroll details, or purchase gift cards. Often they contain no malware or malicious links. Mitigation: Always verify financial changes out-of-band using a previously known phone number, flag Reply-To mismatches, enforce DMARC p=reject, and require dual approval for wire transfers.',
  },
  {
    id: 'knowledge:whatsapp',
    title: 'WhatsApp OTP Scams & Social Engineering Defense',
    reference: 'whatsapp.md',
    keywords: ['whatsapp', 'otp', 'code', 'prize', 'lottery', 'forwarded', 'scam', 'crypto'],
    content:
      'Common WhatsApp threats include 6-digit OTP account-takeover lures, fake prize/job/lottery links, payment-request fraud, and forwarded phishing domains. Note: Personal private WhatsApp chats cannot be accessed via unsupported APIs; Sentinel AI analyzes user-submitted messages, screenshots (via OCR), and authorized WhatsApp Business Cloud API events. Response: Never share OTP codes, enable two-step verification PIN in WhatsApp, check shared URLs in the Unified Scanner, and verify cross-platform overlap.',
  },
  {
    id: 'knowledge:social',
    title: 'Instagram & Facebook Impersonation, Scam DMs & Page Fraud',
    reference: 'social-platforms.md',
    keywords: ['instagram', 'facebook', 'meta', 'page', 'impersonation', 'copyright', 'bio', 'dm', 'fake profile'],
    content:
      'Attackers create fake Instagram profiles and Facebook Pages or send copyright-violation takedown lures containing credential-harvesting links. Bio links often point to shortened URLs or lookalike domains also circulated over Email and WhatsApp. Use only official Meta Graph APIs for authorized Business/Creator accounts and Facebook Pages, or scan screenshots, messages, URLs, and profile links manually. Never trust copyright notices sent via unofficial DMs.',
  },
  {
    id: 'knowledge:correlation',
    title: 'Cross-Platform Threat Correlation Methodology',
    reference: 'correlation.md',
    keywords: ['correlate', 'correlation', 'cross-platform', 'campaign', 'unified', 'indicator', 'ioc', 'duplicate'],
    content:
      'Sentinel AI links observations across Gmail, Outlook, WhatsApp, Instagram, and Facebook using normalized evidence rather than guesswork: exact URL match (tracking parameters stripped), exact domain match, exact IP match, SHA-256/SHA-1/MD5 file-hash match, and sender identity match. Each correlated group produces a single unified threat incident preserving every individual observation, timestamp, platform, confidence score, and Threat Graph link to eliminate duplicate alert fatigue.',
  },
  {
    id: 'knowledge:malware',
    title: 'Malware Indicators & Safe File Handling',
    reference: 'malware.md',
    keywords: ['malware', 'ransomware', 'executable', 'hash', 'sha256', 'attachment', 'macro', 'virus', 'trojan'],
    content:
      'Never execute suspicious attachments or downloaded scripts. Sentinel AI inspects uploaded .eml files and screenshots safely without execution, extracting attachment metadata and file hashes for reputation lookup via VirusTotal API v3. Flag high-risk extensions (.exe, .scr, .bat, .ps1, .vbs, .iso, .lnk, .docm, .xlsm) and correlate SHA-256 hashes across incidents.',
  },
  {
    id: 'knowledge:endpoint',
    title: 'Endpoint Monitoring & Wazuh Event Triage',
    reference: 'endpoint-wazuh.md',
    keywords: ['wazuh', 'endpoint', 'login', 'failed', 'ssh', 'brute force', 'windows', 'agent', 'host'],
    content:
      'Wazuh provides authorized host-based intrusion detection, failed authentication monitoring, malware alerts, and Windows Event Log visibility. Always verify the Wazuh agent is installed and actively connected before treating endpoint telemetry as live. Triage rule levels >= 10 immediately, especially repeated failed logins followed by success or suspicious PowerShell execution.',
  },
  {
    id: 'knowledge:email-auth',
    title: 'Email Header Forensics: SPF, DKIM & DMARC',
    reference: 'email-auth.md',
    keywords: ['spf', 'dkim', 'dmarc', 'header', 'eml', 'mime', 'reply-to', 'return-path', 'received'],
    content:
      'Analyzing raw .eml MIME headers reveals sender authenticity. SPF validates whether the sending server IP is authorized by the sender domain. DKIM verifies cryptographic message integrity. DMARC enforces policy alignment between From, SPF, and DKIM. Mismatches between From, Reply-To, and Return-Path combined with SPF/DKIM/DMARC fail or softfail are strong spoofing indicators.',
  },
  {
    id: 'knowledge:incident-response',
    title: 'Incident Investigation & Containment Workflow',
    reference: 'incident-response.md',
    keywords: ['incident', 'response', 'contain', 'remediate', 'escalate', 'triage', 'timeline', 'evidence'],
    content:
      'Follow the structured SOC workflow: 1) Validate evidence and distinguish Confirmed Malicious vs Suspicious vs Unverified findings. 2) Identify affected entities and platforms in the Threat Graph. 3) Reconstruct chronological attack timelines. 4) Record analyst-approved containment actions with full audit trails. 5) Generate structured CSV/JSON/printable incident reports and apply data-retention policies.',
  },
]
