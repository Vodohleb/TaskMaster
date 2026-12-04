import { Loader2, UserPlus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { FormError, FormField } from "@/components/common/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { errorMessage } from "@/lib/api";
import { PASSWORD_MIN_LENGTH } from "@/lib/constants";
import { useAuthStore } from "@/store/auth";
import { AuthLayout } from "@/pages/auth/AuthLayout";

export function RegisterPage() {
  const register = useAuthStore((state) => state.register);
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (fullName.trim().length < 2) {
      setError("Укажите имя (минимум 2 символа)");
      return;
    }
    if (!email.trim()) {
      setError("Укажите email");
      return;
    }
    if (password.length < PASSWORD_MIN_LENGTH) {
      setError(`Пароль должен содержать минимум ${PASSWORD_MIN_LENGTH} символов`);
      return;
    }
    if (password !== confirm) {
      setError("Пароли не совпадают");
      return;
    }

    setLoading(true);
    try {
      const user = await register({
        email: email.trim(),
        full_name: fullName.trim(),
        password,
      });
      toast.success(`Добро пожаловать, ${user.full_name}!`);
      navigate("/tasks", { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Создать аккаунт"
      subtitle="Регистрация занимает меньше минуты"
      footer={
        <>
          Уже есть аккаунт?{" "}
          <Link
            to="/login"
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Войти
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <FormError message={error} />

        <FormField id="full_name" label="Имя">
          <Input
            id="full_name"
            autoComplete="name"
            placeholder="Иван Иванов"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            disabled={loading}
          />
        </FormField>

        <FormField id="email" label="Email">
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={loading}
          />
        </FormField>

        <FormField
          id="password"
          label="Пароль"
          hint={`минимум ${PASSWORD_MIN_LENGTH} символов`}
        >
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            placeholder="••••••••"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={loading}
          />
        </FormField>

        <FormField id="confirm" label="Повторите пароль">
          <Input
            id="confirm"
            type="password"
            autoComplete="new-password"
            placeholder="••••••••"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            disabled={loading}
          />
        </FormField>

        <Button
          type="submit"
          variant="gradient"
          size="lg"
          className="w-full"
          disabled={loading}
        >
          {loading ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <UserPlus className="size-4" />
          )}
          Зарегистрироваться
        </Button>
      </form>
    </AuthLayout>
  );
}
