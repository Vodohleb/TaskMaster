import { motion } from "framer-motion";
import { CheckCircle2, Gauge, ShieldCheck, Sparkles } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

import { ThemeToggle } from "@/components/layout/ThemeToggle";

const FEATURES = [
  {
    icon: CheckCircle2,
    title: "Задачи под контролем",
    text: "Приоритеты, сроки, теги и мгновенный поиск по списку.",
  },
  {
    icon: Gauge,
    title: "Живая статистика",
    text: "Прогресс, просрочки и распределение по приоритетам.",
  },
  {
    icon: ShieldCheck,
    title: "Роли и права",
    text: "JWT-авторизация и отдельная админ-панель пользователей.",
  },
];

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}

export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <div className="relative flex min-h-screen flex-col bg-background lg:flex-row">
      <div className="relative hidden flex-1 overflow-hidden border-r border-border/60 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="aurora" />
        <div className="relative">
          <Link to="/" className="flex items-center gap-3">
            <span className="gradient-brand flex size-11 items-center justify-center rounded-2xl shadow-lg shadow-violet-500/30">
              <CheckCircle2 className="size-6 text-white" strokeWidth={2.5} />
            </span>
            <span className="text-xl font-bold tracking-tight">Tasker</span>
          </Link>

          <motion.h2
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="mt-16 max-w-md text-4xl font-extrabold leading-tight tracking-tight"
          >
            Управляйте задачами{" "}
            <span className="gradient-text">красиво и без хаоса</span>
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="mt-4 max-w-md text-sm text-muted-foreground"
          >
            Собственный задачник на FastAPI и React: авторизация, статистика и
            административные права.
          </motion.p>
        </div>

        <div className="relative mt-10 grid gap-3">
          {FEATURES.map((feature, index) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, x: -18 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.45, delay: 0.15 + index * 0.08 }}
              className="glass-panel flex items-start gap-3 rounded-2xl p-4"
            >
              <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
                <feature.icon className="size-4" />
              </span>
              <span>
                <span className="block text-sm font-semibold">{feature.title}</span>
                <span className="block text-xs text-muted-foreground">
                  {feature.text}
                </span>
              </span>
            </motion.div>
          ))}
        </div>

        <p className="relative inline-flex items-center gap-2 text-xs text-muted-foreground">
          <Sparkles className="size-3.5 text-primary" />
          React 19 · Vite · Tailwind · FastAPI · PostgreSQL
        </p>
      </div>

      <div className="relative flex flex-1 items-center justify-center p-6 sm:p-10">
        <div className="absolute right-4 top-4">
          <ThemeToggle />
        </div>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-md"
        >
          <div className="mb-8 lg:hidden">
            <span className="gradient-brand flex size-12 items-center justify-center rounded-2xl shadow-lg shadow-violet-500/30">
              <CheckCircle2 className="size-6 text-white" strokeWidth={2.5} />
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>
          <div className="mt-8">{children}</div>
          <div className="mt-6 text-center text-sm text-muted-foreground">
            {footer}
          </div>
        </motion.div>
      </div>
    </div>
  );
}
