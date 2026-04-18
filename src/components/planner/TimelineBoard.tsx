import { useEffect, useMemo, useRef, useState } from 'react'
import type { PlannerCategory, PlannerTask, RoadmapItem } from '~/lib/planner'
import { getItemProgress, monthLabel, monthSpan } from '~/lib/planner'

interface TimelineBoardProps {
  categories: PlannerCategory[]
  items: RoadmapItem[]
  selectedItemId: string | null
  tasks: PlannerTask[]
  onAddCategory: () => void
  onAddItem: (categoryId: string) => void
  onRequestDeleteCategory: (categoryId: string) => void
  onMoveCategory: (categoryId: string, direction: 'up' | 'down') => void
  onRenameCategory: (categoryId: string, name: string) => void
  onSelectItem: (itemId: string) => void
  onUpdateItem: (
    itemId: string,
    updates: Partial<Pick<RoadmapItem, 'startMonth' | 'endMonth'>>,
  ) => void
}

interface LaneItem extends RoadmapItem {
  lane: number
}

type GestureState = {
  itemId: string
  mode: 'move' | 'resize-start' | 'resize-end'
  originX: number
  originStart: number
  originEnd: number
  rowWidth: number
} | null

function colorClass(color: PlannerCategory['color']) {
  return `tone-${color}`
}

function buildLanes(items: RoadmapItem[]) {
  const sorted = [...items].sort((left, right) => {
    if (left.startMonth === right.startMonth) {
      return left.endMonth - right.endMonth
    }

    return left.startMonth - right.startMonth
  })

  const laneEndMonths: number[] = []
  const result: LaneItem[] = []

  for (const item of sorted) {
    let laneIndex = laneEndMonths.findIndex(
      (endMonth) => endMonth < item.startMonth,
    )

    if (laneIndex === -1) {
      laneIndex = laneEndMonths.length
      laneEndMonths.push(item.endMonth)
    } else {
      laneEndMonths[laneIndex] = item.endMonth
    }

    result.push({ ...item, lane: laneIndex })
  }

  return {
    items: result,
    laneCount: Math.max(1, laneEndMonths.length),
  }
}

function TimelineBar({
  category,
  item,
  isSelected,
  tasks,
  onSelect,
  onGestureStart,
}: {
  category: PlannerCategory
  item: LaneItem
  isSelected: boolean
  tasks: PlannerTask[]
  onSelect: () => void
  onGestureStart: (
    event: React.PointerEvent<HTMLButtonElement | HTMLSpanElement>,
    item: RoadmapItem,
    mode: 'move' | 'resize-start' | 'resize-end',
  ) => void
}) {
  const progress = getItemProgress(item.id, tasks)
  const ratio =
    progress.taskCount === 0
      ? 0
      : Math.round((progress.completedTasks / progress.taskCount) * 100)

  return (
    <button
      className={[
        'timeline-item',
        'tone-card',
        colorClass(category.color),
        isSelected ? 'is-selected' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      onClick={onSelect}
      onPointerDown={(event) => onGestureStart(event, item, 'move')}
      style={{
        left: `calc(${((item.startMonth - 1) / 12) * 100}% + 6px)`,
        width: `calc(${(monthSpan(item) / 12) * 100}% - 12px)`,
        top: `${item.lane * 46 + 6}px`,
      }}
      type="button"
    >
      <span
        className="resize-handle resize-handle-left"
        onPointerDown={(event) => onGestureStart(event, item, 'resize-start')}
      />
      <span className="timeline-item-title">{item.title}</span>
      <span className="timeline-item-meta">
        {monthLabel(item.startMonth)} - {monthLabel(item.endMonth)}
      </span>
      <span className="timeline-item-progress">
        <span style={{ width: `${ratio}%` }} />
      </span>
      <span
        className="resize-handle resize-handle-right"
        onPointerDown={(event) => onGestureStart(event, item, 'resize-end')}
      />
    </button>
  )
}

export function TimelineBoard({
  categories,
  items,
  selectedItemId,
  tasks,
  onAddCategory,
  onAddItem,
  onRequestDeleteCategory,
  onMoveCategory,
  onRenameCategory,
  onSelectItem,
  onUpdateItem,
}: TimelineBoardProps) {
  const rowRefs = useRef<Record<string, HTMLDivElement | null>>({})
  const shouldSuppressClickRef = useRef(false)
  const [gesture, setGesture] = useState<GestureState>(null)

  useEffect(() => {
    if (!gesture) {
      return
    }

    const activeGesture = gesture

    function handlePointerMove(event: PointerEvent) {
      const deltaX = event.clientX - activeGesture.originX
      const monthDelta = Math.round((deltaX / activeGesture.rowWidth) * 12)

      if (Math.abs(deltaX) > 4) {
        shouldSuppressClickRef.current = true
      }

      if (activeGesture.mode === 'move') {
        const span = activeGesture.originEnd - activeGesture.originStart
        let startMonth = activeGesture.originStart + monthDelta
        startMonth = Math.max(1, Math.min(startMonth, 12 - span))
        const endMonth = startMonth + span
        onUpdateItem(activeGesture.itemId, { startMonth, endMonth })
        return
      }

      if (activeGesture.mode === 'resize-start') {
        const startMonth = Math.max(
          1,
          Math.min(
            activeGesture.originStart + monthDelta,
            activeGesture.originEnd,
          ),
        )
        onUpdateItem(activeGesture.itemId, { startMonth })
        return
      }

      const endMonth = Math.min(
        12,
        Math.max(
          activeGesture.originEnd + monthDelta,
          activeGesture.originStart,
        ),
      )
      onUpdateItem(activeGesture.itemId, { endMonth })
    }

    function handlePointerUp() {
      setGesture(null)
    }

    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', handlePointerUp)

    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', handlePointerUp)
    }
  }, [gesture, onUpdateItem])

  const itemsByCategory = useMemo(() => {
    const mapping = new Map<string, ReturnType<typeof buildLanes>>()

    for (const category of categories) {
      mapping.set(
        category.id,
        buildLanes(items.filter((item) => item.categoryId === category.id)),
      )
    }

    return mapping
  }, [categories, items])

  if (categories.length === 0) {
    return (
      <section className="timeline-shell island-shell empty-board-shell">
        <div className="empty-board">
          <span className="panel-kicker">Fresh start</span>
          <h2>No roadmap rows yet</h2>
          <p>
            Add your first row to start mapping the year. You can create as many
            categories as you want after that.
          </p>
          <button onClick={onAddCategory} type="button">
            Add first row
          </button>
        </div>
      </section>
    )
  }

  return (
    <section className="timeline-shell island-shell">
      <div className="timeline-header">
        <div className="timeline-corner" />
        <div className="quarter-track">
          <div className="half-marker">
            <span>Half</span>
          </div>
          <div className="month-track">
            <div className="month-anchor" style={{ left: '0%' }}>
              Jan - Q1
            </div>
            <div className="month-anchor" style={{ left: '29.5%' }}>
              April - Q2
            </div>
            <div className="month-anchor" style={{ left: '69.5%' }}>
              Sept - Q3
            </div>
            <div
              className="month-anchor month-anchor-end"
              style={{ left: '96%' }}
            >
              Dec - Q4
            </div>
          </div>
        </div>
      </div>

      <div className="timeline-body">
        {categories.map((category, index) => {
          const laneData = itemsByCategory.get(category.id)
          const laneCount = laneData?.laneCount ?? 1
          const rowItems = laneData?.items ?? []

          return (
            <div className="timeline-row" key={category.id}>
              <div className="timeline-row-label">
                <div className="row-heading">
                  <button
                    className="category-name-button"
                    onClick={() => {
                      const nextName = window.prompt(
                        'Rename category',
                        category.name,
                      )

                      if (typeof nextName === 'string' && nextName.trim()) {
                        onRenameCategory(category.id, nextName.trim())
                      }
                    }}
                    type="button"
                  >
                    {category.name}
                  </button>
                </div>
                <div className="row-actions" role="toolbar">
                  <button
                    className="ghost-button"
                    disabled={index === 0}
                    onClick={() => onMoveCategory(category.id, 'up')}
                    title="Move row up"
                    type="button"
                  >
                    ↑
                  </button>
                  <button
                    className="ghost-button"
                    disabled={index === categories.length - 1}
                    onClick={() => onMoveCategory(category.id, 'down')}
                    title="Move row down"
                    type="button"
                  >
                    ↓
                  </button>
                  <button
                    className="ghost-button"
                    onClick={() => onAddItem(category.id)}
                    title="Add roadmap item"
                    type="button"
                  >
                    +
                  </button>
                  <button
                    className="danger-button subtle-danger"
                    onClick={() => onRequestDeleteCategory(category.id)}
                    title="Delete row"
                    type="button"
                  >
                    ×
                  </button>
                </div>
              </div>

              <div
                className="timeline-row-track"
                ref={(node) => {
                  rowRefs.current[category.id] = node
                }}
                style={{ minHeight: `${laneCount * 46 + 14}px` }}
              >
                {rowItems.map((item) => (
                  <TimelineBar
                    category={category}
                    isSelected={selectedItemId === item.id}
                    item={item}
                    key={item.id}
                    tasks={tasks.filter((task) => task.itemId === item.id)}
                    onGestureStart={(event, roadmapItem, mode) => {
                      event.preventDefault()
                      event.stopPropagation()
                      shouldSuppressClickRef.current = false
                      const rowWidth =
                        rowRefs.current[category.id]?.getBoundingClientRect()
                          .width ?? 1
                      setGesture({
                        itemId: roadmapItem.id,
                        mode,
                        originX: event.clientX,
                        originStart: roadmapItem.startMonth,
                        originEnd: roadmapItem.endMonth,
                        rowWidth,
                      })
                    }}
                    onSelect={() => {
                      if (shouldSuppressClickRef.current) {
                        shouldSuppressClickRef.current = false
                        return
                      }

                      onSelectItem(item.id)
                    }}
                  />
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
