/**
 * Synthetic demonstration alerts for the Sentinel AI dashboard.
 *
 * Every identity, domain, message and IP address below is fictional and safe
 * for UI demonstrations. No live telemetry is used.
 *
 * CASE A — one actor (ATTACKER_X) targeting one victim (VICTIM_001) through an
 * escalating sequence: phishing email, WhatsApp OTP request, suspicious login.
 *
 * CASE B — three unrelated alerts with distinct actors, victims and channels.
 */
export const dummyAlerts = [
  // CASE A — linked attacker and victim.
  {
    id: 'ALT-1001',
    attacker_id: 'ATTACKER_X',
    victim_id: 'VICTIM_001',
    channel: 'Email',
    timestamp: '2026-03-12T09:14:00Z',
    title: 'Credential phishing email impersonating IT support',
    summary:
      'A fictional helpdesk message asked the recipient to re-authenticate through a lookalike portal hosted on account-verify.example.',
    risk_level: 'High',
    status: 'Resolved',
    source: 'Email Security Gateway',
    confidence: 96,
  },
  {
    id: 'ALT-1002',
    attacker_id: 'ATTACKER_X',
    victim_id: 'VICTIM_001',
    channel: 'WhatsApp',
    timestamp: '2026-03-12T09:41:00Z',
    title: 'WhatsApp message requesting a one-time password',
    summary:
      'A synthetic WhatsApp account posing as IT support claimed a payroll update required the recipient to read back a one-time code.',
    risk_level: 'High',
    status: 'Investigating',
    source: 'Employee Report',
    confidence: 84,
  },
  {
    id: 'ALT-1003',
    attacker_id: 'ATTACKER_X',
    victim_id: 'VICTIM_001',
    channel: 'Identity',
    timestamp: '2026-03-12T10:03:00Z',
    title: 'Suspicious sign-in from an unfamiliar IP address',
    summary:
      'A successful sign-in to the identity provider originated from 198.51.100.42 (fictional) using a device not seen before.',
    risk_level: 'Critical',
    status: 'Open',
    source: 'Identity Provider',
    confidence: 72,
  },

  // CASE B — unrelated actors, victims, channels and timestamps.
  {
    id: 'ALT-1004',
    attacker_id: 'ATTACKER_Y',
    victim_id: 'VICTIM_002',
    channel: 'Network',
    timestamp: '2026-03-11T22:10:00Z',
    title: 'Burst of failed VPN authentications',
    summary:
      'Forty-two failed VPN logins were observed from 192.0.2.45 (fictional) against a single account in under five minutes.',
    risk_level: 'Medium',
    status: 'Resolved',
    source: 'VPN Gateway',
    confidence: 88,
  },
  {
    id: 'ALT-1005',
    attacker_id: 'ATTACKER_Z',
    victim_id: 'VICTIM_003',
    channel: 'Cloud',
    timestamp: '2026-03-11T16:47:00Z',
    title: 'Unsolicited OAuth consent grant to a third-party app',
    summary:
      'A newly registered application received read access to mail and files after a user approved a synthetic consent prompt.',
    risk_level: 'Critical',
    status: 'Investigating',
    source: 'Cloud Access Security Broker',
    confidence: 93,
  },
  {
    id: 'ALT-1006',
    attacker_id: 'ATTACKER_W',
    victim_id: 'VICTIM_004',
    channel: 'Endpoint',
    timestamp: '2026-03-12T08:56:00Z',
    title: 'Macro dropper blocked on finance workstation',
    summary:
      'Endpoint protection quarantined a synthetic Office document that attempted to download a payload from updates.example.',
    risk_level: 'Low',
    status: 'Resolved',
    source: 'Endpoint Detection & Response',
  },
]

export default dummyAlerts
