import { Compass, Home } from "lucide-react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";

export function NotFoundPage() {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center gap-6 bg-background px-6 text-center">
      <div className="aurora" />
      <div className="relative">
        <p className="gradient-text text-8xl font-extrabold tracking-tight">404</p>
        <h1 className="mt-2 text-2xl font-bold">Страница не найдена</h1>
        <p className="mt-2 max-w-md text-sm text-muted-foreground">
          Возможно, ссылка устарела или страница была перемещена.
        </p>
      </div>
      <div className="relative flex flex-wrap items-center justify-center gap-3">
        <Button asChild variant="gradient">
          <Link to="/tasks">
            <Home className="size-4" />
            К задачам
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/login">
            <Compass className="size-4" />
            На страницу входа
          </Link>
        </Button>
      </div>
    </div>
  );
}
