import { AnimatePresence } from "framer-motion";
import { AlertTriangle, Inbox, RefreshCw } from "lucide-react";

import { TaskItem } from "@/components/tasks/TaskItem";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { Task } from "@/types/api";

interface TaskListProps {
  tasks: Task[];
  isLoading: boolean;
  isError: boolean;
  busyId?: string | null;
  onRetry: () => void;
  onToggle: (task: Task) => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
}

export function TaskList({
  tasks,
  isLoading,
  isError,
  busyId,
  onRetry,
  onToggle,
  onEdit,
  onDelete,
}: TaskListProps) {
  if (isLoading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-24 rounded-2xl" />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <Card className="flex flex-col items-center gap-3 p-10 text-center">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-destructive/15 text-destructive">
          <AlertTriangle className="size-6" />
        </span>
        <div>
          <p className="font-semibold">Не удалось загрузить задачи</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Проверьте подключение к API и попробуйте снова.
          </p>
        </div>
        <Button variant="outline" onClick={onRetry}>
          <RefreshCw className="size-4" />
          Повторить
        </Button>
      </Card>
    );
  }

  if (tasks.length === 0) {
    return (
      <Card className="flex flex-col items-center gap-3 p-12 text-center">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-primary/15 text-primary">
          <Inbox className="size-7" />
        </span>
        <div>
          <p className="font-semibold">Задач пока нет</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Создайте первую задачу или измените фильтры поиска.
          </p>
        </div>
      </Card>
    );
  }

  return (
    <ul className="space-y-3">
      <AnimatePresence initial={false} mode="popLayout">
        {tasks.map((task) => (
          <TaskItem
            key={task.id}
            task={task}
            busy={busyId === task.id}
            onToggle={onToggle}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        ))}
      </AnimatePresence>
    </ul>
  );
}
