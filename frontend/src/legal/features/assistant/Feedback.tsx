"use client";

import { useState } from "react";
import { Button } from "@/legal/components/ui/Button";
import { Select, TextArea } from "@/legal/components/ui/fields";
import { Modal } from "@/legal/components/ui/overlays";
import { useToast } from "@/legal/components/ui/Toast";
import {
  useAssistantChange,
  useFeedback,
} from "@/legal/features/assistant/queries";
import type { FeedbackInput } from "@/legal/types/assistant";

const ISSUES = [
  "Wrong source",
  "Unclear answer",
  "Missing information",
  "Other",
];

export function FeedbackBar({ messageId }: { messageId: string }) {
  const feedback = useFeedback();
  const change = useAssistantChange();
  const toast = useToast();
  const [reporting, setReporting] = useState(false);
  const [issue, setIssue] = useState(ISSUES[0]);
  const [comment, setComment] = useState("");
  const current = feedback.data?.find((f) => f.messageId === messageId);
  const send = (input: FeedbackInput, done: string) =>
    change.mutate(
      { type: "feedback", messageId, input },
      {
        onSuccess: () => {
          toast(done);
          setReporting(false);
        },
        onError: (error) => toast(error.message),
      },
    );
  const rate = (rating: "helpful" | "not_helpful", label: string) => (
    <button
      type="button"
      aria-pressed={current?.rating === rating}
      className={`rounded-full border px-3 py-1 text-xs ${current?.rating === rating ? "border-brand bg-brand text-white" : "border-line text-brand-text"}`}
      onClick={() =>
        send(
          {
            rating: current?.rating === rating ? null : rating,
            comment: current?.comment ?? "",
          },
          "Thank you",
        )
      }
    >
      {label}
    </button>
  );

  return (
    <div className="flex flex-wrap items-center gap-2">
      {rate("helpful", "Helpful")}
      {rate("not_helpful", "Not helpful")}
      <button
        type="button"
        className="text-xs font-semibold text-brand-text underline"
        onClick={() => {
          setComment("");
          setReporting(true);
        }}
      >
        {current?.issueType ? "Reported. Edit report" : "Report an issue"}
      </button>
      <Modal
        open={reporting}
        onClose={() => setReporting(false)}
        title="Report an issue"
      >
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            send({ issueType: issue, comment }, "Report sent");
          }}
        >
          <Select
            label="Problem"
            value={issue}
            options={ISSUES.map((i) => ({ value: i, label: i }))}
            onChange={(event) => setIssue(event.target.value)}
          />
          {reporting && (
            <TextArea
              label="What is wrong?"
              value={comment}
              onChange={(event) => setComment(event.target.value)}
            />
          )}
          <Button type="submit" disabled={!comment.trim() || change.isPending}>
            Send report
          </Button>
        </form>
      </Modal>
    </div>
  );
}
