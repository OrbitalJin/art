import { cn } from "@/lib/utils"

function Kbd({ className, ...props }: React.ComponentProps<"kbd">) {
  return (
    <kbd
      data-slot="kbd"
      className={cn(
        "pointer-events-none inline-flex h-5 w-fit min-w-5 items-center justify-center gap-1 rounded-sm bg-muted px-1 font-sans text-xs font-medium text-muted-foreground select-none in-data-[slot=tooltip-content]:bg-background/20 in-data-[slot=tooltip-content]:text-background dark:in-data-[slot=tooltip-content]:bg-background/10 [&_svg:not([class*='size-'])]:size-3",
        className
      )}
      {...props}
    />
  )
}

function KbdGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <kbd
      data-slot="kbd-group"
      className={cn("inline-flex items-center gap-1", className)}
      {...props}
    />
  )
}

function ShortcutHint({
  tokens,
  className,
  compact = false,
}: {
  tokens: readonly string[]
  className?: string
  /** Tighter keycaps for dense lists; leaves tooltips on the default size. */
  compact?: boolean
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center",
        compact ? "gap-0.5" : "gap-1",
        className
      )}
    >
      {tokens.map((token, index) => (
        <span key={index} className="inline-flex items-center gap-0.5">
          {index > 0 && (
            <span className="text-2xs leading-none text-muted-foreground">
              +
            </span>
          )}
          <Kbd
            className={
              compact
                ? "h-4 min-w-4 rounded-[min(var(--radius-sm),3px)] px-1 text-2xs leading-none"
                : undefined
            }
          >
            {token}
          </Kbd>
        </span>
      ))}
    </span>
  )
}

export { Kbd, KbdGroup, ShortcutHint }
