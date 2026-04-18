import type { PlannerCategory, PlannerTask, RoadmapItem } from '~/lib/planner'
import { monthLabel } from '~/lib/planner'

interface DetailPanelProps {
  categories: PlannerCategory[]
  item: RoadmapItem | null
  tasks: PlannerTask[]
  onClose: () => void
  onDeleteItem: (itemId: string) => void
  onUpdateItem: (
    itemId: string,
    updates: Partial<
      Pick<
        RoadmapItem,
        'title' | 'notes' | 'categoryId' | 'startMonth' | 'endMonth'
      >
    >,
  ) => void
  onAddTask: (itemId: string) => void
  onUpdateTask: (
    taskId: string,
    updates: Partial<Pick<PlannerTask, 'title' | 'completed'>>,
  ) => void
  onDeleteTask: (taskId: string) => void
}

function MonthSelect({
  value,
  label,
  min,
  max,
  onChange,
}: {
  value: number
  label: string
  min: number
  max: number
  onChange: (value: number) => void
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      >
        {Array.from({ length: max - min + 1 }, (_, offset) => min + offset).map(
          (month) => (
            <option key={month} value={month}>
              {monthLabel(month)}
            </option>
          ),
        )}
      </select>
    </label>
  )
}

export function DetailPanel({
  categories,
  item,
  tasks,
  onClose,
  onDeleteItem,
  onUpdateItem,
  onAddTask,
  onUpdateTask,
  onDeleteTask,
}: DetailPanelProps) {
  if (!item) {
    return (
      <aside className="detail-panel island-shell empty-detail-panel">
        <div>
          <span className="panel-kicker">Item details</span>
          <h2>Choose a roadmap item</h2>
          <p>
            Click any bar on the timeline to edit its title, category, month
            range, and supporting checklist.
          </p>
        </div>
      </aside>
    )
  }

  const completedTasks = tasks.filter((task) => task.completed).length
  const progressLabel =
    tasks.length === 0
      ? 'No tasks yet'
      : `${completedTasks}/${tasks.length} tasks complete`

  return (
    <aside className="detail-panel drawer-panel island-shell">
      <div className="detail-panel-header">
        <div>
          <span className="panel-kicker">Roadmap item</span>
          <h2>{item.title}</h2>
          <p>{progressLabel}</p>
        </div>
        <button className="ghost-button" onClick={onClose} type="button">
          Close
        </button>
      </div>

      <div className="panel-body">
        <label className="field">
          <span>Title</span>
          <input
            type="text"
            value={item.title}
            onChange={(event) =>
              onUpdateItem(item.id, { title: event.target.value })
            }
          />
        </label>

        <label className="field">
          <span>Category</span>
          <select
            value={item.categoryId}
            onChange={(event) =>
              onUpdateItem(item.id, { categoryId: event.target.value })
            }
          >
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </label>

        <div className="field-row">
          <MonthSelect
            label="Start"
            max={item.endMonth}
            min={1}
            value={item.startMonth}
            onChange={(startMonth) => onUpdateItem(item.id, { startMonth })}
          />
          <MonthSelect
            label="End"
            max={12}
            min={item.startMonth}
            value={item.endMonth}
            onChange={(endMonth) => onUpdateItem(item.id, { endMonth })}
          />
        </div>

        <label className="field">
          <span>Notes</span>
          <textarea
            rows={5}
            value={item.notes}
            onChange={(event) =>
              onUpdateItem(item.id, { notes: event.target.value })
            }
          />
        </label>

        <section className="task-section">
          <div className="section-heading">
            <div>
              <span className="panel-kicker">Checklist</span>
              <h3>Execution tasks</h3>
            </div>
            <button onClick={() => onAddTask(item.id)} type="button">
              Add task
            </button>
          </div>

          <div className="task-list">
            {tasks.length === 0 ? (
              <div className="empty-task-state">
                <p>No tasks yet. Add the first concrete next step.</p>
              </div>
            ) : (
              tasks.map((task) => (
                <div className="task-row" key={task.id}>
                  <label className="task-toggle">
                    <input
                      checked={task.completed}
                      onChange={(event) =>
                        onUpdateTask(task.id, {
                          completed: event.target.checked,
                        })
                      }
                      type="checkbox"
                    />
                    <span />
                  </label>
                  <input
                    className="task-input"
                    type="text"
                    value={task.title}
                    onChange={(event) =>
                      onUpdateTask(task.id, { title: event.target.value })
                    }
                  />
                  <button
                    className="danger-button"
                    onClick={() => onDeleteTask(task.id)}
                    type="button"
                  >
                    Delete
                  </button>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      <div className="panel-footer">
        <button
          className="danger-button"
          onClick={() => onDeleteItem(item.id)}
          type="button"
        >
          Delete item
        </button>
      </div>
    </aside>
  )
}
