import { SignOutButton } from "@lovable.dev/lovable-auth-js";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, redirect, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, MessageSquareText, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { Logo } from "@/components/logo";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { lovable } from "@/integrations/lovable-client";
import type { AdminFlag, AdminPerson, AdminReport, ReportAction } from "@/lib/admin";
import {
  adminFlagsFn,
  adminOverviewFn,
  adminReportsFn,
  liftSuspensionFn,
  removeSampleProfilesFn,
  resolveReportFn,
  reviewFlagFn,
} from "@/lib/admin.functions";
import { REPORT_REASONS } from "@/lib/dating";
import { errorMessage, isAdminQuery } from "@/lib/dating-queries";
import { CATEGORY_LABELS } from "@/lib/moderation";
import { cn } from "@/lib/utils";

const TABS = ["reports", "resolved", "flagged", "samples"] as const;
type Tab = (typeof TABS)[number];

export const Route = createFileRoute("/admin")({
  validateSearch: z.object({ tab: z.string().optional() }),
  beforeLoad: async ({ context }) => {
    if (!context.session) throw redirect({ to: "/" });
    const isAdmin = await context.queryClient.fetchQuery(isAdminQuery);
    if (!isAdmin) throw redirect({ to: "/discover" });
  },
  head: () => ({
    meta: [
      { title: "Admin — Kindred" },
      { name: "description", content: "Review reports and keep Kindred safe." },
      { property: "og:title", content: "Admin — Kindred" },
      { property: "og:description", content: "Review reports and keep Kindred safe." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminPage,
});

const dateFormat = new Intl.DateTimeFormat("en", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
});

function reasonLabel(reason: string): string {
  return REPORT_REASONS.find((r) => r.value === reason)?.label ?? reason;
}

function useAdminRefresh() {
  const queryClient = useQueryClient();
  return () => void queryClient.invalidateQueries({ queryKey: ["admin"] });
}

function AdminPage() {
  const search = Route.useSearch();
  const tab: Tab = TABS.find((t) => t === search.tab) ?? "reports";
  const router = useRouter();
  const overview = useQuery({
    queryKey: ["admin", "overview"],
    queryFn: useServerFn(adminOverviewFn),
  });

  const tabs: { id: Tab; label: string; count?: number | undefined }[] = [
    { id: "reports", label: "Open reports", count: overview.data?.openReports },
    { id: "flagged", label: "Blocked content", count: overview.data?.flagged },
    { id: "resolved", label: "Handled reports" },
    { id: "samples", label: "Sample profiles", count: overview.data?.sampleProfiles },
  ];

  return (
    <div className="min-h-dvh">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4">
          <Link to="/discover" aria-label="Back to Kindred">
            <Logo />
          </Link>
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm">
              <Link to="/discover">Back to the app</Link>
            </Button>
            <SignOutButton
              client={lovable.auth}
              callbackURL="/"
              onSignedOut={() => {
                void router.invalidate();
              }}
            >
              <Button variant="outline" size="sm">
                Sign out
              </Button>
            </SignOutButton>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">
        <h1 className="text-4xl font-semibold">Admin</h1>
        <nav aria-label="Admin sections" className="mt-6 flex flex-wrap gap-2">
          {tabs.map((item) => (
            <Link
              key={item.id}
              to="/admin"
              search={{ tab: item.id }}
              aria-current={tab === item.id ? "page" : undefined}
              className={cn(
                "flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors",
                tab === item.id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-input bg-card hover:bg-accent",
              )}
            >
              {item.label}
              {item.count ? (
                <span
                  className={cn(
                    "rounded-full px-2 text-xs font-bold",
                    tab === item.id ? "bg-primary-foreground text-primary" : "bg-primary text-primary-foreground",
                  )}
                >
                  {item.count}
                </span>
              ) : null}
            </Link>
          ))}
        </nav>
        <div className="mt-6">
          {tab === "reports" ? <Reports resolved={false} /> : null}
          {tab === "resolved" ? <Reports resolved /> : null}
          {tab === "flagged" ? <Flags /> : null}
          {tab === "samples" ? <Samples count={overview.data?.sampleProfiles} /> : null}
        </div>
      </main>
    </div>
  );
}

function ListState({
  isPending,
  error,
  empty,
  retry,
  children,
}: {
  isPending: boolean;
  error: unknown;
  empty: string | null;
  retry: () => void;
  children: ReactNode;
}) {
  if (isPending) {
    return (
      <div className="flex justify-center py-16" role="status" aria-label="Loading">
        <Loader2 className="size-7 animate-spin text-primary" />
      </div>
    );
  }
  if (error) {
    return (
      <div className="rounded-3xl border border-border bg-card p-8 text-center">
        <p className="text-muted-foreground">{errorMessage(error)}</p>
        <Button className="mt-4" onClick={retry}>
          Try again
        </Button>
      </div>
    );
  }
  if (empty) {
    return (
      <p className="rounded-3xl border border-dashed border-border p-10 text-center text-muted-foreground">
        {empty}
      </p>
    );
  }
  return <ul className="space-y-4">{children}</ul>;
}

function Person({ person }: { person: AdminPerson }) {
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-4">
      {person.photo_url ? (
        <img
          src={person.photo_url}
          alt={`Photo of ${person.display_name}`}
          loading="lazy"
          className="h-28 w-24 shrink-0 rounded-2xl object-cover"
        />
      ) : (
        <div className="flex h-28 w-24 shrink-0 items-center justify-center rounded-2xl bg-muted px-2 text-center text-xs text-muted-foreground">
          No photo
        </div>
      )}
      <div className="min-w-0">
        <p className="truncate text-lg font-semibold">
          {person.display_name}
          {person.age !== null ? `, ${person.age}` : ""}
        </p>
        {person.city ? <p className="truncate text-sm text-muted-foreground">{person.city}</p> : null}
        <div className="mt-1 flex flex-wrap gap-1.5">
          {person.is_sample ? <Badge variant="secondary">Sample profile</Badge> : null}
          {person.suspended ? <Badge variant="destructive">Suspended</Badge> : null}
          {!person.exists ? <Badge variant="outline">Profile deleted</Badge> : null}
        </div>
        {person.bio ? (
          <p className="mt-2 line-clamp-3 whitespace-pre-line text-sm text-foreground/80">
            {person.bio}
          </p>
        ) : null}
      </div>
    </div>
  );
}

function LiftSuspension({ person }: { person: AdminPerson }) {
  const refresh = useAdminRefresh();
  const lift = useMutation({
    mutationFn: useServerFn(liftSuspensionFn),
    onSuccess: () => {
      toast.success(`${person.display_name} can use Kindred again.`);
      refresh();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  return (
    <Button
      variant="outline"
      className="rounded-full"
      disabled={lift.isPending}
      onClick={() => lift.mutate({ data: { userId: person.user_id } })}
    >
      Lift suspension
    </Button>
  );
}

function Reports({ resolved }: { resolved: boolean }) {
  const loadReports = useServerFn(adminReportsFn);
  const reports = useQuery({
    queryKey: ["admin", "reports", resolved],
    queryFn: () => loadReports({ data: { resolved } }),
  });
  return (
    <ListState
      isPending={reports.isPending}
      error={reports.error}
      retry={() => void reports.refetch()}
      empty={
        reports.data?.length === 0
          ? resolved
            ? "No reports have been handled yet."
            : "No open reports. Nothing needs your attention."
          : null
      }
    >
      {reports.data?.map((report) => <ReportCard key={report.id} report={report} />)}
    </ListState>
  );
}

function ReportCard({ report }: { report: AdminReport }) {
  const refresh = useAdminRefresh();
  const [note, setNote] = useState("");
  const [showChat, setShowChat] = useState(false);
  const resolve = useMutation({
    mutationFn: useServerFn(resolveReportFn),
    onSuccess: () => {
      toast.success("Report handled.");
      refresh();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const act = (action: ReportAction) =>
    resolve.mutate({ data: { reportId: report.id, action, note } });
  const { reported } = report;
  const noteId = `note-${report.id}`;

  return (
    <li className="rounded-3xl border border-border bg-card p-5 shadow-soft sm:p-6" data-testid="report-card">
      <div className="flex flex-wrap items-center gap-2">
        <Badge>{reasonLabel(report.reason)}</Badge>
        <span className="text-sm text-muted-foreground">
          Reported by {report.reporter_name} · {dateFormat.format(new Date(report.created_at))}
        </span>
      </div>
      <div className="mt-4">
        <Person person={reported} />
      </div>
      <p className="mt-3 text-sm text-muted-foreground">
        {report.reports_against === 1
          ? "This is the only report about this person."
          : `${report.reports_against} reports about this person in total.`}
        {report.blocked_items > 0
          ? ` The automatic checks stopped ${report.blocked_items} of their photos or messages.`
          : ""}
      </p>
      {report.details ? (
        <blockquote className="mt-3 rounded-2xl bg-muted p-4 text-sm leading-relaxed">
          “{report.details}”
        </blockquote>
      ) : null}

      {report.chat.length > 0 ? (
        <div className="mt-3">
          <Button variant="ghost" size="sm" onClick={() => setShowChat((open) => !open)} aria-expanded={showChat}>
            <MessageSquareText /> {showChat ? "Hide" : "Show"} their chat ({report.chat.length}{" "}
            {report.chat.length === 1 ? "message" : "messages"})
          </Button>
          {showChat ? (
            <ol className="mt-2 max-h-80 space-y-2 overflow-y-auto rounded-2xl border border-border p-3">
              {report.chat.map((line, index) => (
                <li key={index} className="text-sm">
                  <span className={cn("font-semibold", line.from === "reported" && "text-primary")}>
                    {line.from === "reported" ? reported.display_name : report.reporter_name}
                  </span>{" "}
                  <span className="text-xs text-muted-foreground">
                    {dateFormat.format(new Date(line.at))}
                  </span>
                  <p className="whitespace-pre-wrap break-words">{line.body}</p>
                </li>
              ))}
            </ol>
          ) : null}
        </div>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">These two had not exchanged messages.</p>
      )}

      {report.status === "open" ? (
        <div className="mt-5 space-y-3 border-t border-border pt-5">
          <div className="space-y-2">
            <Label htmlFor={noteId}>Note (optional, shown to the person if you suspend them)</Label>
            <Input
              id={noteId}
              value={note}
              maxLength={500}
              onChange={(event) => setNote(event.target.value)}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="rounded-full" disabled={resolve.isPending} onClick={() => act("dismiss")}>
              Dismiss report
            </Button>
            <Button
              variant="outline"
              className="rounded-full"
              disabled={resolve.isPending || !reported.exists || !reported.photo_url}
              onClick={() => act("remove_photo")}
            >
              Remove photo
            </Button>
            <Button
              variant="destructive"
              className="rounded-full"
              disabled={resolve.isPending || !reported.exists || reported.suspended}
              onClick={() => act("suspend")}
            >
              Suspend profile
            </Button>
            {reported.suspended ? <LiftSuspension person={reported} /> : null}
          </div>
        </div>
      ) : (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          <p className="text-sm">
            <span className="font-semibold">{report.resolution ?? "Handled"}</span>
            {report.resolved_at ? (
              <span className="text-muted-foreground">
                {" "}
                · {dateFormat.format(new Date(report.resolved_at))}
              </span>
            ) : null}
          </p>
          {reported.suspended ? <LiftSuspension person={reported} /> : null}
        </div>
      )}
    </li>
  );
}

function Flags() {
  const flags = useQuery({ queryKey: ["admin", "flags"], queryFn: useServerFn(adminFlagsFn) });
  return (
    <>
      <p className="mb-4 text-sm text-muted-foreground">
        Photos and messages the automatic checks stopped, and messages that were delivered because
        the check was unavailable. Blocked photos are never stored.
      </p>
      <ListState
        isPending={flags.isPending}
        error={flags.error}
        retry={() => void flags.refetch()}
        empty={flags.data?.length === 0 ? "Nothing has been blocked that still needs a look." : null}
      >
        {flags.data?.map((flag) => <FlagCard key={flag.id} flag={flag} />)}
      </ListState>
    </>
  );
}

function FlagCard({ flag }: { flag: AdminFlag }) {
  const refresh = useAdminRefresh();
  const review = useMutation({
    mutationFn: useServerFn(reviewFlagFn),
    onSuccess: () => {
      toast.success("Marked as reviewed.");
      refresh();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const { person } = flag;
  return (
    <li className="rounded-3xl border border-border bg-card p-5 shadow-soft sm:p-6" data-testid="flag-card">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={flag.outcome === "blocked" ? "default" : "secondary"}>
          {flag.outcome === "blocked"
            ? `Blocked ${flag.kind}`
            : "Delivered without a check"}
        </Badge>
        <Badge variant="outline">{CATEGORY_LABELS[flag.category] ?? flag.category}</Badge>
        <span className="text-sm text-muted-foreground">
          {dateFormat.format(new Date(flag.created_at))}
        </span>
      </div>
      <p className="mt-3 font-semibold">
        {person.display_name}
        {person.age !== null ? `, ${person.age}` : ""}
        {person.suspended ? <Badge variant="destructive" className="ml-2">Suspended</Badge> : null}
      </p>
      <p className="text-sm text-muted-foreground">
        {flag.blocked_items === 1
          ? "First item logged for this person."
          : `${flag.blocked_items} items logged for this person.`}
      </p>
      {flag.excerpt ? (
        <blockquote className="mt-3 whitespace-pre-wrap break-words rounded-2xl bg-muted p-4 text-sm leading-relaxed">
          {flag.excerpt}
        </blockquote>
      ) : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          variant="outline"
          className="rounded-full"
          disabled={review.isPending}
          onClick={() => review.mutate({ data: { flagId: flag.id, suspendUserId: null } })}
        >
          Mark as reviewed
        </Button>
        <Button
          variant="destructive"
          className="rounded-full"
          disabled={review.isPending || !person.exists || person.suspended}
          onClick={() => review.mutate({ data: { flagId: flag.id, suspendUserId: person.user_id } })}
        >
          Suspend profile
        </Button>
        {person.suspended ? <LiftSuspension person={person} /> : null}
      </div>
    </li>
  );
}

function Samples({ count }: { count: number | undefined }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const removeSamples = useServerFn(removeSampleProfilesFn);
  const remove = useMutation({
    mutationFn: (): Promise<{ removed: number }> => removeSamples(),
    onSuccess: (result) => {
      setOpen(false);
      toast.success(
        result.removed === 1
          ? "Removed 1 sample profile and its photo."
          : `Removed ${result.removed} sample profiles and their photos.`,
      );
      void queryClient.invalidateQueries();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <section className="rounded-3xl border border-border bg-card p-6 shadow-soft sm:p-8">
      <h2 className="text-2xl font-semibold">Sample profiles</h2>
      {count === undefined ? (
        <p className="mt-2 text-muted-foreground">Counting sample profiles…</p>
      ) : count === 0 ? (
        <p className="mt-2 text-muted-foreground" data-testid="samples-status">
          There are no sample profiles. Everyone on Kindred is a real member.
        </p>
      ) : (
        <>
          <p className="mt-2 max-w-2xl leading-relaxed text-muted-foreground" data-testid="samples-status">
            Kindred has {count} made-up sample {count === 1 ? "profile" : "profiles"} so there is
            someone to browse before real people join. Removing them deletes the profiles, their
            generated photos, and any likes, matches and messages members had with them. This
            cannot be undone.
          </p>
          <AlertDialog open={open} onOpenChange={setOpen}>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" className="mt-5 rounded-full">
                <Trash2 /> Remove all sample profiles
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Remove all {count} sample profiles?</AlertDialogTitle>
                <AlertDialogDescription>
                  Their photos, and members' matches and messages with them, are deleted for good.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Keep them</AlertDialogCancel>
                <AlertDialogAction
                  disabled={remove.isPending}
                  onClick={(event) => {
                    event.preventDefault();
                    remove.mutate();
                  }}
                >
                  {remove.isPending ? <Loader2 className="animate-spin" /> : null}
                  Remove sample profiles
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      )}
    </section>
  );
}
