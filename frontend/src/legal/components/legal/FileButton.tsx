"use client";

import { Button } from "@/legal/components/ui/Button";
import { useToast } from "@/legal/components/ui/Toast";
import { saveFile } from "@/legal/lib/save-file";

// Fetches a file only when asked for, and saves it.
export function FileButton({
  label,
  name,
  load,
}: {
  label: string;
  name: string;
  load: () => Promise<Blob | null>;
}) {
  const toast = useToast();
  const open = async () => {
    try {
      const file = await load();
      if (file) saveFile(file, name);
      else toast("The file itself is not available.");
    } catch (error) {
      toast((error as Error).message);
    }
  };
  return (
    <Button
      variant="secondary"
      aria-label={`${label}: ${name}`}
      onClick={() => void open()}
    >
      {label}
    </Button>
  );
}
