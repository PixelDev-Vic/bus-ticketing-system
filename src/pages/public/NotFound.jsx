import Button from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/Feedback'
import { RouteIcon } from '../../components/icons'

export default function NotFound() {
  return (
    <div className="page">
      <div className="card">
        <EmptyState icon={RouteIcon} title="This page does not exist" action={<Button to="/">Go to Home</Button>}>
          The link may be old or mistyped.
        </EmptyState>
      </div>
    </div>
  )
}
