import { motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, Flame, ListTodo } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { PRIORITY_ORDER, PRIORITY_PLURAL_LABELS } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { TaskStats } from "@/types/api";

interface StatCard {
  key: string;
  label: string;
  value: number;
  icon: LucideIcon;
  accent: string;
  ring: string;
}

interface StatsCardsProps {
  stats?: TaskStats;
  isLoading: boolean;
}

export function StatsCards({ stats, isLoading }: StatsCardsProps) {
  if (isLoading || !stats) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-28 rounded-2xl" />
        ))}
      </div>
    );
  }

  const cards: StatCard[] = [
    {
      key: "total",
      label: "Всего задач",
      value: stats.total,
      icon: ListTodo,
      accent: "text-indigo-400",
      ring: "bg-indigo-500/15",
    },
    {
      key: "active",
      label: "В работе",
      value: stats.active,
      icon: Flame,
      accent: "text-amber-400",
      ring: "bg-amber-500/15",
    },
    {
      key: "completed",
      label: "Выполнено",
      value: stats.completed,
      icon: CheckCircle2,
      accent: "text-emerald-400",
      ring: "bg-emerald-500/15",
    },
    {
      key: "overdue",
      label: "Просрочено",
      value: stats.overdue,
      icon: AlertTriangle,
      accent: "text-rose-400",
      ring: "bg-rose-500/15",
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card, index) => (
        <motion.div
          key={card.key}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: index * 0.06 }}
        >
          <Card className="card-hover relative overflow-hidden p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {card.label}
                </p>
                <p className="mt-2 text-3xl font-bold tabular-nums">{card.value}</p>
              </div>
              <span
                className={cn(
                  "flex size-10 items-center justify-center rounded-xl",
                  card.ring,
                )}
              >
                <card.icon className={cn("size-5", card.accent)} />
              </span>
            </div>
          </Card>
        </motion.div>
      ))}

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.24 }}
        className="sm:col-span-2 xl:col-span-4"
      >
        <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex-1">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-sm font-medium">Общий прогресс</p>
              <p className="text-sm font-semibold tabular-nums">
                {stats.completion_rate}%
              </p>
            </div>
            <Progress value={stats.completion_rate} className="mt-3" />
          </div>
          <div className="flex gap-2 text-xs text-muted-foreground">
            {PRIORITY_ORDER.map((priority) => (
              <span
                key={priority}
                className="rounded-full border border-border/70 px-2.5 py-1"
              >
                {PRIORITY_PLURAL_LABELS[priority]}:{" "}
                {stats.by_priority[priority] ?? 0}
              </span>
            ))}
          </div>
        </Card>
      </motion.div>
    </div>
  );
}
