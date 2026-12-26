import { MapPin, Search } from "lucide-react";
import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { lookingForLabel, genderLabel, type PublicProfile } from "@/lib/dating";
import { cn } from "@/lib/utils";

export function Avatar({
  profile,
  className,
}: {
  profile: Pick<PublicProfile, "display_name" | "photo_url">;
  className?: string;
}) {
  return profile.photo_url ? (
    <img
      src={profile.photo_url}
      alt=""
      loading="lazy"
      className={cn("size-12 shrink-0 rounded-full object-cover", className)}
    />
  ) : (
    <span
      className={cn(
        "flex size-12 shrink-0 items-center justify-center rounded-full bg-accent font-display text-lg font-semibold text-accent-foreground",
        className,
      )}
    >
      {profile.display_name.slice(0, 1).toUpperCase()}
    </span>
  );
}

export function ProfileCard({
  profile,
  className,
  topRight,
  priority = false,
}: {
  profile: PublicProfile;
  className?: string;
  topRight?: ReactNode;
  priority?: boolean;
}) {
  return (
    <article
      className={cn(
        "flex h-full flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-card",
        className,
      )}
    >
      <div className="relative min-h-0 flex-1 basis-3/5 bg-muted">
        {profile.photo_url ? (
          <img
            src={profile.photo_url}
            alt={`Photo of ${profile.display_name}`}
            draggable={false}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : "auto"}
            className="absolute inset-0 size-full object-cover"
          />
        ) : null}
        <div className="absolute inset-x-0 bottom-0 h-2/5 bg-linear-to-t from-plum/85 to-transparent" />
        {topRight ? <div className="absolute right-3 top-3">{topRight}</div> : null}
        {profile.is_sample ? (
          <Badge className="absolute left-3 top-3 border-0 bg-plum/80 text-plum-foreground hover:bg-plum/80">
            Sample profile
          </Badge>
        ) : null}
        <div className="absolute inset-x-0 bottom-0 p-5 text-plum-foreground">
          <h2 className="truncate text-3xl font-semibold">
            {profile.display_name}, {profile.age}
          </h2>
          <p className="mt-1 flex items-center gap-1.5 text-sm opacity-90">
            <MapPin className="size-4 shrink-0" />
            <span className="truncate">
              {profile.city} · {genderLabel(profile.gender)}
            </span>
          </p>
        </div>
      </div>
      <div className="max-h-[42%] space-y-3 overflow-y-auto p-5">
        <p className="flex items-center gap-2 text-sm font-medium text-accent-foreground">
          <Search className="size-4 shrink-0 text-primary" />
          {lookingForLabel(profile.looking_for)}
        </p>
        {profile.bio ? (
          <p className="whitespace-pre-line text-[0.95rem] leading-relaxed text-foreground/90">
            {profile.bio}
          </p>
        ) : null}
        {profile.interests.length > 0 ? (
          <ul className="flex flex-wrap gap-1.5">
            {profile.interests.map((interest) => (
              <li
                key={interest}
                className="rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground"
              >
                {interest}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </article>
  );
}
