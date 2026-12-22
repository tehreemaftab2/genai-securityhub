import {
  Camera,
  FileText,
  FolderSearch,
  GitBranch,
  Globe,
  Laptop,
  LayoutDashboard,
  Link2,
  Mail,
  MessageSquare,
  Network,
  ScanSearch,
  Settings,
  Share2,
  ShieldAlert,
  Sparkles,
  Wrench,
} from 'lucide-react'

/**
 * Organized navigation across all 15 Sentinel AI platform modules.
 */
export const navSections = [
  {
    title: 'Overview',
    items: [
      {
        name: 'Dashboard',
        to: '/',
        icon: LayoutDashboard,
        label: 'Operations overview',
        end: true,
      },
    ],
  },
  {
    title: 'Security Domains',
    items: [
      {
        name: 'Email Security',
        to: '/email-security',
        icon: Mail,
        label: 'Gmail, Outlook & .eml forensics',
      },
      {
        name: 'WhatsApp Security',
        to: '/whatsapp-security',
        icon: MessageSquare,
        label: 'Messages, OCR & scam detection',
      },
      {
        name: 'Instagram Security',
        to: '/instagram-security',
        icon: Camera,
        label: 'Profiles, DMs & Meta Graph',
      },
      {
        name: 'Facebook Security',
        to: '/facebook-security',
        icon: Globe,
        label: 'Pages, comments & Messenger',
      },
      {
        name: 'Unified Scanner',
        to: '/scanner',
        icon: ScanSearch,
        label: 'Multi-format threat analysis',
      },
    ],
  },
  {
    title: 'Correlation & SOC',
    items: [
      {
        name: 'Security Alerts',
        to: '/alerts',
        icon: ShieldAlert,
        label: 'Detection queue',
      },
      {
        name: 'Threat Graph',
        to: '/threat-graph',
        icon: Network,
        label: 'Cross-platform relationships',
      },
      {
        name: 'Investigations',
        to: '/investigations',
        icon: FolderSearch,
        label: 'Unified incidents & cases',
      },
      {
        name: 'Correlation',
        to: '/correlation',
        icon: GitBranch,
        label: 'Indicator & alert matching',
      },
      {
        name: 'Connections',
        to: '/connections',
        icon: Share2,
        label: 'Relationship records',
      },
      {
        name: 'Remediation',
        to: '/remediation',
        icon: Wrench,
        label: 'Response actions',
      },
    ],
  },
  {
    title: 'Intelligence & System',
    items: [
      {
        name: 'Connected Accounts',
        to: '/connected-accounts',
        icon: Link2,
        label: 'OAuth & API integrations',
      },
      {
        name: 'Threat Intelligence',
        to: '/threat-intelligence',
        icon: Globe,
        label: 'VirusTotal IOC lookups',
      },
      {
        name: 'Device Security',
        to: '/device-security',
        icon: Laptop,
        label: 'Wazuh endpoint monitoring',
      },
      {
        name: 'AI Assistant',
        to: '/ai-assistant',
        icon: Sparkles,
        label: 'Grounded RAG workspace',
      },
      {
        name: 'Reports',
        to: '/reports',
        icon: FileText,
        label: 'Intelligence exports',
      },
      {
        name: 'Settings',
        to: '/settings',
        icon: Settings,
        label: 'Security, auth & retention',
      },
    ],
  },
]

export const navigation = navSections.flatMap((section) => section.items)

export function getNavItem(pathname) {
  if (pathname === '/') return navigation[0]
  return (
    navigation.find(
      (item) =>
        item.to !== '/' &&
        (pathname === item.to || pathname.startsWith(`${item.to}/`)),
    ) ?? null
  )
}
