import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Ban, Flag, HeartOff, MoreHorizontal } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { REPORT_REASONS, type PublicProfile } from "@/lib/dating";
import { errorMessage } from "@/lib/dating-queries";
import { blockUserFn, reportUserFn, unmatchFn } from "@/lib/dating.functions";
import { cn } from "@/lib/utils";

type ReportReason = (typeof REPORT_REASONS)[number]["value"];

export function SafetyMenu({
  profile,
  matchId,
  onRemoved,
  triggerClassName,
}: {
  profile: PublicProfile;
  matchId?: string;
  onRemoved: () => void;
  triggerClassName?: string;
}) {
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState<"report" | "block" | "unmatch" | null>(null);
  const [reason, setReason] = useState<ReportReason>("inappropriate_content");
  const [details, setDetails] = useState("");

  const done = (message: string) => {
    setDialog(null);
    setDetails("");
    toast.success(message);
    void queryClient.invalidateQueries({ queryKey: ["matches"] });
    void queryClient.invalidateQueries({ queryKey: ["deck"] });
    onRemoved();
  };
  const onError = (error: unknown) => toast.error(errorMessage(error));

  const block = useMutation({
    mutationFn: useServerFn(blockUserFn),
    onSuccess: () => done(`${profile.display_name} is blocked. You will not see each other again.`),
    onError,
  });
  const report = useMutation({
    mutationFn: useServerFn(reportUserFn),
    onSuccess: () => done("Thanks for telling us. We have hidden this profile from you."),
    onError,
  });
  const unmatch = useMutation({
    mutationFn: useServerFn(unmatchFn),
    onSuccess: () => done(`You unmatched ${profile.display_name}.`),
    onError,
  });

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="secondary"
            size="icon"
            className={cn("rounded-full", triggerClassName)}
            aria-label={`More options for ${profile.display_name}`}
          >
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {matchId ? (
            <DropdownMenuItem onSelect={() => setDialog("unmatch")}>
              <HeartOff /> Unmatch
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem onSelect={() => setDialog("block")}>
            <Ban /> Block
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setDialog("report")}>
            <Flag /> Report
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={dialog === "block"} onOpenChange={(open) => !open && setDialog(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Block {profile.display_name}?</AlertDialogTitle>
            <AlertDialogDescription>
              You will not see each other again, and any match and messages between you are
              removed. They are not told.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={block.isPending}
              onClick={(event) => {
                event.preventDefault();
                block.mutate({ data: { userId: profile.user_id } });
              }}
            >
              Block
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={dialog === "unmatch"} onOpenChange={(open) => !open && setDialog(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Unmatch {profile.display_name}?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes the match and your messages for both of you.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={unmatch.isPending}
              onClick={(event) => {
                event.preventDefault();
                if (matchId) unmatch.mutate({ data: { matchId } });
              }}
            >
              Unmatch
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={dialog === "report"} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Report {profile.display_name}</DialogTitle>
            <DialogDescription>
              Tell us what is wrong. We also block this person for you, and they are not told who
              reported them.
            </DialogDescription>
          </DialogHeader>
          <RadioGroup
            value={reason}
            onValueChange={(value) => setReason(value as ReportReason)}
            className="gap-3"
          >
            {REPORT_REASONS.map((option) => (
              <div key={option.value} className="flex items-center gap-3">
                <RadioGroupItem value={option.value} id={`reason-${option.value}`} />
                <Label htmlFor={`reason-${option.value}`} className="font-normal">
                  {option.label}
                </Label>
              </div>
            ))}
          </RadioGroup>
          <div className="space-y-2">
            <Label htmlFor="report-details">Anything else we should know? (optional)</Label>
            <Textarea
              id="report-details"
              value={details}
              maxLength={1000}
              onChange={(event) => setDetails(event.target.value)}
              rows={3}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(null)}>
              Cancel
            </Button>
            <Button
              disabled={report.isPending}
              onClick={() =>
                report.mutate({ data: { userId: profile.user_id, reason, details } })
              }
            >
              Send report
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
