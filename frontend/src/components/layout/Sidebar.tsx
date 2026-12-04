import { motion } from "framer-motion";
import {
  CheckCircle2,
  LayoutDashboard,
  ListTodo,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
} from "lucide-react";
import { NavLink } from "react-router-dom";

import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useTaskStats } from "@/hooks/use-tasks";
import { cn, formatCount } from "@/lib/utils";
import { useAuthStore } from "@/store/auth";

const NAV_ITEMS = [
  { to: "/tasks", label: "Задачи", icon: ListTodo },
  { to: "/profile", label: "Профиль", icon: UserIcon },
  { to: "/admin", label: "Администрирование", icon: ShieldCheck, adminOnly: true },
] as const;

interface SidebarProps {
  className?: string;
  onNavigate?: () => void;
}

export function SidebarContent({ className, onNavigate }: SidebarProps) {
  const user = useAuthStore((state) => state.user);
  const { data: stats } = useTaskStats();

  const items = NAV_ITEMS.filter(
    (item) => !("adminOnly" in item && item.adminOnly) || user?.role === "admin",
  );

  return (
    <div className={cn("flex h-full flex-col gap-6 p-5", className)}>
      <NavLink
        to="/tasks"
        onClick={onNavigate}
        className="flex items-center gap-3 px-1 py-1"
      >
        <span className="gradient-brand flex size-10 items-center justify-center rounded-xl shadow-lg shadow-violet-500/30">
          <CheckCircle2 className="size-5 text-white" strokeWidth={2.5} />
        </span>
        <span>
          <span className="block text-lg font-bold leading-tight tracking-tight">
            Tasker
          </span>
          <span className="block text-xs text-muted-foreground">
            личный задачник
          </span>
        </span>
      </NavLink>

      <nav className="flex flex-col gap-1">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
                isActive
                  ? "bg-primary/12 text-foreground"
                  : "text-muted-foreground hover:bg-muted/70 hover:text-foreground",
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="sidebar-active"
                    className="absolute inset-y-1 left-0 w-1 rounded-full gradient-brand"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  />
                )}
                <item.icon
                  className={cn(
                    "size-4 shrink-0 transition-colors",
                    isActive ? "text-primary" : "group-hover:text-foreground",
                  )}
                />
                {item.label}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {stats && stats.total > 0 && (
        <div className="mt-auto space-y-3 rounded-2xl border border-border/60 bg-muted/30 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <Sparkles className="size-3.5 text-primary" />
            Прогресс
          </div>
          <div className="flex items-end justify-between">
            <span className="text-2xl font-bold">{stats.completion_rate}%</span>
            <span className="text-xs text-muted-foreground">
              {formatCount(stats.completed, ["задача", "задачи", "задач"])} из{" "}
              {stats.total}
            </span>
          </div>
          <Progress value={stats.completion_rate} />
          {stats.overdue > 0 && (
            <Badge variant="destructive">
              Просрочено: {stats.overdue}
            </Badge>
          )}
        </div>
      )}

      <div className={cn("flex items-center gap-2 pt-1", stats?.total ? "" : "mt-auto")}>
        <LayoutDashboard className="size-3.5 text-muted-foreground" />
        <span className="text-xs text-muted-foreground">
          Tasker v1.0 · FastAPI + React
        </span>
      </div>
    </div>
  );
}

export function Sidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 border-r border-border/60 bg-card/40 backdrop-blur-xl lg:block">
      <SidebarContent />
    </aside>
  );
}
