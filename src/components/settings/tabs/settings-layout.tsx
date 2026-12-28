// settings-layout.tsx
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { cn } from "@/lib/utils";

export const CARD_CLASSES = cn(
  "overflow-hidden rounded-xl border border-border/60 bg-card",
  "divide-y divide-border/50",
);

export const SELECT_TRIGGER_CLASSES = "h-8 w-52 text-sm shadow-none";
export const INPUT_CLASSES = "h-8 text-sm shadow-none";
export const TEXTAREA_CLASSES = "resize-y text-sm shadow-none";

export interface SettingsRestoreAction {
  /** Scoped label, e.g. "Restore Models & keys defaults". */
  label: string;
  title: string;
  description: string;
  onConfirm: () => void;
}

export const SettingsPage: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
  restore?: SettingsRestoreAction;
  className?: string;
  children: React.ReactNode;
}> = ({ title, description, action, restore, className, children }) => (
  <div className={cn("flex max-w-3xl flex-col gap-6", className)}>
    <header className="flex items-start justify-between gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
        <p className="text-sm text-content-secondary">{description}</p>
      </div>
      {action}
    </header>
    {children}
    {restore ? (
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-border px-4 py-3.5">
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-sm font-medium text-content-primary">
            Restore defaults
          </p>
          <p className="text-xs text-content-secondary">{restore.description}</p>
        </div>
        <ConfirmDialog
          trigger={
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 shrink-0 gap-1.5 text-xs shadow-none"
            >
              <RotateCcw className="size-3.5" />
              {restore.label}
            </Button>
          }
          title={restore.title}
          description={restore.description}
          confirmLabel={restore.label}
          onConfirm={restore.onConfirm}
        />
      </div>
    ) : null}
  </div>
);

export const SettingsSection: React.FC<{
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}> = ({ title, description, action, className, children }) => (
  <section className={cn("flex flex-col gap-3", className)}>
    <div className="flex items-end justify-between gap-3">
      <div className="flex flex-col gap-0.5">
        <h3 className="text-sm font-medium text-foreground">{title}</h3>
        {description && (
          <p className="text-xs text-content-secondary">{description}</p>
        )}
      </div>
      {action}
    </div>
    {children}
  </section>
);

export const SettingsCard: React.FC<{
  className?: string;
  children: React.ReactNode;
}> = ({ className, children }) => (
  <div className={cn(CARD_CLASSES, className)}>{children}</div>
);

export const SettingRow: React.FC<{
  title: string;
  description: string;
  children: React.ReactNode;
}> = ({ title, description, children }) => (
  <div className="flex items-center justify-between gap-6 px-4 py-3.5">
    <div className="flex min-w-0 flex-col gap-0.5">
      <p className="text-sm font-medium text-foreground">{title}</p>
      <p className="text-xs text-content-secondary">{description}</p>
    </div>
    <div className="shrink-0">{children}</div>
  </div>
);
