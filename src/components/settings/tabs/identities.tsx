import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  INPUT_CLASSES,
  SettingsPage,
  SettingsSection,
  TEXTAREA_CLASSES,
} from "./settings-layout";

const PROFILE_AREA_CLASSES = cn(
  TEXTAREA_CLASSES,
  "field-sizing-fixed h-14 min-h-14 resize-none"
);

const PROFILE_AREA_TALL_CLASSES = "h-[5.625rem] min-h-[5.625rem]";

type ProfileFieldKind = "input" | "area" | "tall";

interface ProfileFieldSpec {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  kind?: ProfileFieldKind;
  /** Fill both columns on the desktop sheet. */
  wide?: boolean;
}

const ProfileField: React.FC<ProfileFieldSpec> = ({
  id,
  label,
  placeholder,
  value,
  onChange,
  kind = "input",
  wide,
}) => (
  <div className={cn("min-w-0", wide && "sm:col-span-2")}>
    <label
      htmlFor={id}
      className="mb-1.5 block text-xs leading-[1.3] font-medium text-foreground"
    >
      {label}
    </label>
    {kind === "input" ? (
      <Input
        id={id}
        className={INPUT_CLASSES}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    ) : (
      <Textarea
        id={id}
        rows={kind === "tall" ? 3 : 2}
        className={cn(
          PROFILE_AREA_CLASSES,
          kind === "tall" && PROFILE_AREA_TALL_CLASSES
        )}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    )}
  </div>
);

const ProfileFields: React.FC<{ fields: ProfileFieldSpec[] }> = ({ fields }) => (
  <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
    {fields.map((field) => (
      <ProfileField key={field.id} {...field} />
    ))}
  </div>
);

export const IdentitiesSettingsTab = () => {
  const userProfile = useSettingsStore((state) => state.userProfile);
  const setUserProfile = useSettingsStore((state) => state.setUserProfile);
  const agentProfile = useSettingsStore((state) => state.agentProfile);
  const setAgentProfile = useSettingsStore((state) => state.setAgentProfile);
  const resetIdentityDefaults = useSettingsStore(
    (state) => state.resetIdentityDefaults,
  );

  const resetIdentities = () => {
    resetIdentityDefaults();
    toast.success("Identities defaults restored");
  };

  const userFields: ProfileFieldSpec[] = [
    {
      id: "user-name",
      label: "Name",
      placeholder: "Enter your name",
      value: userProfile.name,
      onChange: (name) => setUserProfile({ name }),
    },
    {
      id: "user-occupation",
      label: "Occupation",
      placeholder: "e.g. Marketing student, Engineer, etc.",
      value: userProfile.occupation,
      onChange: (occupation) => setUserProfile({ occupation }),
    },
    {
      id: "user-languages",
      label: "Languages",
      placeholder: "e.g. English, Japanese, Spanish",
      value: userProfile.languages,
      onChange: (languages) => setUserProfile({ languages }),
    },
    {
      id: "user-goals",
      label: "Current goals",
      placeholder: "e.g. Learning Japanese, building a web app",
      value: userProfile.goals,
      onChange: (goals) => setUserProfile({ goals }),
    },
    {
      id: "user-about",
      label: "About you",
      placeholder:
        "Interests, values, preferences, and anything worth sharing.",
      value: userProfile.about,
      onChange: (about) => setUserProfile({ about }),
      kind: "area",
      wide: true,
    },
  ];

  const agentFields: ProfileFieldSpec[] = [
    {
      id: "agent-personality",
      label: "Personality",
      placeholder: "e.g. Calm, analytical, intellectually curious",
      value: agentProfile.personality,
      onChange: (personality) => setAgentProfile({ personality }),
      kind: "area",
      wide: true,
    },
    {
      id: "agent-communication",
      label: "Communication style",
      placeholder: "How Art speaks and presents information.",
      value: agentProfile.communicationStyle,
      onChange: (communicationStyle) => setAgentProfile({ communicationStyle }),
      kind: "tall",
    },
    {
      id: "agent-background",
      label: "Background",
      placeholder: "What Art knows about itself.",
      value: agentProfile.background,
      onChange: (background) => setAgentProfile({ background }),
      kind: "tall",
    },
    {
      id: "agent-quirks",
      label: "Quirks",
      placeholder: "e.g. References classical music, asks clarifying questions",
      value: agentProfile.quirks,
      onChange: (quirks) => setAgentProfile({ quirks }),
      wide: true,
    },
  ];

  return (
    <SettingsPage
      title="Identities"
      description="Shape who you are and who Art is."
      className="gap-4"
      restore={{
        label: "Restore Identities defaults",
        title: "Restore Identities defaults?",
        description:
          "Restores your profile and Art's persona to the built-in defaults.",
        onConfirm: resetIdentities,
      }}
    >
      <SettingsSection
        title="You"
        description="Help Art know who you are."
      >
        <ProfileFields fields={userFields} />
      </SettingsSection>

      <SettingsSection
        title="Art"
        description="Shape Art's personality and communication style."
      >
        <ProfileFields fields={agentFields} />
      </SettingsSection>
    </SettingsPage>
  );
};
