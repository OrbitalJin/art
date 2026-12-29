import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  Check,
  ChevronDown,
  Eye,
  FileText,
  Globe,
  Layers,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { MODELS, type Model, type ModelId } from "@/lib/ai/models";
import { TOP_PROVIDERS } from "@/lib/ai/model-policy";
import {
  formatContext,
  formatPriceTier,
  matchesModelQuery,
  priceTierOf,
  providerMeta,
  selectVisibleGatewayModels,
  sortModelsNewest,
  type GatewayModel,
  type PriceTier,
} from "@/lib/ai/gateway-catalog";
import { useModelCatalogStore } from "@/lib/store/use-model-catalog-store";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import { ArtLogo, ModelGlyph } from "./model-mark";
import { ProviderLogo } from "./provider-logo";

type CapabilityFilter = "vision" | "reasoning" | "web-search" | "open-weights";
type PickerView = "all" | "favorites" | `provider:${string}`;

const CAPABILITY_FILTERS: readonly {
  tag: CapabilityFilter;
  label: string;
}[] = [
  { tag: "vision", label: "Vision" },
  { tag: "reasoning", label: "Reasoning" },
  { tag: "web-search", label: "Web search" },
  { tag: "open-weights", label: "Open weights" },
];

const CAPABILITY_GLYPHS: readonly [string, LucideIcon, string][] = [
  ["reasoning", Sparkles, "Reasoning"],
  ["tool-use", Wrench, "Tool use"],
  ["vision", Eye, "Vision"],
  ["web-search", Globe, "Web search"],
  ["file-input", FileText, "File input"],
];

const tierClassName = (tier: PriceTier): string =>
  tier === 3
    ? "text-amber-500/75"
    : tier === 2
      ? "text-content-primary"
      : "text-content-tertiary";

const rowTitle = (model: GatewayModel): string => {
  const price =
    model.outputPrice !== null
      ? ` · $${model.inputPrice?.toFixed(2) ?? "?"} in / $${model.outputPrice.toFixed(2)} out per 1M tokens`
      : "";
  const context = model.context
    ? ` · ${model.context.toLocaleString("en-US")} context`
    : "";
  return `${model.id}${price}${context}`;
};

const CapabilityGlyphs: React.FC<{ tags: readonly string[] }> = ({ tags }) => {
  const shown = CAPABILITY_GLYPHS.filter(([tag]) => tags.includes(tag)).slice(
    0,
    3,
  );
  if (!shown.length) return null;

  return (
    <span className="hidden shrink-0 items-center gap-1.5 text-content-tertiary sm:inline-flex">
      {shown.map(([tag, Icon, label]) => (
        <span key={tag} title={label} className="inline-flex">
          <Icon className="size-3" aria-hidden="true" />
        </span>
      ))}
    </span>
  );
};

interface ModelRowProps {
  model: GatewayModel;
  selected: boolean;
  favorite: boolean;
  onSelect: (id: string) => void;
  onToggleFavorite: (id: string) => void;
}

const ModelRow: React.FC<ModelRowProps> = ({
  model,
  selected,
  favorite,
  onSelect,
  onToggleFavorite,
}) => {
  const tier = priceTierOf(model.outputPrice);

  return (
    <div
      role="option"
      aria-selected={selected}
      tabIndex={0}
      data-model-row
      title={rowTitle(model)}
      onClick={() => onSelect(model.id)}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect(model.id);
        }
      }}
      className={cn(
        "group relative flex min-h-[58px] cursor-pointer items-center gap-3 rounded-[10px] px-2 py-2.5",
        "outline-none transition-colors hover:bg-accent/45 focus-visible:ring-2 focus-visible:ring-ring/50",
        selected &&
          "bg-primary/[0.06] before:absolute before:top-[13px] before:bottom-[13px] before:left-0 before:w-0.5 before:rounded-full before:bg-primary/70",
      )}
    >
      <ModelGlyph
        provider={model.provider}
        className="size-[19px] text-content-tertiary"
      />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex min-w-0 items-center gap-1.5">
          <span
            className={cn(
              "truncate text-sm leading-tight font-medium transition-colors group-hover:text-foreground",
              selected ? "text-foreground" : "text-content-secondary",
            )}
          >
            {model.name}
          </span>
          <span
            className={cn(
              "shrink-0 font-mono text-xs tracking-[0.07em]",
              tierClassName(tier),
            )}
            title="Approx. price tier based on output cost"
          >
            {formatPriceTier(tier)}
          </span>
          <span className="shrink-0 font-mono text-xs text-content-tertiary">
            {formatContext(model.context)}
          </span>
          <button
            type="button"
            aria-label={
              favorite ? "Remove from favorites" : "Add to favorites"
            }
            aria-pressed={favorite}
            onClick={(event) => {
              event.stopPropagation();
              onToggleFavorite(model.id);
            }}
            onKeyDown={(event) => event.stopPropagation()}
            className={cn(
              "-ml-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-[5px]",
              "outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50",
              favorite
                ? "text-amber-500/80"
                : "text-transparent group-hover:text-content-tertiary focus-visible:text-content-tertiary",
            )}
          >
            <Star
              className="size-3"
              fill={favorite ? "currentColor" : "none"}
              aria-hidden="true"
            />
          </button>
        </span>
        <span className="truncate text-xs leading-snug text-content-tertiary">
          {model.description || "\u00a0"}
        </span>
      </span>
      <CapabilityGlyphs tags={model.tags} />
    </div>
  );
};

const GroupHead: React.FC<{
  provider: string | null;
  count: number;
  art?: boolean;
}> = ({ provider, count, art }) => (
  <div className="sticky top-0 z-[5] bg-card pb-1">
    <div className="flex h-7 items-center gap-2 px-2">
      {art ? (
        <ArtLogo className="size-[18px] text-content-tertiary" />
      ) : (
        <ProviderLogo
          logo={provider ? providerMeta(provider).logo : null}
          className="size-[18px] text-content-tertiary"
        />
      )}
      <span className="text-xs font-medium text-content-secondary">
        {art ? "Art picks" : provider ? providerMeta(provider).name : ""}
      </span>
      <span className="font-mono text-xs text-content-tertiary">{count}</span>
      <span aria-hidden="true" className="ml-1 h-px min-w-6 flex-1 bg-border/35" />
    </div>
  </div>
);

const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: ReactNode;
}> = ({ title, description, action }) => (
  <div className="px-5 py-12 text-center">
    <p className="text-sm font-medium text-foreground">{title}</p>
    <p className="mt-1 text-xs leading-relaxed text-content-secondary">
      {description}
    </p>
    {action}
  </div>
);

const FooterKey: React.FC<{ children: ReactNode; label: string }> = ({
  children,
  label,
}) => (
  <span className="inline-flex items-center gap-1">
    {children}
    {label}
  </span>
);

const Kbd: React.FC<{ children: ReactNode }> = ({ children }) => (
  <kbd className="rounded-[3px] border border-border/60 px-1 font-mono text-xs leading-3 text-content-tertiary">
    {children}
  </kbd>
);

interface ModelPickerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: ModelId;
  onSelect: (id: ModelId) => void;
}

export const ModelPickerDialog: React.FC<ModelPickerDialogProps> = ({
  open,
  onOpenChange,
  value,
  onSelect,
}) => {
  const catalogModels = useModelCatalogStore((state) => state.models);
  const status = useModelCatalogStore((state) => state.status);
  const error = useModelCatalogStore((state) => state.error);
  const favoriteModels = useSettingsStore((state) => state.favoriteModels);
  const toggleFavoriteModel = useSettingsStore(
    (state) => state.toggleFavoriteModel,
  );

  const [query, setQuery] = useState("");
  const [view, setView] = useState<PickerView>("all");
  const [filters, setFilters] = useState<Set<CapabilityFilter>>(new Set());
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [filterOpen, setFilterOpen] = useState(false);

  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) void useModelCatalogStore.getState().load();
  }, [open]);

  const visibleModels = useMemo(
    () => selectVisibleGatewayModels(catalogModels),
    [catalogModels],
  );
  const visibleIds = useMemo(
    () => new Set(visibleModels.map((model) => model.id)),
    [visibleModels],
  );
  const presetGatewayIds = useMemo(
    () => new Set(MODELS.map((preset) => preset.type)),
    [],
  );
  const providerModels = useMemo(
    () =>
      visibleModels.filter((model) => !presetGatewayIds.has(model.id)),
    [visibleModels, presetGatewayIds],
  );

  const modelsByProvider = useMemo(() => {
    const groups = new Map<string, GatewayModel[]>();
    for (const model of providerModels) {
      const list = groups.get(model.provider) ?? [];
      list.push(model);
      groups.set(model.provider, list);
    }
    for (const [provider, list] of groups) {
      groups.set(provider, sortModelsNewest(list));
    }
    return groups;
  }, [providerModels]);

  const providerOrder = useMemo(
    () => TOP_PROVIDERS.filter((provider) => modelsByProvider.has(provider)),
    [modelsByProvider],
  );

  const artPicks = useMemo(
    () =>
      MODELS.filter((preset) => visibleIds.has(preset.type)).map((preset) => ({
        preset,
        gateway: visibleModels.find((model) => model.id === preset.type),
      })),
    [visibleIds, visibleModels],
  );

  const favorites = useMemo(
    () => new Set(favoriteModels),
    [favoriteModels],
  );

  const filtered = (models: readonly GatewayModel[]): GatewayModel[] => {
    if (!filters.size) return [...models];
    return models.filter((model) =>
      [...filters].every((tag) => model.tags.includes(tag)),
    );
  };

  const presetMatches = (
    preset: Model,
    gateway: GatewayModel | undefined,
  ): boolean => {
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return `${preset.displayName} ${preset.type} ${preset.description} ${
      gateway?.name ?? ""
    }`
      .toLowerCase()
      .includes(q);
  };

  const closeAndReset = () => {
    setQuery("");
    setView("all");
    setFilters(new Set());
    setExpanded(new Set());
    setFilterOpen(false);
    onOpenChange(false);
  };

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      closeAndReset();
      return;
    }
    onOpenChange(true);
  };

  const choose = (id: ModelId) => {
    onSelect(id);
    closeAndReset();
  };

  const toggleFilter = (tag: CapabilityFilter) => {
    setFilters((current) => {
      const next = new Set(current);
      if (next.has(tag)) next.delete(tag);
      else next.add(tag);
      return next;
    });
  };

  const moveRowFocus = (
    event: KeyboardEvent<HTMLDivElement>,
    direction: 1 | -1 | "first" | "last",
  ) => {
    const rows = Array.from(
      listRef.current?.querySelectorAll<HTMLElement>("[data-model-row]") ?? [],
    );
    if (!rows.length) return;
    const current = rows.indexOf(document.activeElement as HTMLElement);
    let next: number;
    if (direction === "first") next = 0;
    else if (direction === "last") next = rows.length - 1;
    else next = current === -1 ? 0 : current + direction;
    if (next < 0 || next >= rows.length) return;
    event.preventDefault();
    rows[next]?.focus();
  };

  const onListKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowDown") moveRowFocus(event, 1);
    else if (event.key === "ArrowUp") moveRowFocus(event, -1);
    else if (event.key === "Home") moveRowFocus(event, "first");
    else if (event.key === "End") moveRowFocus(event, "last");
  };

  const onSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      const first = listRef.current?.querySelector<HTMLElement>(
        "[data-model-row], [data-pick]",
      );
      if (first) {
        event.preventDefault();
        first.focus();
      }
      return;
    }
    if (event.key === "Enter" && query.trim()) {
      const first = listRef.current?.querySelector<HTMLElement>(
        "[data-model-row], [data-pick]",
      );
      if (first) {
        event.preventDefault();
        first.click();
      }
    }
  };

  const q = query.trim().toLowerCase();
  const canSelect = status === "ready" || catalogModels.length > 0;

  let body: ReactNode;
  let countLabel: string;

  if (!canSelect && status === "error") {
    countLabel = "Catalog unavailable";
    body = (
      <EmptyState
        title="Couldn't load models"
        description={error ?? "Check your connection and try again."}
        action={
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={() => void useModelCatalogStore.getState().load({ force: true })}
          >
            Try again
          </Button>
        }
      />
    );
  } else if (!canSelect) {
    countLabel = "Loading models";
    body = (
      <div className="flex h-full flex-col items-center justify-center gap-2 text-content-secondary">
        <Spinner className="size-4" />
        <span className="text-xs">Loading models…</span>
      </div>
    );
  } else {
    const sections: ReactNode[] = [];
    let modelCount = 0;
    const resultProviders = new Set<string>();
    let emptyTitle = "";
    let emptyDescription = "";
    let emptyAction: ReactNode = null;

    const renderRows = (models: readonly GatewayModel[]) =>
      models.map((model) => (
        <ModelRow
          key={model.id}
          model={model}
          selected={value === model.id}
          favorite={favorites.has(model.id)}
          onSelect={choose}
          onToggleFavorite={toggleFavoriteModel}
        />
      ));

    const renderPicks = (picks: typeof artPicks) => {
      if (!picks.length) return;
      sections.push(
        <GroupHead key="art-picks-head" provider={null} count={picks.length} art />,
        <div
          key="art-picks"
          className="grid gap-2 px-1 pt-1 pb-3"
          style={{
            gridTemplateColumns: `repeat(${Math.max(picks.length, 1)}, minmax(0, 1fr))`,
          }}
        >
          {picks.map(({ preset, gateway }) => {
            const selected = value === preset.id;
            const tier =
              gateway?.outputPrice != null
                ? priceTierOf(gateway.outputPrice)
                : preset.tier;
            return (
              <button
                key={preset.id}
                type="button"
                data-pick
                aria-pressed={selected}
                onClick={() => choose(preset.id)}
                className={cn(
                  "relative flex min-w-0 flex-col gap-0.5 rounded-[11px] border px-3 py-2.5 text-left",
                  "outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50",
                  selected
                    ? "border-primary/50 bg-primary/[0.07]"
                    : "border-border/60 bg-card/45 hover:border-foreground/20 hover:bg-card/70",
                )}
              >
                <span className="flex min-w-0 items-center gap-1.5 pr-4">
                  <span
                    className={cn(
                      "truncate text-sm font-medium transition-colors",
                      selected ? "text-foreground" : "text-content-secondary",
                    )}
                  >
                    {preset.displayName}
                  </span>
                  <span
                    className={cn(
                      "shrink-0 font-mono text-xs tracking-[0.07em]",
                      tierClassName(tier),
                    )}
                  >
                    {formatPriceTier(tier)}
                  </span>
                </span>
                <span className="truncate text-xs text-content-tertiary">
                  {gateway?.name ?? preset.type}
                </span>
                {selected && (
                  <Check
                    className="absolute top-2.5 right-2.5 size-3 text-primary"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>,
      );
      modelCount += picks.length;
      for (const { gateway } of picks) {
        if (gateway) resultProviders.add(gateway.provider);
      }
    };

    const addProviderSection = (
      provider: string,
      models: readonly GatewayModel[],
      options?: { collapse?: boolean; header?: boolean },
    ) => {
      if (!models.length) return;
      const isExpanded = expanded.has(provider);
      const shown =
        options?.collapse && !isExpanded ? models.slice(0, 3) : models;
      sections.push(
        ...(options?.header === false
          ? []
          : [
              <GroupHead
                key={`head-${provider}`}
                provider={provider}
                count={models.length}
              />,
            ]),
        ...renderRows(shown),
      );
      if (options?.collapse && !isExpanded && models.length > 3) {
        sections.push(
          <button
            key={`show-${provider}`}
            type="button"
            onClick={() =>
              setExpanded((current) => new Set(current).add(provider))
            }
            className="flex w-full items-center gap-1.5 rounded-[7px] px-2 pt-1.5 pb-2.5 text-left text-xs text-content-tertiary outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <ChevronDown className="size-3" aria-hidden="true" />
            Show all {models.length}
          </button>,
        );
      }
      modelCount += shown.length;
      resultProviders.add(provider);
    };

    if (q) {
      // Search spans the full visible catalog.
      const matchingPicks = artPicks.filter(({ preset, gateway }) =>
        presetMatches(preset, gateway),
      );
      const matchingRaw = providerModels.filter(
        (model) => filtered([model]).length > 0 && matchesModelQuery(model, q),
      );
      if (!matchingPicks.length && !matchingRaw.length) {
        emptyTitle = `No models match “${query.trim()}”`;
        emptyDescription =
          "Try a shorter name, a provider, or clear the filters.";
        emptyAction = (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={() => {
              setQuery("");
              searchRef.current?.focus();
            }}
          >
            Clear search
          </Button>
        );
      } else {
        renderPicks(matchingPicks);
        for (const provider of providerOrder) {
          addProviderSection(
            provider,
            matchingRaw.filter((model) => model.provider === provider),
          );
        }
      }
      countLabel = `${modelCount} model${modelCount === 1 ? "" : "s"} · ${
        resultProviders.size
      } provider${resultProviders.size === 1 ? "" : "s"}`;
    } else if (view === "favorites") {
      const favs = providerModels.filter(
        (model) => favorites.has(model.id) && filtered([model]).length > 0,
      );
      if (!favs.length) {
        emptyTitle = "No favorites yet";
        emptyDescription = "Star a model to keep it close.";
        if (filters.size) {
          emptyAction = (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={() => setFilters(new Set())}
            >
              Clear filters
            </Button>
          );
        }
      } else {
        for (const provider of providerOrder) {
          addProviderSection(
            provider,
            favs.filter((model) => model.provider === provider),
          );
        }
      }
      countLabel = `${modelCount} model${modelCount === 1 ? "" : "s"} · ${
        resultProviders.size
      } provider${resultProviders.size === 1 ? "" : "s"}`;
    } else if (view.startsWith("provider:")) {
      const provider = view.slice("provider:".length);
      const list = filtered(modelsByProvider.get(provider) ?? []);
      if (!list.length) {
        emptyTitle = "No models match these filters";
        emptyDescription =
          "Clear a capability filter to see this provider's models.";
        emptyAction = (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={() => setFilters(new Set())}
          >
            Clear filters
          </Button>
        );
      } else {
        addProviderSection(provider, list, { header: false });
      }
      countLabel = `${modelCount} model${modelCount === 1 ? "" : "s"} · 1 provider`;
    } else {
      const matchingPicks = artPicks.filter(
        ({ gateway }) => gateway !== undefined && filtered([gateway]).length > 0,
      );
      const anyRaw = productHasFiltered(providerModels, filters);
      if (!matchingPicks.length && !anyRaw) {
        emptyTitle = "No models match these filters";
        emptyDescription = "Clear a capability filter to see all models.";
        emptyAction = (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={() => setFilters(new Set())}
          >
            Clear filters
          </Button>
        );
      } else {
        renderPicks(matchingPicks);
        for (const provider of providerOrder) {
          addProviderSection(
            provider,
            filtered(modelsByProvider.get(provider) ?? []),
            { collapse: true },
          );
        }
      }
      const totalMatchingRaw = providerModels.filter(
        (model) => filtered([model]).length > 0,
      ).length;
      const totalMatching = totalMatchingRaw + matchingPicks.length;
      countLabel = `${totalMatching} model${
        totalMatching === 1 ? "" : "s"
      } · ${resultProviders.size} provider${
        resultProviders.size === 1 ? "" : "s"
      }`;
    }

    body =
      sections.length > 0 ? (
        sections
      ) : (
        <EmptyState
          title={emptyTitle}
          description={emptyDescription}
          action={emptyAction}
        />
      );
  }

  const activeView: PickerView = q ? "all" : view;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex h-[660px] max-h-[calc(100dvh-2rem)] w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-[640px]"
      >
        <DialogHeader className="sr-only">
          <DialogTitle>Choose a model</DialogTitle>
          <DialogDescription>
            Pick any chat-capable model from the AI Gateway, grouped by
            provider.
          </DialogDescription>
        </DialogHeader>

        <div className="relative z-10 flex h-14 flex-none items-center gap-2 border-b border-border/60 pr-3 pl-4">
          <Search
            className="size-4 shrink-0 text-content-tertiary"
            aria-hidden="true"
          />
          <input
            ref={searchRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={onSearchKeyDown}
            placeholder="Search models..."
            aria-label="Search models"
            autoComplete="off"
            spellCheck={false}
            autoFocus
            className="h-full min-w-0 flex-1 bg-transparent px-1 text-sm outline-none placeholder:text-content-tertiary"
          />
          {query && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Clear search"
              onClick={() => {
                setQuery("");
                searchRef.current?.focus();
              }}
              className="text-content-secondary"
            >
              <X className="size-3.5" />
            </Button>
          )}
          <Popover open={filterOpen} onOpenChange={setFilterOpen}>
            <PopoverTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Filter by capability"
                  className={cn(
                    "relative size-8 text-content-secondary",
                    filters.size > 0 && "bg-accent text-foreground",
                  )}
                />
              }
            >
              <SlidersHorizontal className="size-4" />
            </PopoverTrigger>
            <PopoverContent
              align="end"
              sideOffset={6}
              className="w-52 gap-0 p-1.5"
            >
              {CAPABILITY_FILTERS.map(({ tag, label }) => {
                const on = filters.has(tag);
                const count = visibleModels.filter((model) =>
                  model.tags.includes(tag),
                ).length;
                return (
                  <button
                    key={tag}
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={on}
                    onClick={() => toggleFilter(tag)}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50",
                      on ? "text-foreground" : "text-content-secondary",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-3.5 shrink-0 items-center justify-center rounded-[3px] border",
                        on
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border",
                      )}
                    >
                      {on && <Check className="size-2.5" />}
                    </span>
                    {label}
                    <span className="ml-auto font-mono text-xs text-content-tertiary">
                      {count}
                    </span>
                  </button>
                );
              })}
              <div className="mx-1 my-1 border-t border-border/60" />
              <p className="px-2 pb-1 text-xs leading-relaxed text-content-tertiary">
                Top 8 providers only. Batch variants and non-chat models are
                hidden.
              </p>
              <button
                type="button"
                disabled={filters.size === 0}
                onClick={() => setFilters(new Set())}
                className="w-full rounded-md px-2 py-1.5 text-left text-xs text-content-secondary outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-40"
              >
                Clear filters
              </button>
            </PopoverContent>
          </Popover>
        </div>

        <div className="flex min-h-0 flex-1">
          <nav
            aria-label="Providers"
            className="flex w-[58px] flex-none flex-col items-center gap-[5px] overflow-hidden border-r border-border/60 px-2 py-2.5"
          >
            <button
              type="button"
              title="All models"
              aria-label="All models"
              aria-pressed={activeView === "all"}
              onClick={() => {
                setView("all");
                setQuery("");
              }}
              className={cn(
                "flex size-[38px] flex-none items-center justify-center rounded-[10px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50",
                activeView === "all"
                  ? "bg-accent text-foreground"
                  : "text-content-tertiary hover:bg-accent/60 hover:text-foreground",
              )}
            >
              <Layers className="size-[17px]" aria-hidden="true" />
            </button>
            <button
              type="button"
              title="Favorites"
              aria-label="Favorites"
              aria-pressed={activeView === "favorites"}
              onClick={() => {
                setView("favorites");
                setQuery("");
              }}
              className={cn(
                "flex size-[38px] flex-none items-center justify-center rounded-[10px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50",
                activeView === "favorites"
                  ? "bg-accent text-foreground"
                  : "text-content-tertiary hover:bg-accent/60 hover:text-foreground",
              )}
            >
              <Star className="size-[17px]" aria-hidden="true" />
            </button>
            <span
              aria-hidden="true"
              className="my-0.5 h-px w-5 flex-none bg-border/65"
            />
            {providerOrder.map((provider) => {
              const active = activeView === `provider:${provider}`;
              const count = modelsByProvider.get(provider)?.length ?? 0;
              return (
                <button
                  key={provider}
                  type="button"
                  title={`${providerMeta(provider).name} · ${count} model${
                    count === 1 ? "" : "s"
                  }`}
                  aria-label={`${providerMeta(provider).name}, ${count} models`}
                  aria-pressed={active}
                  onClick={() => {
                    setView(`provider:${provider}`);
                    setQuery("");
                    setExpanded((current) =>
                      new Set(current).add(provider),
                    );
                  }}
                  className={cn(
                    "flex size-[38px] flex-none items-center justify-center rounded-[10px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50",
                    active
                      ? "bg-accent text-foreground"
                      : "text-content-tertiary hover:bg-accent/60 hover:text-foreground",
                  )}
                >
                  <ProviderLogo
                    logo={providerMeta(provider).logo}
                    className="size-[21px]"
                  />
                </button>
              );
            })}
          </nav>

          <div
            ref={listRef}
            role="listbox"
            aria-label="Models"
            onKeyDown={onListKeyDown}
            className="min-w-0 flex-1 overflow-y-auto px-3 pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {body}
          </div>
        </div>

        <div className="flex h-[34px] flex-none items-center justify-between gap-3 border-t border-border/60 pr-3.5 pl-4 font-mono text-xs text-content-tertiary">
          <span>{countLabel}</span>
          <span className="hidden items-center gap-3 sm:inline-flex">
            <FooterKey
              label="navigate"
            >
              <Kbd>↑</Kbd>
              <Kbd>↓</Kbd>
            </FooterKey>
            <FooterKey label="select">
              <Kbd>↵</Kbd>
            </FooterKey>
            <FooterKey label="close">
              <Kbd>esc</Kbd>
            </FooterKey>
          </span>
        </div>
      </DialogContent>
    </Dialog>
  );
};

/** True when at least one model survives the active capability filters. */
const productHasFiltered = (
  models: readonly GatewayModel[],
  filters: ReadonlySet<CapabilityFilter>,
): boolean =>
  models.some((model) => [...filters].every((tag) => model.tags.includes(tag)));
