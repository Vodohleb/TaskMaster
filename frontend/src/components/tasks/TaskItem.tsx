import { motion } from "framer-motion";
import {
  CalendarClock,
  MoreVertical,
  Pencil,
  Play,
  RotateCcw,
  Tag,
  Trash2,
  TriangleAlert,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  PRIORITY_BADGE,
  PRIORITY_LABELS,
  formatRelative,
  formatSmartDate,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Task } from "@/types/api";

interface TaskItemProps {
  task: Task;
  busy?: boolean;
  onToggle: (task: Task) => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
}

export function TaskItem({ task, busy, onToggle, onEdit, onDelete }: TaskItemProps) {
  const overdue = task.status === "overdue";

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -24, height: 0, marginBottom: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        "group relative flex gap-3 rounded-2xl border border-border/70 bg-card/70 p-4 backdrop-blur-sm transition-colors",
        "hover:border-primary/40 hover:bg-card",
        task.is_completed && "opacity-70",
        busy && "pointer-events-none opacity-60",
      )}
    >
      <div className="pt-0.5">
        <Checkbox
          checked={task.is_completed}
          onCheckedChange={() => onToggle(task)}
          aria-label={
            task.is_completed ? "Отметить как активную" : "Отметить выполненной"
          }
        />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <button
            type="button"
            onClick={() => onEdit(task)}
            className="min-w-0 flex-1 text-left"
          >
            <span
              className={cn(
                "block text-sm font-semibold leading-snug transition-colors",
                task.is_completed && "text-muted-foreground line-through",
              )}
            >
              {task.title}
            </span>
            {task.description && (
              <span className="mt-1 line-clamp-2 block text-xs text-muted-foreground">
                {task.description}
              </span>
            )}
          </button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-8 shrink-0 opacity-60 transition-opacity group-hover:opacity-100"
                aria-label="Действия с задачей"
              >
                <MoreVertical className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => onEdit(task)}>
                <Pencil /> Редактировать
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => onToggle(task)}>
                {task.is_completed ? (
                  <>
                    <RotateCcw /> Вернуть в работу
                  </>
                ) : (
                  <>
                    <Play /> Отметить выполненной
                  </>
                )}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={() => onDelete(task)}>
                <Trash2 /> Удалить
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <Badge variant={PRIORITY_BADGE[task.priority]}>
            {PRIORITY_LABELS[task.priority]}
          </Badge>

          {task.due_at && (
            <Badge variant={overdue ? "destructive" : "outline"}>
              {overdue ? (
                <TriangleAlert className="size-3" />
              ) : (
                <CalendarClock className="size-3" />
              )}
              {formatSmartDate(task.due_at)}
            </Badge>
          )}

          {task.tags.map((tag) => (
            <Badge key={tag} variant="secondary">
              <Tag className="size-3" />
              {tag}
            </Badge>
          ))}
        </div>

        <p className="mt-2 text-[11px] text-muted-foreground">
          {task.is_completed && task.completed_at
            ? `Выполнено ${formatRelative(task.completed_at)}`
            : `Создано ${formatRelative(task.created_at)}`}
        </p>
      </div>
    </motion.li>
  );
}
