import { useState } from 'react'
import { DndContext, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  horizontalListSortingStrategy,
  useSortable
} from '@dnd-kit/sortable'
import { TabDragPointerSensor } from '@/components/tab-group/drag/tab-drag-pointer-sensor'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { translate } from '@/i18n/i18n'
import { cn } from '@/lib/class-names'
import type { YunxiaoProject } from '../../../../../shared/yunxiao-types'
import { getYunxiaoProjectKey } from './yunxiao-project-work-items'

export const YUNXIAO_PROJECT_DRAG_DELAY_MS = 350

type ProjectTabsProps = {
  projects: readonly YunxiaoProject[]
  activeProjectKey: string | null
  showOrganization: boolean
  onSelect: (key: string) => void
  onReorder: (keys: string[]) => void
}

function ProjectTab({
  project,
  showOrganization,
  onSelect,
  onMove
}: {
  project: YunxiaoProject
  showOrganization: boolean
  onSelect: (key: string) => void
  onMove: (key: string, direction: -1 | 1) => void
}) {
  const id = getYunxiaoProjectKey(project)
  const { listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id })
  return (
    <TabsTrigger
      ref={setNodeRef}
      value={id}
      {...listeners}
      onMouseDown={(event) => {
        if (event.button === 0) {
          event.preventDefault()
        }
      }}
      onClick={(event) => {
        event.currentTarget.focus()
        onSelect(id)
      }}
      onKeyDown={(event) => {
        if (event.altKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
          event.preventDefault()
          event.stopPropagation()
          onMove(id, event.key === 'ArrowLeft' ? -1 : 1)
        }
      }}
      className={cn(
        'h-8 max-w-56 cursor-grab select-none px-3 text-xs',
        isDragging && 'z-10 cursor-grabbing bg-accent ring-1 ring-ring'
      )}
      style={{
        transform: transform ? `translateX(${transform.x}px)` : undefined,
        transition,
        touchAction: 'pan-y'
      }}
      title={translate(
        'auto.components.TaskPage.yunxiao_project_reorder_hint',
        '{{value0}} — hold to drag; Alt+Left/Right to reorder',
        {
          value0: project.organizationName
            ? `${project.organizationName} / ${project.name}`
            : project.name
        }
      )}
    >
      <span className="truncate">{project.name}</span>
      {showOrganization && project.organizationName ? (
        <span className="truncate text-[10px] text-muted-foreground">
          {project.organizationName}
        </span>
      ) : null}
    </TabsTrigger>
  )
}

export function YunxiaoProjectTabs({
  projects,
  activeProjectKey,
  showOrganization,
  onSelect,
  onReorder
}: ProjectTabsProps) {
  const [dragging, setDragging] = useState(false)
  const sensors = useSensors(
    useSensor(TabDragPointerSensor, {
      activationConstraint: { delay: YUNXIAO_PROJECT_DRAG_DELAY_MS, tolerance: 8 }
    })
  )
  const keys = projects.map(getYunxiaoProjectKey)
  const reorder = (from: number, to: number) => {
    if (from >= 0 && to >= 0 && to < keys.length && from !== to) {
      onReorder(arrayMove(keys, from, to))
    }
  }
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    setDragging(false)
    if (over) {
      reorder(keys.indexOf(String(active.id)), keys.indexOf(String(over.id)))
    }
  }
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={() => setDragging(true)}
      onDragEnd={onDragEnd}
      onDragCancel={() => setDragging(false)}
    >
      <Tabs
        value={activeProjectKey ?? ''}
        activationMode="manual"
        onValueChange={onSelect}
        className="min-w-0 flex-1 gap-0"
      >
        <div className="scrollbar-sleek overflow-x-auto pb-1">
          <TabsList
            variant="line"
            className="h-8 min-w-max justify-start p-0"
            aria-label={translate('auto.components.TaskPage.yunxiao_project_tabs', '云效 projects')}
          >
            <SortableContext items={keys} strategy={horizontalListSortingStrategy}>
              {projects.map((project) => (
                <ProjectTab
                  key={getYunxiaoProjectKey(project)}
                  project={project}
                  showOrganization={showOrganization}
                  onSelect={(key) => {
                    if (!dragging) {
                      onSelect(key)
                    }
                  }}
                  onMove={(key, direction) => {
                    const from = keys.indexOf(key)
                    reorder(from, from + direction)
                  }}
                />
              ))}
            </SortableContext>
          </TabsList>
        </div>
      </Tabs>
    </DndContext>
  )
}
