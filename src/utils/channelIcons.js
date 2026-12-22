import {
  Activity,
  Cloud,
  Fingerprint,
  Mail,
  MessageSquare,
  Monitor,
  Network,
} from 'lucide-react'

/**
 * Channel → Lucide icon mapping shared by graph nodes and the details panel.
 */
export const CHANNEL_ICONS = {
  Email: Mail,
  WhatsApp: MessageSquare,
  Identity: Fingerprint,
  Network: Network,
  Cloud: Cloud,
  Endpoint: Monitor,
}

export function getChannelIcon(channel) {
  return CHANNEL_ICONS[channel] ?? Activity
}
