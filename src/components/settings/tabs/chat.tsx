import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { MODELS } from "@/lib/ai/models";
import { PERSONAS } from "@/lib/ai/prompts/personas";
import { purgeSessions } from "@/lib/store/session/commands";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import { ACCESS_MODE_TONES } from "@/lib/store/session/types";
import React from "react";
import { toast } from "sonner";
import {
  CARD_CLASSES,
  SELECT_TRIGGER_CLASSES,
  SettingRow,
  SettingsCard,
  SettingsPage,
  SettingsSection,
} from "./settings-layout";
import { SecretKeyField } from "./chat-keys";
import { RadioOption } from "./chat-radio";

export const ChatSettingsTab: React.FC = () => {
  const artKey = useSettingsStore((state) => state.artKey);
  const setArtKey = useSettingsStore((state) => state.setArtKey);
  const keySource = useSettingsStore((state) => state.keySource);
  const setKeySource = useSettingsStore((state) => state.setKeySource);
  const ownKeys = useSettingsStore((state) => state.ownKeys);
  const setOwnKey = useSettingsStore((state) => state.setOwnKey);
  const keysStatus = useSettingsStore((state) => state.keysStatus);
  const keysError = useSettingsStore((state) => state.keysError);
  const defaultModel = useSettingsStore((state) => state.defaultModel);
  const setDefaultModel = useSettingsStore((state) => state.setDefaultModel);
  const defaultPersona = useSettingsStore((state) => state.defaultPersona);
  const setDefaultPersona = useSettingsStore(
    (state) => state.setDefaultPersona,
  );
  const defaultAccessMode = useSettingsStore(
    (state) => state.defaultAccessMode,
  );
  const setDefaultAccessMode = useSettingsStore(
    (state) => state.setDefaultAccessMode,
  );
  const enterKeySends = useSettingsStore((state) => state.enterKeySends);
  const setEnterKeySends = useSettingsStore((state) => state.setEnterKeySends);

  const handleClearHistory = () => {
    purgeSessions();
    toast.success("Chat history cleared");
  };

  const modelOptions = MODELS.map((model) => ({
    value: model.id,
    label: model.displayName,
  }));

  const personaOptions = Object.values(PERSONAS).map((persona) => ({
    value: persona.id,
    label: persona.label,
  }));

  const modelItems = modelOptions.map((model) => (
    <SelectItem key={model.value} value={model.value}>
      {model.label}
    </SelectItem>
  ));

  const personaItems = personaOptions.map((persona) => (
    <SelectItem key={persona.value} value={persona.value}>
      {persona.label}
    </SelectItem>
  ));

  return (
    <SettingsPage
      title="Assistant"
      description="Defaults for new sessions."
    >
      <SettingsSection title="Access">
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

      <SettingsSection title="Chat">
        <SettingsCard>
          <SettingRow
            title="Default chat model"
            description="Model used for new chat sessions."
          >
            <Select
              value={defaultModel}
              items={modelOptions}
              onValueChange={(value) => {
                if (value) setDefaultModel(value)
              }}
            >
              <SelectTrigger
                className={SELECT_TRIGGER_CLASSES}
                aria-label="Default chat model"
              >
                <SelectValue placeholder="Select a model" />
              </SelectTrigger>
              <SelectContent>
                {modelItems}
              </SelectContent>
            </Select>
          </SettingRow>

          <SettingRow
            title="Default chat persona"
            description="Persona used for new chat sessions."
          >
            <Select
              value={defaultPersona}
              items={personaOptions}
              onValueChange={(value) => {
                if (value) setDefaultPersona(value)
              }}
            >
              <SelectTrigger
                className={SELECT_TRIGGER_CLASSES}
                aria-label="Default chat persona"
              >
                <SelectValue placeholder="Select a persona" />
              </SelectTrigger>
              <SelectContent>
                {personaItems}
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

      <SettingsSection
        title="Tools & access"
        description="What the assistant may do in a new session."
      >
        <div className={CARD_CLASSES}>
          <div className="flex flex-col gap-0.5 px-4 py-3.5">
            <p className="text-[13px] font-medium text-foreground">
              Default access mode
            </p>
            <p className="text-xs text-muted-foreground">
              What the agent may do without asking.
            </p>
          </div>
          <div
            role="radiogroup"
            aria-label="Default access mode"
            className="divide-y divide-border/50"
          >
            <RadioOption
              tone={ACCESS_MODE_TONES["readonly"]}
              label="Read only"
              description="The agent can read, search, and ask questions, but cannot create, edit, or delete anything."
              selected={defaultAccessMode === "readonly"}
              onSelect={() => setDefaultAccessMode("readonly")}
            />
            <RadioOption
              tone={ACCESS_MODE_TONES["confirm"]}
              label="Ask to write"
              description="Reads run freely; every create, edit, or delete pauses for your approval first."
              selected={defaultAccessMode === "confirm"}
              onSelect={() => setDefaultAccessMode("confirm")}
            />
            <RadioOption
              tone={ACCESS_MODE_TONES["autonomous"]}
              label="Autonomous"
              description="The agent runs tools immediately, including writes, without waiting for you."
              selected={defaultAccessMode === "autonomous"}
              onSelect={() => setDefaultAccessMode("autonomous")}
            />
          </div>
        </div>
      </SettingsSection>

      <SettingsSection title="Data">
        <SettingsCard>
          <SettingRow
            title="Delete chat history"
            description="Permanently delete all conversations."
          >
            <ConfirmDialog
              trigger={
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 text-xs text-destructive shadow-none hover:bg-destructive/10 hover:text-destructive"
                >
                  Delete all
                </Button>
              }
              title="Delete all chat history?"
              description="Every session will be permanently deleted. This can't be undone."
              confirmLabel="Delete all"
              onConfirm={handleClearHistory}
            />
          </SettingRow>
        </SettingsCard>
      </SettingsSection>
    </SettingsPage>
  );
};
