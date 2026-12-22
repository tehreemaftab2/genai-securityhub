import { Download, FileSpreadsheet, FileText, Printer } from 'lucide-react'
import Badge from '../components/common/Badge.jsx'
import Button from '../components/common/Button.jsx'
import Card from '../components/common/Card.jsx'
import PageHeader from '../components/common/PageHeader.jsx'

const EXPORTS = [
  {
    scope: 'summary',
    title: 'Executive Security Summary',
    description: 'Platform totals, integration states, unified cross-platform threats, and recent scans.',
    formats: ['json'],
  },
  {
    scope: 'unified_threats',
    title: 'Unified Cross-Platform Threats',
    description: 'Correlated incidents spanning Email, Gmail, Outlook, WhatsApp, Instagram, and Facebook.',
    formats: ['json', 'csv'],
  },
  {
    scope: 'scans',
    title: 'Security Scanner Observations',
    description: 'All manual, URL, .eml, and OCR scan findings with risk scores and extracted IOCs.',
    formats: ['json', 'csv'],
  },
  {
    scope: 'alerts',
    title: 'Security Alerts Dataset',
    description: 'Full 1,000+ alert queue with attacker, victim, channel, risk, and status fields.',
    formats: ['json', 'csv'],
  },
  {
    scope: 'audit_logs',
    title: 'Platform Audit Log',
    description: 'Tamper-evident record of analyst logins, scans, lookups, status changes, and config updates.',
    formats: ['json', 'csv'],
  },
]

export default function Reports() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Intelligence Exports"
        title="Reports & Compliance Exports"
        description="Download live CSV and JSON exports directly from the Sentinel AI backend, or print a clean snapshot for stakeholder briefings."
        badge={<Badge variant="info" dot>Live data exports</Badge>}
        actions={
          <Button variant="secondary" icon={Printer} onClick={() => window.print()}>
            Print current view
          </Button>
        }
      />

      <div className="grid gap-4 md:grid-cols-2">
        {EXPORTS.map((exp) => (
          <Card key={exp.scope} className="flex flex-col justify-between p-5">
            <div>
              <div className="flex items-center gap-2">
                <FileText className="size-4 text-sky-400" />
                <h2 className="text-sm font-semibold text-white">{exp.title}</h2>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">{exp.description}</p>
            </div>
            <div className="mt-4 flex flex-wrap gap-2 border-t border-white/[0.06] pt-3">
              {exp.formats.map((fmt) => (
                <a
                  key={fmt}
                  href={`/api/reports/export?scope=${exp.scope}&format=${fmt}`}
                  download
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-sky-400/40 hover:bg-sky-400/10"
                >
                  {fmt === 'csv' ? <FileSpreadsheet className="size-3.5 text-emerald-400" /> : <Download className="size-3.5 text-sky-400" />}
                  Download {fmt.toUpperCase()}
                </a>
              ))}
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}
