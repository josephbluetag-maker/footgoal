import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Loader2, Send } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { Avatar, ProfileCard } from "@/components/profile-card";
import { SafetyMenu } from "@/components/safety-menu";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { MAX_MESSAGE, type Conversation, type SendMessageResult } from "@/lib/dating";
import { conversationQuery, errorMessage } from "@/lib/dating-queries";
import { sendMessageFn } from "@/lib/dating.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/matches/$matchId")({
  component: Chat,
});

const dayFormat = new Intl.DateTimeFormat("en", { weekday: "long", day: "numeric", month: "long" });
const timeFormat = new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" });

function Chat() {
  const { matchId } = Route.useParams();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const conversation = useQuery(conversationQuery(matchId));
  const [draft, setDraft] = useState("");
  const [sendError, setSendError] = useState<string | null>(null);
  const [showProfile, setShowProfile] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const messageCount = conversation.data?.messages.length ?? 0;

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [messageCount, matchId]);

  useEffect(() => {
    if (conversation.isSuccess) void queryClient.invalidateQueries({ queryKey: ["matches"] });
  }, [conversation.isSuccess, messageCount, queryClient]);

  const sendMessage = useServerFn(sendMessageFn);
  const send = useMutation({
    mutationFn: (body: string): Promise<SendMessageResult> =>
      sendMessage({ data: { matchId, body } }),
    onSuccess: (result, body) => {
      if (!result.ok) {
        // The automatic check stopped the message: explain why and hand the text back to edit.
        setSendError(result.message);
        setDraft((current) => current || body);
        return;
      }
      const message = result.message;
      setSendError(null);
      queryClient.setQueryData<Conversation>(conversationQuery(matchId).queryKey, (current) =>
        current && !current.messages.some((m) => m.id === message.id)
          ? { ...current, messages: [...current.messages, message] }
          : current,
      );
      void queryClient.invalidateQueries({ queryKey: ["matches"] });
    },
    onError: (error, body) => {
      setSendError(errorMessage(error));
      setDraft((current) => current || body);
    },
  });

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    const body = draft.trim();
    if (!body || send.isPending) return;
    setDraft("");
    send.mutate(body);
  };

  if (conversation.isPending) {
    return (
      <div className="flex flex-1 items-center justify-center" role="status" aria-label="Loading conversation">
        <Loader2 className="size-6 animate-spin text-primary" />
      </div>
    );
  }
  if (conversation.isError) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
        <p className="text-muted-foreground">{errorMessage(conversation.error)}</p>
        <Button asChild className="rounded-full">
          <Link to="/matches">Back to matches</Link>
        </Button>
      </div>
    );
  }

  const { other, messages } = conversation.data;
  const starters = [
    other.interests[0] ? `What got you into ${other.interests[0].toLowerCase()}?` : null,
    `What does a good weekend in ${other.city} look like?`,
    "What is the best thing you ate this week?",
  ].filter((text): text is string => text !== null);

  let lastDay = "";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="grid shrink-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b border-border px-3 py-2">
        <Button asChild variant="ghost" size="icon" className="rounded-full md:hidden">
          <Link to="/matches" aria-label="Back to matches">
            <ArrowLeft />
          </Link>
        </Button>
        <button
          type="button"
          onClick={() => setShowProfile(true)}
          className="col-start-2 grid cursor-pointer grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-2xl p-1 text-left hover:bg-accent/60"
          aria-label={`View ${other.display_name}'s profile`}
        >
          <Avatar profile={other} className="size-11" />
          <span className="min-w-0">
            <span className="block truncate font-semibold">
              {other.display_name}, {other.age}
            </span>
            <span className="block truncate text-xs text-muted-foreground">{other.city}</span>
          </span>
        </button>
        <SafetyMenu
          profile={other}
          matchId={matchId}
          triggerClassName="bg-transparent shadow-none"
          onRemoved={() => void navigate({ to: "/matches" })}
        />
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4" aria-live="polite">
        {messages.length === 0 ? (
          <div className="mx-auto flex max-w-sm flex-col items-center gap-3 py-8 text-center">
            <Avatar profile={other} className="size-24" />
            <h2 className="text-2xl font-semibold">You matched with {other.display_name}</h2>
            <p className="text-sm text-muted-foreground">
              {other.is_sample
                ? "This is a sample profile, so nobody will reply. Real matches chat here."
                : "Start with something from their profile."}
            </p>
            <div className="flex flex-col gap-2">
              {starters.map((text) => (
                <button
                  key={text}
                  type="button"
                  onClick={() => setDraft(text)}
                  className="cursor-pointer rounded-full border border-input bg-card px-4 py-2 text-sm hover:bg-accent"
                >
                  {text}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <ol className="mx-auto flex max-w-2xl flex-col gap-1.5">
            {messages.map((message) => {
              const date = new Date(message.created_at);
              const day = dayFormat.format(date);
              const showDay = day !== lastDay;
              lastDay = day;
              return (
                <li key={message.id} className="flex flex-col">
                  {showDay ? (
                    <p className="my-3 text-center text-xs font-medium text-muted-foreground">
                      {day}
                    </p>
                  ) : null}
                  <div
                    className={cn(
                      "max-w-[80%] rounded-3xl px-4 py-2.5",
                      message.mine
                        ? "self-end rounded-br-lg bg-primary text-primary-foreground"
                        : "self-start rounded-bl-lg bg-secondary text-secondary-foreground",
                    )}
                  >
                    <p className="whitespace-pre-wrap break-words leading-relaxed">{message.body}</p>
                    <p className="mt-0.5 text-right text-[0.7rem] opacity-70">
                      {timeFormat.format(date)}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
        <div ref={bottom} />
      </div>

      <form onSubmit={submit} className="shrink-0 border-t border-border bg-card p-3">
        {sendError ? (
          <p role="alert" className="mb-2 text-sm font-medium text-destructive">
            {sendError}
          </p>
        ) : null}
        <div className="mx-auto grid max-w-2xl grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
          <Textarea
            value={draft}
            rows={1}
            maxLength={MAX_MESSAGE}
            aria-label={`Message ${other.display_name}`}
            placeholder={`Message ${other.display_name}`}
            className="max-h-32 min-h-11 resize-none rounded-3xl bg-background px-4 py-2.5"
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                submit();
              }
            }}
          />
          <Button
            type="submit"
            size="icon"
            aria-label="Send message"
            disabled={!draft.trim() || send.isPending}
            className="size-11 rounded-full"
          >
            {send.isPending ? <Loader2 className="animate-spin" /> : <Send />}
          </Button>
        </div>
      </form>

      <Dialog open={showProfile} onOpenChange={setShowProfile}>
        <DialogContent className="h-[min(85dvh,44rem)] max-w-md border-0 bg-transparent p-0 shadow-none">
          <DialogTitle className="sr-only">{other.display_name}'s profile</DialogTitle>
          <ProfileCard profile={other} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
