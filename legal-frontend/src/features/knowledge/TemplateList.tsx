"use client";

import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { useBusiness } from "@/context/BusinessContext";
import { services } from "@/services";
import type { DocumentTemplate } from "@/types/template";

export function TemplateList({ templates }: { templates: DocumentTemplate[] }) {
  const { type } = useBusiness().business;
  const toast = useToast();
  const download = async (template: DocumentTemplate) => {
    try {
      const file = await services.knowledge.getTemplateFile(template.id, type);
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = template.fileName;
      link.click();
      URL.revokeObjectURL(url);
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
