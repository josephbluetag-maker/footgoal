import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Camera, Loader2 } from "lucide-react";
import { useRef, useState, type FormEvent, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  GENDERS,
  INTEREST_OPTIONS,
  LOOKING_FOR,
  MAX_AGE,
  MAX_BIO,
  MAX_INTERESTS,
  MIN_AGE,
  profileInputSchema,
  type Gender,
  type LookingFor,
  type MyProfile,
  type ProfileInput,
} from "@/lib/dating";
import { errorMessage } from "@/lib/dating-queries";
import { saveProfileFn, uploadPhotoFn } from "@/lib/dating.functions";
import { cn } from "@/lib/utils";

type FormValues = Omit<ProfileInput, "gender"> & { gender: Gender | "" };

const EMPTY: FormValues = {
  display_name: "",
  birthdate: "",
  gender: "",
  interested_in: [],
  looking_for: "unsure",
  city: "",
  bio: "",
  interests: [],
  photo_url: "",
  age_min: 21,
  age_max: 45,
  paused: false,
};

const MAX_BASE64_LENGTH = 2_600_000;

async function decodeImage(
  file: File,
): Promise<{ width: number; height: number; source: CanvasImageSource; cleanup: () => void }> {
  try {
    const bitmap = await createImageBitmap(file);
    return {
      width: bitmap.width,
      height: bitmap.height,
      source: bitmap,
      cleanup: () => bitmap.close(),
    };
  } catch {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("Your browser could not read that photo."));
        el.src = objectUrl;
      });
      return {
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        source: img,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      };
    } catch (error) {
      URL.revokeObjectURL(objectUrl);
      throw error;
    }
  }
}

/** Shrinks a photo in the browser so uploads stay small, clean, and quick. */
async function photoToBase64(file: File): Promise<string> {
  const decoded = await decodeImage(file);
  try {
    if (!decoded.width || !decoded.height) {
      throw new Error("Your browser could not read that photo.");
    }
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Your browser could not read that photo.");

    const attempts = [
      { maxDim: 1200, quality: 0.84 },
      { maxDim: 960, quality: 0.72 },
      { maxDim: 720, quality: 0.58 },
    ];
    for (const { maxDim, quality } of attempts) {
      const scale = Math.min(1, maxDim / Math.max(decoded.width, decoded.height));
      canvas.width = Math.max(1, Math.round(decoded.width * scale));
      canvas.height = Math.max(1, Math.round(decoded.height * scale));
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(decoded.source, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL("image/jpeg", quality);
      const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
      if (base64.length <= MAX_BASE64_LENGTH) return base64;
    }
    throw new Error("That photo is too large. Please try a smaller image.");
  } finally {
    decoded.cleanup();
  }
}

function eighteenYearsAgo(): string {
  const now = new Date();
  const date = new Date(now.getFullYear() - MIN_AGE, now.getMonth(), now.getDate());
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-3xl border border-border bg-card p-5 shadow-soft sm:p-7">
      <h2 className="text-xl font-semibold">{title}</h2>
      {hint ? <p className="mt-1 text-sm text-muted-foreground">{hint}</p> : null}
      <div className="mt-5 space-y-5">{children}</div>
    </section>
  );
}

function FieldError({ message }: { message: string | undefined }) {
  return message ? (
    <p role="alert" className="text-sm font-medium text-destructive">
      {message}
    </p>
  ) : null;
}

function Chip({
  selected,
  onClick,
  children,
  disabled = false,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "cursor-pointer rounded-full border px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40",
        selected
          ? "border-primary bg-primary text-primary-foreground"
          : "border-input bg-background text-foreground hover:bg-accent",
      )}
    >
      {children}
    </button>
  );
}

export function ProfileForm({
  initial,
  submitLabel,
  showVisibility = false,
  onSaved,
}: {
  initial: MyProfile | null;
  submitLabel: string;
  showVisibility?: boolean;
  onSaved: (profile: MyProfile) => void;
}) {
  const [values, setValues] = useState<FormValues>(() =>
    initial ? { ...initial } : { ...EMPTY },
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const set = <K extends keyof FormValues>(key: K, value: FormValues[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      if (!(key in current)) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const uploadPhoto = useServerFn(uploadPhotoFn);
  const upload = useMutation({
    mutationFn: async (file: File) => {
      if (!file.type.startsWith("image/")) throw new Error("Choose a photo file.");
      const base64 = await photoToBase64(file);
      return uploadPhoto({ data: { base64 } });
    },
    onSuccess: (result) => {
      if (result.ok) set("photo_url", result.url);
      else setErrors((current) => ({ ...current, photo_url: result.message }));
    },
    onError: (error) =>
      setErrors((current) => ({ ...current, photo_url: errorMessage(error) })),
  });

  const saveProfile = useServerFn(saveProfileFn);
  const save = useMutation({
    mutationFn: (input: ProfileInput): Promise<MyProfile> => saveProfile({ data: input }),
    onSuccess: (profile) => {
      setFormError(null);
      onSaved(profile);
    },
    onError: (error) => setFormError(errorMessage(error)),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    const parsed = profileInputSchema.safeParse(values);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!(key in next)) next[key] = issue.message;
      }
      setErrors(next);
      setFormError("Some details still need your attention. Check the fields marked in red.");
      return;
    }
    setErrors({});
    save.mutate(parsed.data);
  };

  const toggleInterestedIn = (gender: Gender) =>
    set(
      "interested_in",
      values.interested_in.includes(gender)
        ? values.interested_in.filter((g) => g !== gender)
        : [...values.interested_in, gender],
    );

  const toggleInterest = (interest: string) =>
    set(
      "interests",
      values.interests.includes(interest)
        ? values.interests.filter((i) => i !== interest)
        : [...values.interests, interest],
    );

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <Section title="Your photo" hint="A clear, recent photo of you. Keep it friendly: no nudity or explicit content.">
        <div className="flex flex-wrap items-center gap-5">
          <div className="relative size-32 shrink-0 overflow-hidden rounded-3xl border border-border bg-muted">
            {values.photo_url ? (
              <img src={values.photo_url} alt="Your profile photo" className="size-full object-cover" />
            ) : (
              <div className="flex size-full items-center justify-center text-muted-foreground">
                <Camera className="size-8" />
              </div>
            )}
            {upload.isPending ? (
              <div className="absolute inset-0 flex items-center justify-center bg-background/70">
                <Loader2 className="size-6 animate-spin text-primary" />
              </div>
            ) : null}
          </div>
          <div className="space-y-2">
            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              className="sr-only"
              aria-label="Choose a profile photo"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) upload.mutate(file);
              }}
            />
            <Button
              type="button"
              variant="outline"
              disabled={upload.isPending}
              onClick={() => fileInput.current?.click()}
            >
              <Camera /> {values.photo_url ? "Change photo" : "Add a photo"}
            </Button>
            <FieldError message={errors["photo_url"]} />
          </div>
        </div>
      </Section>

      <Section title="About you">
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="display_name">First name</Label>
            <Input
              id="display_name"
              value={values.display_name}
              maxLength={40}
              autoComplete="given-name"
              onChange={(event) => set("display_name", event.target.value)}
            />
            <FieldError message={errors["display_name"]} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="birthdate">Date of birth</Label>
            <Input
              id="birthdate"
              type="date"
              value={values.birthdate}
              max={eighteenYearsAgo()}
              onChange={(event) => set("birthdate", event.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Only your age is shown. You must be 18 or older.
            </p>
            <FieldError message={errors["birthdate"]} />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="city">City</Label>
          <Input
            id="city"
            value={values.city}
            maxLength={60}
            autoComplete="address-level2"
            onChange={(event) => set("city", event.target.value)}
          />
          <FieldError message={errors["city"]} />
        </div>
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">I am a</legend>
          <div className="flex flex-wrap gap-2">
            {GENDERS.map((gender) => (
              <Chip
                key={gender.value}
                selected={values.gender === gender.value}
                onClick={() => set("gender", gender.value)}
              >
                {gender.label}
              </Chip>
            ))}
          </div>
          <FieldError message={errors["gender"]} />
        </fieldset>
        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-3">
            <Label htmlFor="bio">Bio</Label>
            <span className="text-xs text-muted-foreground">
              {values.bio.length}/{MAX_BIO}
            </span>
          </div>
          <Textarea
            id="bio"
            rows={4}
            value={values.bio}
            maxLength={MAX_BIO}
            placeholder="What would a good friend say about you?"
            onChange={(event) => set("bio", event.target.value)}
          />
          <FieldError message={errors["bio"]} />
        </div>
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">
            Interests{" "}
            <span className="font-normal text-muted-foreground">
              ({values.interests.length}/{MAX_INTERESTS})
            </span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {INTEREST_OPTIONS.map((interest) => {
              const selected = values.interests.includes(interest);
              return (
                <Chip
                  key={interest}
                  selected={selected}
                  disabled={!selected && values.interests.length >= MAX_INTERESTS}
                  onClick={() => toggleInterest(interest)}
                >
                  {interest}
                </Chip>
              );
            })}
          </div>
          <FieldError message={errors["interests"]} />
        </fieldset>
      </Section>

      <Section title="Who you would like to meet">
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Show me</legend>
          <div className="flex flex-wrap gap-2">
            {GENDERS.map((gender) => (
              <Chip
                key={gender.value}
                selected={values.interested_in.includes(gender.value)}
                onClick={() => toggleInterestedIn(gender.value)}
              >
                {gender.plural}
              </Chip>
            ))}
          </div>
          <FieldError message={errors["interested_in"]} />
        </fieldset>
        <div className="space-y-3">
          <div className="flex items-baseline justify-between gap-3">
            <Label>Age range</Label>
            <span className="text-sm font-medium" data-testid="age-range">
              {values.age_min} to {values.age_max === MAX_AGE ? `${MAX_AGE}+` : values.age_max}
            </span>
          </div>
          <Slider
            min={MIN_AGE}
            max={MAX_AGE}
            step={1}
            minStepsBetweenThumbs={1}
            value={[values.age_min, values.age_max]}
            onValueChange={(range) => {
              const [min, max] = range;
              if (min === undefined || max === undefined) return;
              setValues((current) => ({ ...current, age_min: min, age_max: max }));
            }}
          />
          <FieldError message={errors["age_max"]} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="looking_for">I am looking for</Label>
          <Select
            value={values.looking_for}
            onValueChange={(value) => set("looking_for", value as LookingFor)}
          >
            <SelectTrigger id="looking_for" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LOOKING_FOR.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {showVisibility ? (
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-2xl bg-muted p-4">
            <div className="min-w-0">
              <Label htmlFor="paused">Hide my profile</Label>
              <p className="mt-1 text-sm text-muted-foreground">
                New people will not see you. You keep your matches and messages.
              </p>
            </div>
            <Switch
              id="paused"
              checked={values.paused}
              onCheckedChange={(checked) => set("paused", checked)}
            />
          </div>
        ) : null}
      </Section>

      {formError ? (
        <p role="alert" className="rounded-2xl bg-destructive/10 p-4 text-sm font-medium text-destructive">
          {formError}
        </p>
      ) : null}
      <Button type="submit" size="lg" className="h-12 w-full rounded-full text-base" disabled={save.isPending || upload.isPending}>
        {save.isPending ? <Loader2 className="animate-spin" /> : null}
        {submitLabel}
      </Button>
    </form>
  );
}
