import { ClipboardCopy, KeyRound, Loader2, RefreshCw, UserPlus } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { FormError, FormField } from "@/components/common/FormField";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { PASSWORD_MIN_LENGTH } from "@/lib/constants";

const ALPHABET =
  "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#%*";

function generatePassword(length = 12): string {
  const values = new Uint32Array(length);
  window.crypto.getRandomValues(values);
  return Array.from(values, (value) =>
    ALPHABET.charAt(value % ALPHABET.length),
  ).join("");
}

interface UserCreateDialogProps {
  open: boolean;
  isSaving: boolean;
  error: string | null;
  onOpenChange: (open: boolean) => void;
  onSubmit: (input: { email: string; full_name: string; password: string }) => void;
}

export function UserCreateDialog({
  open,
  isSaving,
  error,
  onOpenChange,
  onSubmit,
}: UserCreateDialogProps) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState(() => generatePassword());

  useEffect(() => {
    if (!open) return;
    setFullName("");
    setEmail("");
    setPassword(generatePassword());
  }, [open]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit({
      full_name: fullName.trim(),
      email: email.trim(),
      password,
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="size-4 text-primary" />
            Новый пользователь
          </DialogTitle>
          <DialogDescription>
            Пароль можно передать пользователю — он сможет сменить его в профиле.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <FormError message={error} />
          <FormField id="new-user-name" label="Имя">
            <Input
              id="new-user-name"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              placeholder="Пётр Петров"
              disabled={isSaving}
            />
          </FormField>
          <FormField id="new-user-email" label="Email">
            <Input
              id="new-user-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="user@example.com"
              disabled={isSaving}
            />
          </FormField>
          <FormField
            id="new-user-password"
            label="Пароль"
            hint={`минимум ${PASSWORD_MIN_LENGTH} символов`}
          >
            <div className="flex gap-2">
              <Input
                id="new-user-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={isSaving}
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                title="Сгенерировать пароль"
                onClick={() => setPassword(generatePassword())}
                disabled={isSaving}
              >
                <RefreshCw className="size-4" />
              </Button>
            </div>
          </FormField>
          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
              disabled={isSaving}
            >
              Отмена
            </Button>
            <Button
              type="submit"
              variant="gradient"
              disabled={
                isSaving ||
                !email.trim() ||
                fullName.trim().length < 2 ||
                password.length < PASSWORD_MIN_LENGTH
              }
            >
              {isSaving ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <UserPlus className="size-4" />
              )}
              Создать
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface TemporaryPasswordDialogProps {
  open: boolean;
  userName: string;
  password: string;
  onOpenChange: (open: boolean) => void;
}

export function TemporaryPasswordDialog({
  open,
  userName,
  password,
  onOpenChange,
}: TemporaryPasswordDialogProps) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(password);
      toast.success("Пароль скопирован");
    } catch {
      toast.error("Не удалось скопировать пароль");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound className="size-4 text-primary" />
            Новый пароль
          </DialogTitle>
          <DialogDescription>
            Сохраните пароль для пользователя {userName} — он больше не будет
            показан.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-2 rounded-xl border border-border/70 bg-muted/40 p-3">
          <code className="min-w-0 flex-1 break-all font-mono text-sm">
            {password}
          </code>
          <Button variant="outline" size="icon" onClick={() => void copy()}>
            <ClipboardCopy className="size-4" />
          </Button>
        </div>

        <DialogFooter>
          <Button variant="gradient" onClick={() => onOpenChange(false)}>
            Готово
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
