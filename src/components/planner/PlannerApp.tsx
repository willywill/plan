import { useEffect, useMemo, useState } from 'react'
import type { PlannerState, PlannerTask, RoadmapItem } from '~/lib/planner'
import {
  clampMonth,
  createId,
  DEFAULT_PLANNER_STATE,
  loadPlannerState,
  normalizeMonthRange,
  savePlannerState,
  sortCategories,
} from '~/lib/planner'
import { DetailPanel } from './DetailPanel'
import { TimelineBoard } from './TimelineBoard'

const colorCycle = ['sky', 'mint', 'amber', 'rose', 'violet'] as const

interface DeleteCategoryDialogState {
  categoryId: string
  categoryName: string
  itemCount: number
}

export function PlannerApp() {
  const [planner, setPlanner] = useState<PlannerState>(DEFAULT_PLANNER_STATE)
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null)
  const [deleteCategoryDialog, setDeleteCategoryDialog] =
    useState<DeleteCategoryDialogState | null>(null)
  const [hasLoaded, setHasLoaded] = useState(false)

  useEffect(() => {
    const nextState = loadPlannerState()
    setPlanner(nextState)
    setSelectedItemId(null)
    setHasLoaded(true)
  }, [])

  useEffect(() => {
    if (!hasLoaded) {
      return
    }

    savePlannerState(planner)
  }, [hasLoaded, planner])

  useEffect(() => {
    if (
      selectedItemId &&
      !planner.roadmapItems.some((item) => item.id === selectedItemId)
    ) {
      setSelectedItemId(null)
    }
  }, [planner.roadmapItems, selectedItemId])

  const selectedItem =
    planner.roadmapItems.find((item) => item.id === selectedItemId) ?? null
  const selectedTasks = planner.tasks.filter(
    (task) => task.itemId === selectedItemId,
  )
  const currentMonth = new Date().getMonth() + 1

  const updatePlanner = (updater: (current: PlannerState) => PlannerState) => {
    setPlanner((current) => updater(current))
  }

  const sortedCategories = useMemo(
    () => sortCategories(planner.categories),
    [planner.categories],
  )

  const addCategory = () => {
    updatePlanner((current) => {
      const nextIndex = current.categories.length

      return {
        ...current,
        categories: [
          ...current.categories,
          {
            id: createId('category'),
            name: `New category ${nextIndex + 1}`,
            color: colorCycle[nextIndex % colorCycle.length],
            order: nextIndex,
          },
        ],
      }
    })
  }

  const renameCategory = (categoryId: string, name: string) => {
    updatePlanner((current) => ({
      ...current,
      categories: current.categories.map((category) =>
        category.id === categoryId ? { ...category, name } : category,
      ),
    }))
  }

  const moveCategory = (categoryId: string, direction: 'up' | 'down') => {
    updatePlanner((current) => {
      const categories = sortCategories(current.categories)
      const index = categories.findIndex(
        (category) => category.id === categoryId,
      )

      if (index === -1) {
        return current
      }

      const swapIndex = direction === 'up' ? index - 1 : index + 1

      if (swapIndex < 0 || swapIndex >= categories.length) {
        return current
      }

      const nextCategories = [...categories]
      ;[nextCategories[index], nextCategories[swapIndex]] = [
        nextCategories[swapIndex],
        nextCategories[index],
      ]

      return {
        ...current,
        categories: nextCategories.map((category, nextOrder) => ({
          ...category,
          order: nextOrder,
        })),
      }
    })
  }

  const requestDeleteCategory = (categoryId: string) => {
    const category = sortedCategories.find((entry) => entry.id === categoryId)

    if (!category) {
      return
    }

    const itemCount = planner.roadmapItems.filter(
      (item) => item.categoryId === categoryId,
    ).length

    setDeleteCategoryDialog({
      categoryId,
      categoryName: category.name,
      itemCount,
    })
  }

  const confirmDeleteCategory = (mode: 'row-only' | 'row-and-items') => {
    if (!deleteCategoryDialog) {
      return
    }

    const { categoryId } = deleteCategoryDialog

    if (mode === 'row-and-items') {
      updatePlanner((current) => ({
        ...current,
        categories: sortCategories(current.categories)
          .filter((category) => category.id !== categoryId)
          .map((category, order) => ({
            ...category,
            order,
          })),
        roadmapItems: current.roadmapItems.filter(
          (item) => item.categoryId !== categoryId,
        ),
        tasks: current.tasks.filter((task) => {
          const item = current.roadmapItems.find(
            (entry) => entry.id === task.itemId,
          )
          return item?.categoryId !== categoryId
        }),
      }))
      setSelectedItemId((current) => {
        const selected = planner.roadmapItems.find(
          (item) => item.id === current,
        )
        return selected?.categoryId === categoryId ? null : current
      })
      setDeleteCategoryDialog(null)
      return
    }

    updatePlanner((current) => {
      const categories = sortCategories(current.categories)
      const deleteIndex = categories.findIndex(
        (category) => category.id === categoryId,
      )

      if (deleteIndex === -1) {
        return current
      }

      const nextCategories = categories.filter(
        (category) => category.id !== categoryId,
      )

      if (nextCategories.length === 0) {
        return {
          ...current,
          categories: [],
          roadmapItems: [],
          tasks: [],
        }
      }

      const fallbackCategory =
        nextCategories[Math.min(deleteIndex, nextCategories.length - 1)]

      return {
        ...current,
        categories: nextCategories.map((category, order) => ({
          ...category,
          order,
        })),
        roadmapItems: current.roadmapItems.map((item) =>
          item.categoryId === categoryId
            ? { ...item, categoryId: fallbackCategory.id }
            : item,
        ),
      }
    })

    setDeleteCategoryDialog(null)
  }

  const addItem = (categoryId: string) => {
    const itemId = createId('item')

    updatePlanner((current) => ({
      ...current,
      roadmapItems: [
        ...current.roadmapItems,
        {
          id: itemId,
          categoryId,
          title: 'New roadmap item',
          startMonth: clampMonth(currentMonth),
          endMonth: Math.min(12, clampMonth(currentMonth) + 1),
          notes: '',
        },
      ],
    }))

    setSelectedItemId(itemId)
  }

  const updateItem = (
    itemId: string,
    updates: Partial<
      Pick<
        RoadmapItem,
        'title' | 'notes' | 'categoryId' | 'startMonth' | 'endMonth'
      >
    >,
  ) => {
    updatePlanner((current) => ({
      ...current,
      roadmapItems: current.roadmapItems.map((item) => {
        if (item.id !== itemId) {
          return item
        }

        const nextItem = { ...item, ...updates }
        const range = normalizeMonthRange(
          nextItem.startMonth,
          nextItem.endMonth,
        )

        return {
          ...nextItem,
          ...range,
        }
      }),
    }))
  }

  const deleteItem = (itemId: string) => {
    updatePlanner((current) => ({
      ...current,
      roadmapItems: current.roadmapItems.filter((item) => item.id !== itemId),
      tasks: current.tasks.filter((task) => task.itemId !== itemId),
    }))
    setSelectedItemId(null)
  }

  const addTask = (itemId: string) => {
    updatePlanner((current) => ({
      ...current,
      tasks: [
        ...current.tasks,
        {
          id: createId('task'),
          itemId,
          title: 'New task',
          completed: false,
        },
      ],
    }))
  }

  const updateTask = (
    taskId: string,
    updates: Partial<Pick<PlannerTask, 'title' | 'completed'>>,
  ) => {
    updatePlanner((current) => ({
      ...current,
      tasks: current.tasks.map((task) =>
        task.id === taskId ? { ...task, ...updates } : task,
      ),
    }))
  }

  const deleteTask = (taskId: string) => {
    updatePlanner((current) => ({
      ...current,
      tasks: current.tasks.filter((task) => task.id !== taskId),
    }))
  }

  return (
    <div className="planner-page">
      <div className="page-wrap planner-wrap">
        <header className="planner-header">
          <div>
            <span className="panel-kicker">plan</span>
            <h1>{`'${String(planner.year).slice(2)} Roadmap`}</h1>
          </div>
          <div className="planner-header-actions">
            <button
              className="ghost-button"
              onClick={addCategory}
              type="button"
            >
              Add Row
            </button>
            {selectedItem ? (
              <button
                className="ghost-button"
                onClick={() => setSelectedItemId(null)}
                type="button"
              >
                Close Inspector
              </button>
            ) : null}
          </div>
        </header>

        <section className="planner-content">
          <TimelineBoard
            categories={sortedCategories}
            items={planner.roadmapItems}
            selectedItemId={selectedItemId}
            tasks={planner.tasks}
            onAddCategory={addCategory}
            onAddItem={addItem}
            onRequestDeleteCategory={requestDeleteCategory}
            onMoveCategory={moveCategory}
            onRenameCategory={renameCategory}
            onSelectItem={setSelectedItemId}
            onUpdateItem={updateItem}
          />

          {selectedItem ? (
            <>
              <button
                aria-label="Close inspector"
                className="drawer-backdrop"
                onClick={() => setSelectedItemId(null)}
                type="button"
              />
              <DetailPanel
                categories={sortedCategories}
                item={selectedItem}
                tasks={selectedTasks}
                onAddTask={addTask}
                onClose={() => setSelectedItemId(null)}
                onDeleteItem={deleteItem}
                onDeleteTask={deleteTask}
                onUpdateItem={updateItem}
                onUpdateTask={updateTask}
              />
            </>
          ) : null}

          {deleteCategoryDialog ? (
            <>
              <button
                aria-label="Close row delete dialog"
                className="dialog-backdrop"
                onClick={() => setDeleteCategoryDialog(null)}
                type="button"
              />
              <div
                aria-modal="true"
                className="confirm-dialog island-shell"
                role="dialog"
              >
                <span className="panel-kicker">Delete row</span>
                <h2>{deleteCategoryDialog.categoryName}</h2>
                <p>
                  {deleteCategoryDialog.itemCount === 0
                    ? 'Remove this row? You can always add a new one later.'
                    : `This row has ${deleteCategoryDialog.itemCount} roadmap item${
                        deleteCategoryDialog.itemCount === 1 ? '' : 's'
                      }. Choose whether to keep those items by moving them to another row, or delete them with the row.`}
                </p>
                <div className="confirm-dialog-actions">
                  {deleteCategoryDialog.itemCount === 0 ||
                  planner.categories.length > 1 ? (
                    <button
                      className="ghost-button"
                      onClick={() => confirmDeleteCategory('row-only')}
                      type="button"
                    >
                      Remove just the row
                    </button>
                  ) : null}
                  <button
                    className="danger-button"
                    onClick={() => confirmDeleteCategory('row-and-items')}
                    type="button"
                  >
                    Remove row and items
                  </button>
                  <button
                    className="ghost-button"
                    onClick={() => setDeleteCategoryDialog(null)}
                    type="button"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </>
          ) : null}
        </section>
      </div>
    </div>
  )
}
