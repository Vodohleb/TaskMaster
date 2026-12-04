import {
  Ban,
  CheckCircle2,
  ShieldCheck,
  TriangleAlert,
  UserPlus,
  Users,
} from "lucide-react";

import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, formatCount } from "@/lib/utils";
import type { AdminStats } from "@/types/api";

interface AdminStatsGridProps {
  stats?: AdminStats;
  isLoading: boolean;
}

export function AdminStatsGrid({ stats, isLoading }: AdminStatsGridProps) {
  if (isLoading || !stats) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, index) => (
          <Skeleton key={index} className="h-28 rounded-2xl" />
        ))}
      </div>
    );
  }

  const cards = [
    {
      label: "Всего пользователей",
      value: String(stats.users_total),
      hint: `+${stats.users_new_7d} за неделю`,
      icon: Users,
      accent: "text-indigo-400",
      ring: "bg-indigo-500/15",
    },
    {
      label: "Активных",
      value: String(stats.users_active),
      hint: "могут входить",
      icon: CheckCircle2,
      accent: "text-emerald-400",
      ring: "bg-emerald-500/15",
    },
    {
      label: "Заблокированных",
      value: String(stats.users_blocked),
      hint: "доступ закрыт",
      icon: Ban,
      accent: "text-rose-400",
      ring: "bg-rose-500/15",
    },
    {
      label: "Администраторов",
      value: String(stats.users_admins),
      hint: "полные права",
      icon: ShieldCheck,
      accent: "text-violet-400",
      ring: "bg-violet-500/15",
    },
    {
      label: "Всего задач",
      value: String(stats.tasks_total),
      hint: formatCount(stats.tasks_active, ["активная", "активные", "активных"]),
      icon: UserPlus,
      accent: "text-sky-400",
      ring: "bg-sky-500/15",
    },
    {
      label: "Выполнено",
      value: String(stats.tasks_completed),
      hint: stats.tasks_total
        ? `${Math.round((stats.tasks_completed / stats.tasks_total) * 100)}% от всех`
        : "—",
      icon: CheckCircle2,
      accent: "text-emerald-400",
      ring: "bg-emerald-500/15",
    },
    {
      label: "Просрочено",
      value: String(stats.tasks_overdue),
      hint: "требуют внимания",
      icon: TriangleAlert,
      accent: "text-amber-400",
      ring: "bg-amber-500/15",
    },
    {
      label: "Новые за 7 дней",
      value: String(stats.users_new_7d),
      hint: "регистрации",
      icon: Users,
      accent: "text-pink-400",
      ring: "bg-pink-500/15",
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => (
        <Card key={card.label} className="card-hover p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {card.label}
              </p>
              <p className="mt-2 text-3xl font-bold tabular-nums">{card.value}</p>
              <p className="mt-1 text-xs text-muted-foreground">{card.hint}</p>
            </div>
            <span
              className={cn(
                "flex size-10 shrink-0 items-center justify-center rounded-xl",
                card.ring,
              )}
            >
              <card.icon className={cn("size-5", card.accent)} />
            </span>
          </div>
        </Card>
      ))}
    </div>
  );
}
