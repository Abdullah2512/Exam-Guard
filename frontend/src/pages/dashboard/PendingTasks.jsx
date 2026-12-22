import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import Panel from '../../components/ui/Panel.jsx'

export default function PendingTasks({ tasks }) {
  return (
    <Panel title="Pending Tasks" description="Work that needs action before exams begin">
      <ul className="divide-y">
        {tasks.map((task) => (
          <li key={task.id}>
            <Link
              to={task.path}
              className="flex items-center gap-3 px-5 py-3.5 hover:bg-canvas focus-visible:-outline-offset-2"
            >
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{task.title}</span>
                <span
                  className={`mt-0.5 block text-xs ${
                    task.urgent ? 'font-medium text-danger' : 'text-ink-muted'
                  }`}
                >
                  {task.due}
                </span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-ink-muted" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
