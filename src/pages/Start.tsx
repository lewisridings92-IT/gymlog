import { ChevronRight, PencilRuler, Sparkles } from 'lucide-react'
import { Link } from 'react-router'
import { PageHeader } from '@/components/PageHeader'

// Shown after onboarding: have the app build the plan, or build it yourself.
export function Start() {
  return (
    <>
      <PageHeader title="Your plan" subtitle="How would you like to set up your training? You can change your mind later on the Plan tab." />
      <div className="space-y-3">
        <ChoiceLink
          to="/anchors"
          icon={<Sparkles className="size-5" />}
          title="Build it for me"
          description="Pick the lifts you know work for you and get a plan built from your profile."
        />
        <ChoiceLink
          to="/plan/build"
          icon={<PencilRuler className="size-5" />}
          title="Create my own"
          description="Set up your own days and choose exercises from the library, with your own sets, reps and rest."
        />
      </div>
    </>
  )
}

function ChoiceLink({ to, icon, title, description }: { to: string; icon: React.ReactNode; title: string; description: string }) {
  return (
    <Link
      to={to}
      replace
      className="flex items-center gap-4 rounded-xl border border-border bg-card px-4 py-4 transition-colors hover:border-primary"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">{icon}</span>
      <span className="flex-1">
        <span className="block font-medium">{title}</span>
        <span className="block text-sm text-muted-foreground">{description}</span>
      </span>
      <ChevronRight className="size-4 text-muted-foreground" />
    </Link>
  )
}
