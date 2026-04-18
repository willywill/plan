const STORAGE_KEY = 'plan:v2'

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const

export type ColorToken = 'sky' | 'mint' | 'amber' | 'rose' | 'violet'

export interface PlannerCategory {
  id: string
  name: string
  color: ColorToken
  order: number
}

export interface RoadmapItem {
  id: string
  categoryId: string
  title: string
  startMonth: number
  endMonth: number
  notes: string
}

export interface PlannerTask {
  id: string
  itemId: string
  title: string
  completed: boolean
}

export interface PlannerState {
  year: number
  categories: PlannerCategory[]
  roadmapItems: RoadmapItem[]
  tasks: PlannerTask[]
}

const DEFAULT_CATEGORY_COLORS: ColorToken[] = [
  'sky',
  'mint',
  'amber',
  'rose',
  'violet',
]

export const DEFAULT_PLANNER_STATE: PlannerState = {
  year: 2026,
  categories: [],
  roadmapItems: [],
  tasks: [],
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function createId(prefix: string) {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `${prefix}-${crypto.randomUUID()}`
  }

  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export function clampMonth(month: number) {
  return Math.min(12, Math.max(1, Math.round(month)))
}

export function normalizeMonthRange(startMonth: number, endMonth: number) {
  const safeStart = clampMonth(startMonth)
  const safeEnd = clampMonth(endMonth)

  return {
    startMonth: Math.min(safeStart, safeEnd),
    endMonth: Math.max(safeStart, safeEnd),
  }
}

export function monthSpan(item: Pick<RoadmapItem, 'startMonth' | 'endMonth'>) {
  return item.endMonth - item.startMonth + 1
}

export function monthLabel(month: number) {
  return MONTHS[clampMonth(month) - 1]
}

export function sortCategories(categories: PlannerCategory[]) {
  return [...categories].sort((left, right) => left.order - right.order)
}

export function loadPlannerState(): PlannerState {
  if (typeof window === 'undefined') {
    return DEFAULT_PLANNER_STATE
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)

    if (!raw) {
      return DEFAULT_PLANNER_STATE
    }

    return normalizePlannerState(JSON.parse(raw))
  } catch {
    return DEFAULT_PLANNER_STATE
  }
}

export function savePlannerState(state: PlannerState) {
  if (typeof window === 'undefined') {
    return
  }

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

function normalizePlannerState(value: unknown): PlannerState {
  if (!isObject(value)) {
    return DEFAULT_PLANNER_STATE
  }

  const rawCategories = Array.isArray(value.categories) ? value.categories : []
  const categories = rawCategories
    .map((category, index) => {
      if (!isObject(category)) {
        return null
      }

      const id =
        typeof category.id === 'string' ? category.id : createId('category')
      const name =
        typeof category.name === 'string' && category.name.trim()
          ? category.name
          : `Category ${index + 1}`
      const color = isColorToken(category.color)
        ? category.color
        : DEFAULT_CATEGORY_COLORS[index % DEFAULT_CATEGORY_COLORS.length]
      const order = typeof category.order === 'number' ? category.order : index

      return { id, name, color, order }
    })
    .filter((category): category is PlannerCategory => category !== null)

  const safeCategories = sortCategories(categories)
  const categoryIds = new Set(safeCategories.map((category) => category.id))

  const rawRoadmapItems = Array.isArray(value.roadmapItems)
    ? value.roadmapItems
    : []
  const roadmapItems = rawRoadmapItems
    .map((item) => {
      if (!isObject(item)) {
        return null
      }

      const id = typeof item.id === 'string' ? item.id : createId('item')
      if (
        typeof item.categoryId !== 'string' ||
        !categoryIds.has(item.categoryId)
      ) {
        return null
      }
      const title =
        typeof item.title === 'string' && item.title.trim()
          ? item.title
          : 'Untitled roadmap item'
      const notes = typeof item.notes === 'string' ? item.notes : ''
      const startMonth =
        typeof item.startMonth === 'number' ? item.startMonth : 1
      const endMonth =
        typeof item.endMonth === 'number' ? item.endMonth : startMonth
      const range = normalizeMonthRange(startMonth, endMonth)

      return { id, categoryId: item.categoryId, title, notes, ...range }
    })
    .filter((item): item is RoadmapItem => item !== null)

  const roadmapItemIds = new Set(roadmapItems.map((item) => item.id))
  const rawTasks = Array.isArray(value.tasks) ? value.tasks : []
  const tasks = rawTasks
    .map((task) => {
      if (!isObject(task)) {
        return null
      }

      if (typeof task.itemId !== 'string' || !roadmapItemIds.has(task.itemId)) {
        return null
      }

      const id = typeof task.id === 'string' ? task.id : createId('task')
      const title =
        typeof task.title === 'string' && task.title.trim()
          ? task.title
          : 'Untitled task'
      const completed = Boolean(task.completed)

      return { id, itemId: task.itemId, title, completed }
    })
    .filter((task): task is PlannerTask => task !== null)

  const year =
    typeof value.year === 'number'
      ? Math.round(value.year)
      : DEFAULT_PLANNER_STATE.year

  return {
    year,
    categories: safeCategories,
    roadmapItems,
    tasks,
  }
}

function isColorToken(value: unknown): value is ColorToken {
  return (
    value === 'sky' ||
    value === 'mint' ||
    value === 'amber' ||
    value === 'rose' ||
    value === 'violet'
  )
}

export function getItemProgress(itemId: string, tasks: PlannerTask[]) {
  const itemTasks = tasks.filter((task) => task.itemId === itemId)
  const completedTasks = itemTasks.filter((task) => task.completed).length

  return {
    taskCount: itemTasks.length,
    completedTasks,
  }
}
