import { Search, SlidersHorizontal, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { PRIORITY_LABELS } from "@/lib/format";
import type { TaskFilters, TaskSort, TaskStatusFilter } from "@/types/api";

const STATUS_TABS: { value: TaskStatusFilter; label: string }[] = [
  { value: "all", label: "Все" },
  { value: "active", label: "В работе" },
  { value: "completed", label: "Выполненные" },
  { value: "overdue", label: "Просроченные" },
];

const SORT_OPTIONS: { value: TaskSort; label: string }[] = [
  { value: "position", label: "По порядку" },
  { value: "-created_at", label: "Сначала новые" },
  { value: "created_at", label: "Сначала старые" },
  { value: "due_at", label: "Ближайший срок" },
  { value: "-due_at", label: "Дальний срок" },
  { value: "priority", label: "По приоритету" },
];

interface TaskFiltersBarProps {
  filters: TaskFilters;
  tags: string[];
  completedCount: number;
  isClearing: boolean;
  onChange: (patch: Partial<TaskFilters>) => void;
  onClearCompleted: () => void;
}

export function TaskFiltersBar({
  filters,
  tags,
  completedCount,
  isClearing,
  onChange,
  onClearCompleted,
}: TaskFiltersBarProps) {
  const [search, setSearch] = useState(filters.search);
  const debouncedSearch = useDebouncedValue(search, 350);

  useEffect(() => {
    if (debouncedSearch !== filters.search) {
      onChange({ search: debouncedSearch, page: 1 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  const hasExtraFilters =
    filters.priority !== "all" || Boolean(filters.tag) || Boolean(filters.search);

  return (
    <Card className="space-y-4 p-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Поиск по названию или описанию..."
            className="pl-9 pr-9"
            aria-label="Поиск задач"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
              aria-label="Очистить поиск"
            >
              <X className="size-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={filters.priority}
            onValueChange={(value) =>
              onChange({
                priority: value as TaskFilters["priority"],
                page: 1,
              })
            }
          >
            <SelectTrigger className="w-[11rem]" aria-label="Приоритет">
              <SelectValue placeholder="Приоритет" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Все приоритеты</SelectItem>
              <SelectItem value="high">{PRIORITY_LABELS.high}</SelectItem>
              <SelectItem value="medium">{PRIORITY_LABELS.medium}</SelectItem>
              <SelectItem value="low">{PRIORITY_LABELS.low}</SelectItem>
            </SelectContent>
          </Select>

          {tags.length > 0 && (
            <Select
              value={filters.tag || "all"}
              onValueChange={(value) =>
                onChange({ tag: value === "all" ? "" : value, page: 1 })
              }
            >
              <SelectTrigger className="w-[10rem]" aria-label="Тег">
                <SelectValue placeholder="Тег" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Все теги</SelectItem>
                {tags.map((tag) => (
                  <SelectItem key={tag} value={tag}>
                    #{tag}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <Select
            value={filters.sort}
            onValueChange={(value) => onChange({ sort: value as TaskSort })}
          >
            <SelectTrigger className="w-[11.5rem]" aria-label="Сортировка">
              <SlidersHorizontal className="size-3.5 opacity-60" />
              <SelectValue placeholder="Сортировка" />
            </SelectTrigger>
            <SelectContent>
              {SORT_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {completedCount > 0 && (
            <Button
              variant="outline"
              onClick={onClearCompleted}
              disabled={isClearing}
              title="Удалить все выполненные задачи"
            >
              <Trash2 className="size-4" />
              Очистить ({completedCount})
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={filters.status}
          onValueChange={(value) =>
            onChange({ status: value as TaskStatusFilter, page: 1 })
          }
        >
          <TabsList>
            {STATUS_TABS.map((tab) => (
              <TabsTrigger key={tab.value} value={tab.value}>
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        {hasExtraFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearch("");
              onChange({ search: "", priority: "all", tag: "", page: 1 });
            }}
          >
            <X className="size-3.5" />
            Сбросить фильтры
          </Button>
        )}
      </div>
    </Card>
  );
}
