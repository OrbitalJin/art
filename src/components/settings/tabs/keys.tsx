import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { ModelGlyph } from "@/components/models/model-mark";
import { modelDisplayOf } from "@/lib/ai/model-display";
import { MODELS } from "@/lib/ai/models";
import { PERSONAS } from "@/lib/ai/prompts/personas";
import {
  useModelCatalog,
  useModelCatalogStore,
} from "@/lib/store/use-model-catalog-store";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import { cn } from "@/lib/utils";
import { ChevronDown } from "lucide-react";
import React from "react";
import { RadioOption } from "./chat-radio";
import { SecretKeyField } from "./chat-keys";
import {
  CARD_CLASSES,
  SELECT_TRIGGER_CLASSES,
  SettingRow,
  SettingsCard,
  SettingsPage,
  SettingsSection,
} from "./settings-layout";

/**
 * New-session defaults live beside the keys that power them, so choosing a
 * model and choosing where its key comes from are in one place.
 */
export const KeysSettingsTab: React.FC = () => {
  const defaultModel = useSettingsStore((state) => state.defaultModel);
  const setDefaultModel = useSettingsStore((state) => state.setDefaultModel);
  const defaultPersona = useSettingsStore((state) => state.defaultPersona);
  const setDefaultPersona = useSettingsStore(
    (state) => state.setDefaultPersona,
  );
  const enterKeySends = useSettingsStore((state) => state.enterKeySends);
  const setEnterKeySends = useSettingsStore((state) => state.setEnterKeySends);
  const globalModelPicker = useSettingsStore(
    (state) => state.globalModelPicker,
  );
  const setGlobalModelPicker = useSettingsStore(
    (state) => state.setGlobalModelPicker,
  );

  const artKey = useSettingsStore((state) => state.artKey);
  const setArtKey = useSettingsStore((state) => state.setArtKey);
  const keySource = useSettingsStore((state) => state.keySource);
  const setKeySource = useSettingsStore((state) => state.setKeySource);
  const ownKeys = useSettingsStore((state) => state.ownKeys);
  const setOwnKey = useSettingsStore((state) => state.setOwnKey);
  const keysStatus = useSettingsStore((state) => state.keysStatus);
  const keysError = useSettingsStore((state) => state.keysError);
  const setModelPickerOpen = useUIStateStore(
    (state) => state.setSettingsModelPickerOpen,
  );

  const catalogModels = useModelCatalog();
  const globalModel = modelDisplayOf(defaultModel, catalogModels);

  const modelOptions = MODELS.map((model) => ({
    value: model.id,
    label: model.displayName,
  }));

  const personaOptions = Object.values(PERSONAS).map((persona) => ({
    value: persona.id,
    label: persona.label,
  }));

  const handleGlobalPickerChange = (enabled: boolean) => {
    setGlobalModelPicker(enabled);
    if (enabled) void useModelCatalogStore.getState().load();
  };

  return (
    <SettingsPage
      title="Models & keys"
      description="Where keys come from, plus the defaults for new conversations."
    >
      <SettingsSection
        title="Access"
        description="Choose where keys come from, then set the ones you own."
      >
        <div className={CARD_CLASSES}>
          <div
            role="radiogroup"
            aria-label="Key source"
            className="divide-y divide-border/50"
          >
            <RadioOption
              label="Art (managed)"
              description="Resolve your keys from Art with a single key."
              selected={keySource === "art"}
              onSelect={() => setKeySource("art")}
            />
            <RadioOption
              label="Your own keys"
              description="Use keys you provide. Stored on this device only."
              selected={keySource === "own"}
              onSelect={() => setKeySource("own")}
            />
          </div>
        </div>

        {keySource === "art" ? (
          <SettingsCard>
            <SecretKeyField
              label="Art key"
              placeholder="art key"
              value={artKey}
              status={keysStatus}
              error={keysError}
              onSave={setArtKey}
            />
          </SettingsCard>
        ) : (
          <SettingsCard>
            <SecretKeyField
              label="Gateway key"
              placeholder="gateway key"
              value={ownKeys.gateway}
              status="idle"
              error={null}
              onSave={(value) => setOwnKey("gateway", value)}
              description="Used for chat and agent models."
            />
            <SecretKeyField
              label="Search key"
              placeholder="exa key"
              value={ownKeys.exa}
              status="idle"
              error={null}
              onSave={(value) => setOwnKey("exa", value)}
              description="Used for web search and fetch tools."
            />
            <SecretKeyField
              label="Nutrition key"
              placeholder="usda key"
              value={ownKeys.usda}
              status="idle"
              error={null}
              onSave={(value) => setOwnKey("usda", value)}
              description="Used for nutrition and macros tools."
            />
            <SecretKeyField
              label="Upload secret"
              placeholder="upload secret"
              value={ownKeys.upload}
              status="idle"
              error={null}
              onSave={(value) => setOwnKey("upload", value)}
              description="Used to upload attachments."
            />
          </SettingsCard>
        )}
      </SettingsSection>

      <SettingsSection title="Assistant defaults">
        <SettingsCard>
          <SettingRow
            title="Default chat model"
            description="Model used when a session starts."
          >
            {globalModelPicker ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setModelPickerOpen(true)}
                aria-label="Choose default chat model"
                className={cn(
                  "h-8 w-60 justify-between px-2.5 text-sm font-normal shadow-none",
                )}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <ModelGlyph
                    provider={globalModel.provider}
                    isPreset={globalModel.isPreset}
                    className="size-4 text-muted-foreground"
                  />
                  <span className="truncate">{globalModel.name}</span>
                </span>
                <ChevronDown className="size-4 text-muted-foreground" />
              </Button>
            ) : (
              <Select
                value={defaultModel}
                items={modelOptions}
                onValueChange={(value) => {
                  if (value) setDefaultModel(value);
                }}
              >
                <SelectTrigger
                  className={SELECT_TRIGGER_CLASSES}
                  aria-label="Default chat model"
                >
                  <SelectValue placeholder="Select a model" />
                </SelectTrigger>
                <SelectContent>
                  {modelOptions.map((model) => (
                    <SelectItem key={model.value} value={model.value}>
                      {model.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </SettingRow>

          <SettingRow
            title="Global model picker"
            description="Pick any chat-capable AI Gateway model, grouped by provider."
          >
            <Switch
              checked={globalModelPicker}
              onCheckedChange={handleGlobalPickerChange}
              aria-label="Global model picker"
            />
          </SettingRow>

          <SettingRow
            title="Default persona"
            description="Persona used for new chat sessions."
          >
            <Select
              value={defaultPersona}
              items={personaOptions}
              onValueChange={(value) => {
                if (value) setDefaultPersona(value);
              }}
            >
              <SelectTrigger
                className={SELECT_TRIGGER_CLASSES}
                aria-label="Default chat persona"
              >
                <SelectValue placeholder="Select a persona" />
              </SelectTrigger>
              <SelectContent>
                {personaOptions.map((persona) => (
                  <SelectItem key={persona.value} value={persona.value}>
                    {persona.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </SettingRow>

          <SettingRow
            title="Enter to send"
            description="Press Enter to send, Shift+Enter for a new line."
          >
            <Switch
              checked={enterKeySends}
              onCheckedChange={setEnterKeySends}
              aria-label="Enter to send"
            />
          </SettingRow>
        </SettingsCard>
      </SettingsSection>

    </SettingsPage>
  );
};
