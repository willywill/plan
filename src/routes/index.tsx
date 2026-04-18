import { createFileRoute } from '@tanstack/react-router'
import { PlannerApp } from '~/components/planner/PlannerApp'

export const Route = createFileRoute('/')({
  component: RouteComponent,
})

function RouteComponent() {
  return <PlannerApp />
}
