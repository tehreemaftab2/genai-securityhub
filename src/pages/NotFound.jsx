import { ArrowLeft, ShieldOff } from 'lucide-react'
import Button from '../components/common/Button.jsx'
import Card from '../components/common/Card.jsx'

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Card className="w-full max-w-md p-8 text-center">
        <span className="mx-auto flex size-12 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-slate-400">
          <ShieldOff className="size-5" strokeWidth={1.8} />
        </span>

        <p className="mt-5 font-mono text-[11px] tracking-[0.2em] text-sky-400/80">
          404
        </p>
        <h1 className="mt-2 text-xl font-semibold tracking-tight text-white">
          Route not found
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          This area of the Sentinel workspace does not exist or has moved.
        </p>

        <Button to="/" icon={ArrowLeft} className="mt-6">
          Back to dashboard
        </Button>
      </Card>
    </div>
  )
}
