"use client";

import { Button } from "@/legal/components/ui/Button";
import { useToast } from "@/legal/components/ui/Toast";
import { useBusiness } from "@/legal/context/BusinessContext";
import { saveFile } from "@/legal/lib/save-file";
import { services } from "@/legal/services";
import type { DocumentTemplate } from "@/legal/types/template";

export function TemplateList({ templates }: { templates: DocumentTemplate[] }) {
  const { type } = useBusiness().business;
  const toast = useToast();
  const download = async (template: DocumentTemplate) => {
    try {
      const file = await services.knowledge.getTemplateFile(
        template.id,
        type ?? "",
      );
      saveFile(file, template.fileName);
    } catch (error) {
      toast((error as Error).message);
    }
  };

  return (
    <ul className="space-y-3">
      {templates.map((template) => (
        <li
          key={template.id}
          className="flex flex-wrap items-center justify-between gap-2 text-sm"
        >
          <span>
            <span className="font-semibold break-words">{template.title}</span>
            <span className="block text-xs text-muted">
              Version {template.versionNo}, dated {template.versionDate}
              {template.isDemo && " · Demo data"}
            </span>
          </span>
          <Button
            variant="secondary"
            aria-label={`Download ${template.title}`}
            onClick={() => void download(template)}
          >
            Download
          </Button>
        </li>
      ))}
    </ul>
  );
}
