import { cn } from "@/lib/utils";
import { providerMeta } from "@/lib/ai/gateway-catalog";
import { ProviderLogo } from "./provider-logo";

/** A single glyph for a model: the provider mark, or the Art-pick initial. */
export const ModelGlyph: React.FC<{
  provider?: string;
  isPreset?: boolean;
  className?: string;
}> = ({ provider, isPreset, className }) => {
  if (isPreset) {
    return (
      <span
        aria-hidden="true"
        className={cn(
          "inline-flex shrink-0 items-center justify-center font-serif text-base leading-none italic",
          className,
        )}
      >
        A
      </span>
    );
  }

  return (
    <ProviderLogo
      logo={provider ? providerMeta(provider).logo : null}
      className={className}
    />
  );
};
