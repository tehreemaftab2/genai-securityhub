/**
 * Channel-aware remediation guidance.
 *
 * Every action in this file is a simulation label. It never contains a real
 * address, account, host or provider integration. The generated text is used
 * only to explain a proposed academic demonstration response.
 */

const DEFAULT_GUIDANCE = {
  channelLabel: 'Security',
  proposedActions: [
    'Review the alert context with the analyst on duty.',
    'Document the investigation findings before any simulated action.',
  ],
  sensitiveAction: 'Simulated containment action',
  prompt:
    'Suspicious activity detected. Do you want to simulate a containment action?',
  outcome: 'The simulated containment action would be recorded in the audit log.',
}

export const CHANNEL_GUIDANCE = {
  Email: {
    channelLabel: 'Email',
    proposedActions: [
      'Review the sender, reply-to address and message headers.',
      'Flag the phishing message in the simulation.',
      'Recommend a credential reset if compromise is suspected.',
    ],
    sensitiveAction: 'Simulated phishing message flag',
    prompt:
      'Suspicious email activity detected. Do you want to simulate flagging this phishing message?',
    outcome:
      'The synthetic phishing message would be flagged and the sender queued for review.',
  },
  WhatsApp: {
    channelLabel: 'WhatsApp',
    proposedActions: [
      'Report the suspicious communication in the simulation.',
      'Warn the targeted user and reinforce the OTP policy.',
      'Remind the user to never share one-time passwords.',
    ],
    sensitiveAction: 'Simulated message report',
    prompt:
      'Suspicious messaging activity detected. Do you want to simulate reporting this message?',
    outcome:
      'The synthetic WhatsApp message would be reported and the targeted user notified in the simulation.',
  },
  Identity: {
    channelLabel: 'Identity',
    proposedActions: [
      'Review the login activity and unfamiliar device context.',
      'Revoke suspicious sessions in the simulation.',
      'Recommend an immediate password reset.',
    ],
    sensitiveAction: 'Simulated IP block',
    prompt:
      'Suspicious identity activity detected. Do you want to simulate blocking this IP?',
    outcome:
      'The fictional source address would be blocked and the session reviewed in the simulation.',
  },
  Network: {
    channelLabel: 'Network',
    proposedActions: [
      'Investigate the suspicious traffic pattern and source.',
      'Confirm the affected account and the observed timeframe.',
      'Simulate IP blocking only with explicit analyst approval.',
    ],
    sensitiveAction: 'Simulated IP block',
    prompt:
      'Suspicious network activity detected. Do you want to simulate blocking this IP?',
    outcome:
      'The fictional source address would be blocked at the simulated perimeter.',
  },
  Cloud: {
    channelLabel: 'Cloud',
    proposedActions: [
      'Review the suspicious access and granted scopes.',
      'Recommend session revocation in the simulation.',
      'Confirm whether the third-party application should be removed.',
    ],
    sensitiveAction: 'Simulated account restriction',
    prompt:
      'Suspicious cloud access detected. Do you want to simulate restricting this account?',
    outcome:
      'The synthetic cloud account would be restricted and its active sessions reviewed.',
  },
  Endpoint: {
    channelLabel: 'Endpoint',
    proposedActions: [
      'Recommend an endpoint investigation on the affected workstation.',
      'Preserve the synthetic file and process evidence.',
      'Simulate device isolation only after explicit analyst approval.',
    ],
    sensitiveAction: 'Simulated device isolation',
    prompt:
      'Suspicious endpoint activity detected. Do you want to simulate isolating this device?',
    outcome:
      'The fictional workstation would be isolated from the simulated network.',
  },
}

export function getChannelGuidance(channel) {
  return CHANNEL_GUIDANCE[channel] ?? DEFAULT_GUIDANCE
}

export function getRemediationTier(riskLevel) {
  if (riskLevel === 'Low') return 'low'
  if (riskLevel === 'Medium') return 'medium'
  if (riskLevel === 'High' || riskLevel === 'Critical') return 'high'
  return 'medium'
}

export function getRemediationPlan(alert) {
  const guidance = getChannelGuidance(alert?.channel)
  const tier = getRemediationTier(alert?.risk_level)

  const recommendedAction =
    tier === 'low'
      ? 'Automatic low-risk resolution'
      : tier === 'medium'
        ? `${guidance.channelLabel} alert analyst review`
        : guidance.sensitiveAction

  return {
    tier,
    guidance,
    recommendedAction,
    sensitiveAction: guidance.sensitiveAction,
    prompt: guidance.prompt,
    outcome: guidance.outcome,
  }
}

export const TIER_META = {
  low: {
    label: 'Low risk',
    tone: 'success',
    policy: 'Auto-resolution simulation allowed',
  },
  medium: {
    label: 'Medium risk',
    tone: 'warning',
    policy: 'Analyst review — no sensitive auto-execution',
  },
  high: {
    label: 'High / Critical risk',
    tone: 'critical',
    policy: 'Explicit analyst approval required',
  },
}
