import { Menu } from "lucide-react";
import { useLocation } from "react-router-dom";

import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { UserMenu } from "@/components/layout/UserMenu";
import { Button } from "@/components/ui/button";

const TITLES: Record<string, { title: string; subtitle: string }> = {
  "/tasks": { title: "Мои задачи", subtitle: "Планируйте день и держите фокус" },
  "/profile": { title: "Профиль", subtitle: "Личные данные и безопасность" },
  "/admin": { title: "Администрирование", subtitle: "Пользователи и статистика" },
};

interface TopbarProps {
  onOpenSidebar: () => void;
}

export function Topbar({ onOpenSidebar }: TopbarProps) {
  const { pathname } = useLocation();
  const meta = TITLES[pathname] ?? TITLES["/tasks"];

  return (
    <header className="sticky top-0 z-20 border-b border-border/60 bg-background/80 backdrop-blur-xl">
      <div className="flex items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden"
          onClick={onOpenSidebar}
          aria-label="Открыть меню"
        >
          <Menu className="size-5" />
        </Button>

        <div className="min-w-0 flex-1">
          <h1 className="truncate text-base font-semibold sm:text-lg">
            {meta?.title ?? "Tasker"}
          </h1>
          <p className="hidden truncate text-xs text-muted-foreground sm:block">
            {meta?.subtitle ?? ""}
          </p>
        </div>

        <ThemeToggle />
        <UserMenu />
      </div>
    </header>
  );
}
