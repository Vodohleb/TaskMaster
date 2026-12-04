import { Loader2, Save, Sparkles } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { FormError, FormField } from "@/components/common/FormField";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { MAX_TAGS, TAG_MAX_LENGTH } from "@/lib/constants";
import {
  PRIORITY_LABELS,
  PRIORITY_ORDER,
  fromDateTimeLocalValue,
  toDateTimeLocalValue,
} from "@/lib/format";
import type { Task, TaskInput, TaskPriority } from "@/types/api";

interface TaskFormDialogProps {
  open: boolean;
  task: Task | null;
  isSaving: boolean;
  error: string | null;
  onOpenChange: (open: boolean) => void;
  onSubmit: (input: TaskInput) => void;
}

export function TaskFormDialog({
  open,
  task,
  isSaving,
  error,
  onOpenChange,
  onSubmit,
}: TaskFormDialogProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [dueAt, setDueAt] = useState("");
  const [tagsInput, setTagsInput] = useState("");

  useEffect(() => {
    if (!open) return;
    setTitle(task?.title ?? "");
    setDescription(task?.description ?? "");
    setPriority(task?.priority ?? "medium");
    setDueAt(toDateTimeLocalValue(task?.due_at ?? null));
    setTagsInput(task?.tags.join(", ") ?? "");
  }, [open, task]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Те же правила, что и normalize_tags на бэкенде: trim, без "#", нижний регистр,
    // уникальность, ограничение длины и количества.
    const tags: string[] = [];
    for (const raw of tagsInput.split(",")) {
      const tag = raw.trim().replace(/^#+/, "").toLowerCase();
      if (!tag || tag.length > TAG_MAX_LENGTH || tags.includes(tag)) continue;
      tags.push(tag);
      if (tags.length === MAX_TAGS) break;
    }

    onSubmit({
      title: title.trim(),
      description: description.trim() || null,
      priority,
      due_at: fromDateTimeLocalValue(dueAt),
      tags,
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="size-4 text-primary" />
            {task ? "Редактирование задачи" : "Новая задача"}
          </DialogTitle>
          <DialogDescription>
            {task
              ? "Изменения сохранятся сразу после отправки формы."
              : "Опишите задачу, задайте приоритет и срок выполнения."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <FormError message={error} />

          <FormField id="title" label="Название">
            <Input
              id="title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Например: подготовить отчёт"
              maxLength={200}
              autoFocus
              disabled={isSaving}
            />
          </FormField>

          <FormField id="description" label="Описание" hint="необязательно">
            <Textarea
              id="description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Детали, шаги, ссылки..."
              maxLength={5000}
              disabled={isSaving}
            />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="priority" label="Приоритет">
              <Select
                value={priority}
                onValueChange={(value) => setPriority(value as TaskPriority)}
                disabled={isSaving}
              >
                <SelectTrigger id="priority">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PRIORITY_ORDER.map((item) => (
                    <SelectItem key={item} value={item}>
                      {PRIORITY_LABELS[item]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField id="due_at" label="Срок" hint="необязательно">
              <Input
                id="due_at"
                type="datetime-local"
                value={dueAt}
                onChange={(event) => setDueAt(event.target.value)}
                disabled={isSaving}
              />
            </FormField>
          </div>

          <FormField id="tags" label="Теги" hint="через запятую">
            <Input
              id="tags"
              value={tagsInput}
              onChange={(event) => setTagsInput(event.target.value)}
              placeholder="работа, срочно"
              disabled={isSaving}
            />
          </FormField>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
              disabled={isSaving}
            >
              Отмена
            </Button>
            <Button type="submit" variant="gradient" disabled={isSaving || !title.trim()}>
              {isSaving ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}
              {task ? "Сохранить" : "Создать задачу"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
