import {
  Ban,
  CheckCircle2,
  KeyRound,
  MoreVertical,
  ShieldCheck,
  ShieldOff,
  Trash2,
  UserCog,
} from "lucide-react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { ROLE_BADGE, ROLE_LABELS, formatDateTime } from "@/lib/format";
import { cn, initials } from "@/lib/utils";
import type { UserRead } from "@/types/api";

interface UsersTableProps {
  users: UserRead[];
  isLoading: boolean;
  currentUserId?: string;
  busyId?: string | null;
  onToggleRole: (user: UserRead) => void;
  onToggleActive: (user: UserRead) => void;
  onResetPassword: (user: UserRead) => void;
  onDelete: (user: UserRead) => void;
}

export function UsersTable({
  users,
  isLoading,
  currentUserId,
  busyId,
  onToggleRole,
  onToggleActive,
  onResetPassword,
  onDelete,
}: UsersTableProps) {
  if (isLoading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 5 }).map((_, index) => (
          <Skeleton key={index} className="h-16 rounded-xl" />
        ))}
      </div>
    );
  }

  if (users.length === 0) {
    return (
      <Card className="p-10 text-center">
        <p className="font-semibold">Пользователи не найдены</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Попробуйте изменить поисковый запрос или фильтры.
        </p>
      </Card>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-border/70">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[52rem] border-collapse text-sm">
          <thead>
            <tr className="border-b border-border/70 bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th className="px-4 py-3 font-semibold">Пользователь</th>
              <th className="px-4 py-3 font-semibold">Роль</th>
              <th className="px-4 py-3 font-semibold">Статус</th>
              <th className="px-4 py-3 font-semibold">Задачи</th>
              <th className="px-4 py-3 font-semibold">Последний вход</th>
              <th className="px-4 py-3 text-right font-semibold">Действия</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => {
              const isSelf = user.id === currentUserId;
              const isBusy = busyId === user.id;

              return (
                <tr
                  key={user.id}
                  className={cn(
                    "border-b border-border/50 transition-colors last:border-0 hover:bg-muted/30",
                    isBusy && "pointer-events-none opacity-60",
                  )}
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar className="size-9">
                        <AvatarFallback>{initials(user.full_name)}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <p className="truncate font-medium">
                          {user.full_name}
                          {isSelf && (
                            <span className="ml-2 text-xs text-muted-foreground">
                              (вы)
                            </span>
                          )}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {user.email}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={ROLE_BADGE[user.role]}>
                      {user.role === "admin" && <ShieldCheck className="size-3" />}
                      {ROLE_LABELS[user.role]}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={user.is_active ? "success" : "destructive"}>
                      {user.is_active ? "Активен" : "Заблокирован"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <span className="tabular-nums text-muted-foreground">
                      {user.tasks_completed} / {user.tasks_total}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {user.last_login_at ? formatDateTime(user.last_login_at) : "—"}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="size-8">
                          <MoreVertical className="size-4" />
                          <span className="sr-only">Действия</span>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-56">
                        <DropdownMenuLabel>{user.full_name}</DropdownMenuLabel>
                        <DropdownMenuItem
                          disabled={isSelf}
                          onSelect={() => onToggleRole(user)}
                        >
                          {user.role === "admin" ? (
                            <>
                              <ShieldOff /> Снять администратора
                            </>
                          ) : (
                            <>
                              <ShieldCheck /> Сделать администратором
                            </>
                          )}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          disabled={isSelf}
                          onSelect={() => onToggleActive(user)}
                        >
                          {user.is_active ? (
                            <>
                              <Ban /> Заблокировать
                            </>
                          ) : (
                            <>
                              <CheckCircle2 /> Разблокировать
                            </>
                          )}
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => onResetPassword(user)}>
                          <KeyRound /> Сбросить пароль
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          variant="destructive"
                          disabled={isSelf}
                          onSelect={() => onDelete(user)}
                        >
                          <Trash2 /> Удалить
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="flex items-center gap-2 border-t border-border/70 bg-muted/20 px-4 py-2.5 text-xs text-muted-foreground">
        <UserCog className="size-3.5" />
        Всего в выборке: {users.length}
      </div>
    </div>
  );
}
