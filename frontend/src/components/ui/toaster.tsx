import { Toaster as SonnerToaster } from "sonner";

import { useTheme } from "@/hooks/use-theme";

export function Toaster() {
  const { theme } = useTheme();
  return (
    <SonnerToaster
      theme={theme}
      position="top-right"
      richColors
      closeButton
      toastOptions={{
        classNames: {
          toast:
            "rounded-xl border border-border/70 bg-card text-card-foreground shadow-xl",
        },
      }}
    />
  );
}
