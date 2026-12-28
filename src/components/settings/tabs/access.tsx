import { useSettingsStore } from "@/lib/store/use-settings-store";
import { ACCESS_MODE_TONES } from "@/lib/store/session/types";
import React from "react";
import { toast } from "sonner";
import { RadioOption } from "./chat-radio";
import {
  CARD_CLASSES,
  SettingsPage,
  SettingsSection,
} from "./settings-layout";

/** What the agent may do without asking, for new sessions. */
export const AccessSettingsTab: React.FC = () => {
  const defaultAccessMode = useSettingsStore(
    (state) => state.defaultAccessMode,
  );
  const setDefaultAccessMode = useSettingsStore(
    (state) => state.setDefaultAccessMode,
  );
  const resetAccessDefaults = useSettingsStore(
    (state) => state.resetAccessDefaults,
  );

  const resetAccess = () => {
    resetAccessDefaults();
    toast.success("Access & tools defaults restored");
  };

  return (
    <SettingsPage
      title="Access & tools"
      description="What the assistant may do in a new session."
      restore={{
        label: "Restore Access & tools defaults",
        title: "Restore Access & tools defaults?",
        description:
          "Resets the default access mode for new sessions. Connected folders and session history stay untouched.",
        onConfirm: resetAccess,
      }}
    >
      <SettingsSection
        title="Default access mode"
        description="What the agent may do without asking."
      >
        <div className={CARD_CLASSES}>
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
    </SettingsPage>
  );
};
