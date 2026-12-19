"use client";

import { useState } from "react";
import {
  DeadlineChip,
  PriorityTag,
  StatusBadge,
} from "@/components/legal/badges";
import { DemoRibbon } from "@/components/legal/DemoRibbon";
import { Disclaimer } from "@/components/legal/Disclaimer";
import { RoleGate } from "@/components/legal/RoleGate";
import { Button } from "@/components/ui/Button";
import { Card, StatCard } from "@/components/ui/Card";
import { KeyValueList, Timeline } from "@/components/ui/data";
import { DataTable } from "@/components/ui/DataTable";
import {
  Checkbox,
  DatePicker,
  FilterChips,
  FormSection,
  SearchInput,
  Select,
  TextArea,
  TextField,
  Toggle,
} from "@/components/ui/fields";
import { PageHeader, SplitPane } from "@/components/ui/layout";
import {
  ConfirmDialog,
  Drawer,
  Modal,
  Popover,
  Tooltip,
} from "@/components/ui/overlays";
import { ProgressBar, ProgressRing } from "@/components/ui/Progress";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  NoPermission,
} from "@/components/ui/states";
import { useToast } from "@/components/ui/Toast";

const ROWS = [
  { id: "1", name: "Demo requirement B", days: 12 },
  { id: "2", name: "Demo requirement A", days: -3 },
  { id: "3", name: "Demo requirement C", days: 45 },
];

export function Gallery() {
  const toast = useToast();
  const [open, setOpen] = useState<"modal" | "drawer" | "confirm" | null>(null);
  const [chip, setChip] = useState("All");
  const [on, setOn] = useState(false);
  const close = () => setOpen(null);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Component gallery"
        description="Every shared building block, with made-up content."
        actions={<DemoRibbon />}
      />
      <Disclaimer />
      <Card title="Buttons and overlays">
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => toast("Saved (demo)")}>Show toast</Button>
          <Button variant="secondary" onClick={() => setOpen("modal")}>
            Open modal
          </Button>
          <Button variant="secondary" onClick={() => setOpen("drawer")}>
            Open drawer
          </Button>
          <Button variant="danger" onClick={() => setOpen("confirm")}>
            Delete (asks first)
          </Button>
          <Button disabled>Disabled</Button>
          <Popover label="Open popover">Popover content.</Popover>
          <Tooltip text="Extra explanation">
            <span className="underline">Hover or focus me</span>
          </Tooltip>
        </div>
      </Card>
      <Card title="Status">
        <div className="flex flex-wrap gap-2">
          {(
            [
              "Not started",
              "In progress",
              "Evidence required",
              "Needs attention",
              "Completed",
            ] as const
          ).map((status) => (
            <StatusBadge key={status} status={status} />
          ))}
          <PriorityTag priority="High" />
          <DeadlineChip daysLeft={-1} />
          <DeadlineChip daysLeft={0} />
          <DeadlineChip daysLeft={14} />
        </div>
      </Card>
      <div className="grid gap-4 md:grid-cols-3">
        <StatCard label="Requirements done" value="3 / 8" hint="Demo figure" />
        <Card>
          <ProgressBar value={38} label="Overall progress" />
        </Card>
        <Card>
          <ProgressRing value={38} label="Overall progress" />
        </Card>
      </div>
      <SplitPane
        main={
          <DataTable
            caption="Demo requirements"
            rows={ROWS}
            rowKey={(row) => row.id}
            pageSize={2}
            columns={[
              {
                header: "Name",
                render: (row) => row.name,
                sortValue: (row) => row.name,
              },
              {
                header: "Deadline",
                render: (row) => <DeadlineChip daysLeft={row.days} />,
                sortValue: (row) => row.days + 1000,
              },
            ]}
          />
        }
        side={
          <Card title="Details">
            <KeyValueList
              items={[{ label: "Category", value: "Demo category" }]}
            />
            <div className="mt-3">
              <Timeline
                items={[
                  {
                    id: "1",
                    title: "Draft saved",
                    detail: "Demo history entry",
                  },
                ]}
              />
            </div>
          </Card>
        }
      />
      <Card title="Form fields">
        <FormSection title="Demo form">
          <TextField label="Title" placeholder="Demo title" />
          <TextField
            label="Reference number"
            error="Enter a reference number"
          />
          <TextArea label="Description" maxLength={200} />
          <Select
            label="Category"
            options={[{ value: "a", label: "Demo category" }]}
          />
          <DatePicker label="Issue date" />
          <SearchInput label="Search" />
          <Checkbox label="I have checked this" />
          <Toggle label="Calendar view" checked={on} onChange={setOn} />
          <FilterChips
            label="Filter"
            options={["All", "Open", "Done"]}
            value={chip}
            onChange={setChip}
          />
        </FormSection>
      </Card>
      <Card title="Page states">
        <div className="space-y-3">
          <LoadingSkeleton rows={2} />
          <EmptyState
            title="Nothing here yet"
            message="This is the empty state."
          />
          <ErrorState
            message="This is the error state."
            onRetry={() => toast("Retrying (demo)")}
          />
          <NoPermission />
          <RoleGate
            allow={["CURATOR"]}
            fallback={<p>Only curators see the button here.</p>}
          >
            <Button>Curator-only action</Button>
          </RoleGate>
        </div>
      </Card>
      <Modal open={open === "modal"} onClose={close} title="Demo modal">
        <p className="text-sm">Press Escape to close.</p>
      </Modal>
      <Drawer open={open === "drawer"} onClose={close} title="Demo drawer">
        <p className="text-sm">A side panel.</p>
      </Drawer>
      <ConfirmDialog
        open={open === "confirm"}
        onClose={close}
        title="Delete demo item?"
        message="This cannot be undone."
        confirmLabel="Delete"
        onConfirm={() => toast("Deleted (demo)")}
      />
    </div>
  );
}
