import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import { cn } from "@/lib/utils";
import {
  INPUT_CLASSES,
  SettingsCard,
  SettingsPage,
  SettingsSection,
  TEXTAREA_CLASSES,
} from "./settings-layout";

interface ProfileFieldSpec {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  /** Textarea height for multiline fields; omit for a single-line input. */
  minHeight?: string;
}

const ProfileField: React.FC<ProfileFieldSpec> = ({
  id,
  label,
  placeholder,
  value,
  onChange,
  minHeight,
}) => (
  <div className="flex flex-col gap-2 px-4 py-4">
    <label htmlFor={id} className="text-[13px] font-medium text-foreground">
      {label}
    </label>
    {minHeight ? (
      <Textarea
        id={id}
        className={cn(TEXTAREA_CLASSES, minHeight)}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    ) : (
      <Input
        id={id}
        className={INPUT_CLASSES}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    )}
  </div>
);

export const IdentitiesSettingsTab = () => {
  const userProfile = useSettingsStore((state) => state.userProfile);
  const setUserProfile = useSettingsStore((state) => state.setUserProfile);
  const agentProfile = useSettingsStore((state) => state.agentProfile);
  const setAgentProfile = useSettingsStore((state) => state.setAgentProfile);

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
      placeholder: "Interests, values, preferences, and anything worth sharing.",
      value: userProfile.about,
      onChange: (about) => setUserProfile({ about }),
      minHeight: "min-h-[120px]",
    },
  ];

  const agentFields: ProfileFieldSpec[] = [
    {
      id: "agent-personality",
      label: "Personality",
      placeholder: "e.g. Calm, analytical, intellectually curious",
      value: agentProfile.personality,
      onChange: (personality) => setAgentProfile({ personality }),
      minHeight: "min-h-[72px]",
    },
    {
      id: "agent-communication",
      label: "Communication style",
      placeholder: "How Art speaks and presents information.",
      value: agentProfile.communicationStyle,
      onChange: (communicationStyle) => setAgentProfile({ communicationStyle }),
      minHeight: "min-h-[80px]",
    },
    {
      id: "agent-background",
      label: "Background",
      placeholder: "What Art knows about itself.",
      value: agentProfile.background,
      onChange: (background) => setAgentProfile({ background }),
      minHeight: "min-h-[80px]",
    },
    {
      id: "agent-quirks",
      label: "Quirks",
      placeholder: "e.g. References classical music, asks clarifying questions",
      value: agentProfile.quirks,
      onChange: (quirks) => setAgentProfile({ quirks }),
    },
  ];

  return (
    <SettingsPage
      title="Identities"
      description="Shape who you are and who Art is."
    >
      <SettingsSection title="You" description="Help Art know who you are.">
        <SettingsCard>
          {userFields.map((field) => (
            <ProfileField key={field.id} {...field} />
          ))}
        </SettingsCard>
      </SettingsSection>

      <SettingsSection
        title="Art"
        description="Shape Art's personality and communication style."
      >
        <SettingsCard>
          {agentFields.map((field) => (
            <ProfileField key={field.id} {...field} />
          ))}
        </SettingsCard>
      </SettingsSection>
    </SettingsPage>
  );
};
