import { KeyRound, Loader2, LogOut, Save, Shield } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { usersApi } from "@/api/endpoints";
import { FormError, FormField } from "@/components/common/FormField";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { useTaskStats } from "@/hooks/use-tasks";
import { errorMessage } from "@/lib/api";
import { PASSWORD_MIN_LENGTH } from "@/lib/constants";
import { ROLE_BADGE, ROLE_LABELS, formatDateTime } from "@/lib/format";
import { initials, formatCount } from "@/lib/utils";
import { useAuthStore } from "@/store/auth";

export function ProfilePage() {
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const logout = useAuthStore((state) => state.logout);
  const navigate = useNavigate();
  const { data: stats } = useTaskStats();

  const [fullName, setFullName] = useState(user?.full_name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [profileError, setProfileError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [savingPassword, setSavingPassword] = useState(false);

  if (!user) return null;

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileError(null);
    setSavingProfile(true);
    try {
      const updated = await usersApi.updateMe({
        full_name: fullName.trim(),
        email: email.trim(),
      });
      setUser(updated);
      toast.success("Профиль обновлён");
    } catch (error) {
      setProfileError(errorMessage(error));
    } finally {
      setSavingProfile(false);
    }
  }

  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError(null);

    if (newPassword.length < PASSWORD_MIN_LENGTH) {
      setPasswordError(
        `Новый пароль должен содержать минимум ${PASSWORD_MIN_LENGTH} символов`,
      );
      return;
    }

    setSavingPassword(true);
    try {
      await usersApi.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      toast.success("Пароль обновлён");
    } catch (error) {
      setPasswordError(errorMessage(error));
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.15fr]">
      <div className="space-y-6">
        <Card className="overflow-hidden">
          <div className="gradient-brand h-24" />
          <CardContent className="-mt-12 pt-0">
            <Avatar className="size-20 border-4 border-card shadow-xl">
              <AvatarFallback className="text-xl">
                {initials(user.full_name)}
              </AvatarFallback>
            </Avatar>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold">{user.full_name}</h2>
              <Badge variant={ROLE_BADGE[user.role]}>
                {user.role === "admin" && <Shield className="size-3" />}
                {ROLE_LABELS[user.role]}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{user.email}</p>

            <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl border border-border/60 bg-muted/30 p-3">
                <dt className="text-xs text-muted-foreground">Регистрация</dt>
                <dd className="mt-0.5 font-medium">
                  {formatDateTime(user.created_at)}
                </dd>
              </div>
              <div className="rounded-xl border border-border/60 bg-muted/30 p-3">
                <dt className="text-xs text-muted-foreground">Последний вход</dt>
                <dd className="mt-0.5 font-medium">
                  {user.last_login_at ? formatDateTime(user.last_login_at) : "—"}
                </dd>
              </div>
            </dl>

            {stats && (
              <div className="mt-5 space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Выполнено задач</span>
                  <span className="font-semibold">{stats.completion_rate}%</span>
                </div>
                <Progress value={stats.completion_rate} />
                <p className="text-xs text-muted-foreground">
                  {formatCount(stats.completed, ["задача", "задачи", "задач"])} из{" "}
                  {stats.total}
                </p>
              </div>
            )}

            <Button
              variant="outline"
              className="mt-6 w-full"
              onClick={() => {
                logout();
                navigate("/login", { replace: true });
              }}
            >
              <LogOut className="size-4" />
              Выйти из аккаунта
            </Button>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Личные данные</CardTitle>
            <CardDescription>
              Измените имя или email, указанные при регистрации.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={saveProfile} className="space-y-4" noValidate>
              <FormError message={profileError} />
              <FormField id="profile-name" label="Имя">
                <Input
                  id="profile-name"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  disabled={savingProfile}
                />
              </FormField>
              <FormField id="profile-email" label="Email">
                <Input
                  id="profile-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  disabled={savingProfile}
                />
              </FormField>
              <Button type="submit" disabled={savingProfile}>
                {savingProfile ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Save className="size-4" />
                )}
                Сохранить
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Смена пароля</CardTitle>
            <CardDescription>
              После смены пароля текущая сессия остаётся активной.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={savePassword} className="space-y-4" noValidate>
              <FormError message={passwordError} />
              <FormField id="current-password" label="Текущий пароль">
                <Input
                  id="current-password"
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  disabled={savingPassword}
                />
              </FormField>
              <FormField
                id="new-password"
                label="Новый пароль"
                hint={`минимум ${PASSWORD_MIN_LENGTH} символов`}
              >
                <Input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  disabled={savingPassword}
                />
              </FormField>
              <Button
                type="submit"
                variant="secondary"
                disabled={savingPassword || !currentPassword || !newPassword}
              >
                {savingPassword ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <KeyRound className="size-4" />
                )}
                Обновить пароль
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
