import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { StatsCards } from "@/components/tasks/StatsCards";
import { TaskFiltersBar } from "@/components/tasks/TaskFiltersBar";
import { TaskFormDialog } from "@/components/tasks/TaskFormDialog";
import { TaskList } from "@/components/tasks/TaskList";
import { Button } from "@/components/ui/button";
import {
  useClearCompleted,
  useCreateTask,
  useDeleteTask,
  useTaskStats,
  useTasks,
  useToggleTask,
  useUpdateTask,
} from "@/hooks/use-tasks";
import { errorMessage } from "@/lib/api";
import { formatCount } from "@/lib/utils";
import type { Task, TaskFilters, TaskInput } from "@/types/api";

const DEFAULT_FILTERS: TaskFilters = {
  page: 1,
  size: 20,
  search: "",
  status: "all",
  priority: "all",
  tag: "",
  sort: "position",
};

export function TasksPage() {
  const [filters, setFilters] = useState<TaskFilters>(DEFAULT_FILTERS);
  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [taskToDelete, setTaskToDelete] = useState<Task | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const tasksQuery = useTasks(filters);
  const statsQuery = useTaskStats();

  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const toggleTask = useToggleTask();
  const deleteTask = useDeleteTask();
  const clearCompleted = useClearCompleted();

  const tasks = tasksQuery.data?.items ?? [];
  const tags = useMemo(
    () => Object.keys(statsQuery.data?.by_tag ?? {}).slice(0, 12),
    [statsQuery.data],
  );

  const patchFilters = useCallback((patch: Partial<TaskFilters>) => {
    setFilters((current) => ({ ...current, ...patch }));
  }, []);

  const openCreate = useCallback(() => {
    setEditingTask(null);
    setFormError(null);
    setFormOpen(true);
  }, []);

  const openEdit = useCallback((task: Task) => {
    setEditingTask(task);
    setFormError(null);
    setFormOpen(true);
  }, []);

  function handleSubmit(input: TaskInput) {
    setFormError(null);
    if (editingTask) {
      updateTask.mutate(
        {
          id: editingTask.id,
          input: {
            title: input.title,
            description: input.description,
            priority: input.priority,
            due_at: input.due_at,
            tags: input.tags,
          },
        },
        {
          onSuccess: () => {
            toast.success("Задача обновлена");
            setFormOpen(false);
          },
          onError: (error) => setFormError(errorMessage(error)),
        },
      );
      return;
    }

    createTask.mutate(input, {
      onSuccess: () => {
        toast.success("Задача создана");
        setFormOpen(false);
        patchFilters({ page: 1 });
      },
      onError: (error) => setFormError(errorMessage(error)),
    });
  }

  function handleToggle(task: Task) {
    setBusyId(task.id);
    toggleTask.mutate(task.id, {
      onSuccess: (updated) =>
        toast.success(
          updated.is_completed ? "Задача выполнена" : "Задача возвращена в работу",
        ),
      onError: (error) => toast.error(errorMessage(error)),
      onSettled: () => setBusyId(null),
    });
  }

  function handleDelete() {
    if (!taskToDelete) return;
    const target = taskToDelete;
    setBusyId(target.id);
    deleteTask.mutate(target.id, {
      onSuccess: () => toast.success("Задача удалена"),
      onError: (error) => toast.error(errorMessage(error)),
      onSettled: () => {
        setBusyId(null);
        setTaskToDelete(null);
      },
    });
  }

  function handleClearCompleted() {
    clearCompleted.mutate(undefined, {
      onSuccess: (result) => toast.success(result.detail),
      onError: (error) => toast.error(errorMessage(error)),
    });
  }

  const total = tasksQuery.data?.total ?? 0;
  const pages = tasksQuery.data?.pages ?? 1;
  const currentPage = filters.page;

  return (
    <div className="space-y-6">
      <StatsCards stats={statsQuery.data} isLoading={statsQuery.isLoading} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Список задач</h2>
          <p className="text-sm text-muted-foreground">
            {tasksQuery.isLoading
              ? "Загрузка..."
              : formatCount(total, ["задача", "задачи", "задач"])}
          </p>
        </div>
        <Button variant="gradient" onClick={openCreate}>
          <Plus className="size-4" />
          Новая задача
        </Button>
      </div>

      <TaskFiltersBar
        filters={filters}
        tags={tags}
        completedCount={statsQuery.data?.completed ?? 0}
        isClearing={clearCompleted.isPending}
        onChange={patchFilters}
        onClearCompleted={handleClearCompleted}
      />

      <TaskList
        tasks={tasks}
        isLoading={tasksQuery.isLoading}
        isError={tasksQuery.isError}
        busyId={busyId}
        onRetry={() => void tasksQuery.refetch()}
        onToggle={handleToggle}
        onEdit={openEdit}
        onDelete={setTaskToDelete}
      />

      {pages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button
            variant="outline"
            size="sm"
            disabled={currentPage <= 1}
            onClick={() => patchFilters({ page: currentPage - 1 })}
          >
            <ChevronLeft className="size-4" />
            Назад
          </Button>
          <span className="text-sm text-muted-foreground">
            Страница {currentPage} из {pages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={currentPage >= pages}
            onClick={() => patchFilters({ page: currentPage + 1 })}
          >
            Вперёд
            <ChevronRight className="size-4" />
          </Button>
        </div>
      )}

      <TaskFormDialog
        open={formOpen}
        task={editingTask}
        isSaving={createTask.isPending || updateTask.isPending}
        error={formError}
        onOpenChange={setFormOpen}
        onSubmit={handleSubmit}
      />

      <ConfirmDialog
        open={Boolean(taskToDelete)}
        title="Удалить задачу?"
        description={
          <>
            Задача «{taskToDelete?.title}» будет удалена безвозвратно.
          </>
        }
        confirmLabel="Удалить"
        isPending={deleteTask.isPending}
        onConfirm={handleDelete}
        onOpenChange={(open) => {
          if (!open) setTaskToDelete(null);
        }}
      />
    </div>
  );
}
