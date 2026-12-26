"use client";

import { useState } from "react";
import { Button } from "@/legal/components/ui/Button";
import { TextArea } from "@/legal/components/ui/fields";
import { Modal } from "@/legal/components/ui/overlays";

// For decisions that must be explained: Return and Archive.
export function CommentDialog({
  title,
  label,
  confirmLabel,
  onClose,
  onConfirm,
}: {
  title: string;
  label: string;
  confirmLabel: string;
  onClose: () => void;
  onConfirm: (comment: string) => void;
}) {
  const [comment, setComment] = useState("");
  return (
    <Modal open onClose={onClose} title={title}>
      <div className="space-y-3">
        <TextArea
          label={label}
          value={comment}
          maxLength={1000}
          onChange={(event) => setComment(event.target.value)}
        />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!comment.trim()}
            onClick={() => {
              onConfirm(comment);
              onClose();
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
