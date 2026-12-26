import { createFileRoute } from "@tanstack/react-router";
import { MessageCircle } from "lucide-react";

export const Route = createFileRoute("/_authenticated/matches/")({
  component: NoConversation,
});

function NoConversation() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center text-muted-foreground">
      <MessageCircle className="size-10" />
      <p>Choose a match to start chatting.</p>
    </div>
  );
}
