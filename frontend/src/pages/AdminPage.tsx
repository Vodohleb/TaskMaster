import { ChevronLeft, ChevronRight, Plus, Search, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { AdminStatsGrid } from "@/components/admin/AdminStatsGrid";
import { UserCreateDialog, TemporaryPasswordDialog } from "@/components/admin/UserDialogs";
import { UsersTable } from "@/components/admin/UsersTable";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  useAdminStats,
  useAdminUsers,
  useCreateUser,
  useDeleteUser,
  useResetPassword,
  useUpdateUser,
} from "@/hooks/use-admin";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { errorMessage } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import type { UserAdminUpdateInput, UserRead, UserRole } from "@/types/api";

const PAGE_SIZE = 10;

export function AdminPage() {
  const currentUser = useAuthStore((state) => state.user);

  const [search, setSearch] = useState("");
  const [role, setRole] = useState<UserRole | "all">("all");
  const [activeFilter, setActiveFilter] = useState<"all" | "active" | "blocked">(
    "all",
  );
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [userToDelete, setUserToDelete] = useState<UserRead | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [tempPassword, setTempPassword] = useState<{
    user: UserRead;
    password: string;
  } | null>(null);

  const debouncedSearch = useDebouncedValue(search, 350);

  const statsQuery = useAdminStats();
  const usersQuery = useAdminUsers({
    page,
    size: PAGE_SIZE,
    search: debouncedSearch,
    role: role === "all" ? undefined : role,
    is_active: activeFilter === "all" ? undefined : activeFilter === "active",
  });

  const updateUser = useUpdateUser();
  const createUser = useCreateUser();
  const resetPassword = useResetPassword();
  const deleteUser = useDeleteUser();

  const users = usersQuery.data?.items ?? [];
  const total = usersQuery.data?.total ?? 0;
  const pages = usersQuery.data?.pages ?? 1;

  function patchUser(
    user: UserRead,
    input: UserAdminUpdateInput,
    successMessage: string,
  ) {
    setBusyId(user.id);
    updateUser.mutate(
      { id: user.id, input },
      {
        onSuccess: () => toast.success(successMessage),
        onError: (error) => toast.error(errorMessage(error)),
        onSettled: () => setBusyId(null),
      },
    );
  }

  function handleToggleRole(user: UserRead) {
    const nextRole: UserRole = user.role === "admin" ? "user" : "admin";
    patchUser(
      user,
      { role: nextRole },
      nextRole === "admin"
        ? `${user.full_name} теперь администратор`
        : `${user.full_name} больше не администратор`,
    );
  }

  function handleToggleActive(user: UserRead) {
    patchUser(
      user,
      { is_active: !user.is_active },
      user.is_active
        ? `${user.full_name} заблокирован`
        : `${user.full_name} разблокирован`,
    );
  }

  function handleResetPassword(user: UserRead) {
    setBusyId(user.id);
    resetPassword.mutate(user.id, {
      onSuccess: (result) => {
        setTempPassword({ user: result.user, password: result.temporary_password });
      },
      onError: (error) => toast.error(errorMessage(error)),
      onSettled: () => setBusyId(null),
    });
  }

  function handleCreate(input: {
    email: string;
    full_name: string;
    password: string;
  }) {
    setCreateError(null);
    createUser.mutate(input, {
      onSuccess: (user) => {
        toast.success(`Пользователь ${user.full_name} создан`);
        setCreateOpen(false);
        setPage(1);
      },
      onError: (error) => setCreateError(errorMessage(error)),
    });
  }

  function handleDelete() {
    if (!userToDelete) return;
    const target = userToDelete;
    setBusyId(target.id);
    deleteUser.mutate(target.id, {
      onSuccess: () => toast.success(`Пользователь ${target.full_name} удалён`),
      onError: (error) => toast.error(errorMessage(error)),
      onSettled: () => {
        setBusyId(null);
        setUserToDelete(null);
      },
    });
  }

  return (
    <div className="space-y-6">
      <Tabs defaultValue="overview">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="overview">
              <ShieldCheck className="size-3.5" />
              Обзор
            </TabsTrigger>
            <TabsTrigger value="users">Пользователи ({total})</TabsTrigger>
          </TabsList>

          <Button variant="gradient" onClick={() => setCreateOpen(true)}>
            <Plus className="size-4" />
            Добавить пользователя
          </Button>
        </div>

        <TabsContent value="overview">
          <AdminStatsGrid
            stats={statsQuery.data}
            isLoading={statsQuery.isLoading}
          />
        </TabsContent>

        <TabsContent value="users" className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[14rem] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Поиск по имени или email..."
                className="pl-9"
                aria-label="Поиск пользователей"
              />
            </div>

            <Select
              value={role}
              onValueChange={(value) => {
                setRole(value as UserRole | "all");
                setPage(1);
              }}
            >
              <SelectTrigger className="w-[12rem]" aria-label="Роль">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Все роли</SelectItem>
                <SelectItem value="admin">Администраторы</SelectItem>
                <SelectItem value="user">Пользователи</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={activeFilter}
              onValueChange={(value) => {
                setActiveFilter(value as "all" | "active" | "blocked");
                setPage(1);
              }}
            >
              <SelectTrigger className="w-[12rem]" aria-label="Статус">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Все статусы</SelectItem>
                <SelectItem value="active">Только активные</SelectItem>
                <SelectItem value="blocked">Только заблокированные</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <UsersTable
            users={users}
            isLoading={usersQuery.isLoading}
            currentUserId={currentUser?.id}
            busyId={busyId}
            onToggleRole={handleToggleRole}
            onToggleActive={handleToggleActive}
            onResetPassword={handleResetPassword}
            onDelete={setUserToDelete}
          />

          {pages > 1 && (
            <div className="flex items-center justify-center gap-3">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((value) => Math.max(1, value - 1))}
              >
                <ChevronLeft className="size-4" />
                Назад
              </Button>
              <span className="text-sm text-muted-foreground">
                Страница {page} из {pages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= pages}
                onClick={() => setPage((value) => Math.min(pages, value + 1))}
              >
                Вперёд
                <ChevronRight className="size-4" />
              </Button>
            </div>
          )}
        </TabsContent>
      </Tabs>

      <UserCreateDialog
        open={createOpen}
        isSaving={createUser.isPending}
        error={createError}
        onOpenChange={setCreateOpen}
        onSubmit={handleCreate}
      />

      <TemporaryPasswordDialog
        open={Boolean(tempPassword)}
        userName={tempPassword?.user.full_name ?? ""}
        password={tempPassword?.password ?? ""}
        onOpenChange={(open) => {
          if (!open) setTempPassword(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(userToDelete)}
        title="Удалить пользователя?"
        description={
          <>
            Пользователь «{userToDelete?.full_name}» и все его задачи будут удалены
            безвозвратно.
          </>
        }
        confirmLabel="Удалить"
        isPending={deleteUser.isPending}
        onConfirm={handleDelete}
        onOpenChange={(open) => {
          if (!open) setUserToDelete(null);
        }}
      />
    </div>
  );
}
