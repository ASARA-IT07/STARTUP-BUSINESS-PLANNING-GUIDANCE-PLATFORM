"use client";

import { RequireSignIn } from "@/components/onboarding/require-sign-in";
import { useEffect, useState, useSyncExternalStore, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Eye, EyeOff, GripVertical, LayoutGrid } from "lucide-react";
import Sidebar from "@/components/sidebar/Sidebar";
import TopNavbar from "@/components/TopNavbar-onboarding";
import { loadProgress, pageAfterLogin } from "@/lib/onboarding/progress";
import { buildDashboard, type DashboardData } from "@/lib/onboarding/dashboard";
import {
  DEFAULT_LAYOUT,
  SIZES,
  blockInfo,
  isDefaultLayout,
  loadLayout,
  saveLayout,
  sizeFromColumns,
  sizeOf,
  withSize,
  type BlockId,
  type BlockSize,
  type DashboardLayout,
} from "@/lib/onboarding/dashboard-layout";
import { businessName, loadUser } from "@/lib/onboarding/user";

const noSubscribe = () => () => {};

export default function DashboardPage() {
  // Saved answers live in the browser, so wait until we're in the browser to read them.
  const inBrowser = useSyncExternalStore(noSubscribe, () => true, () => false);
  return inBrowser ? (
    <RequireSignIn>
      <Dashboard />
    </RequireSignIn>
  ) : null;
}

function Dashboard() {
  const router = useRouter();
  const progress = loadProgress();
  const finished = Boolean(progress?.completed);
  const [layout, setLayout] = useState<DashboardLayout>(loadLayout);
  const [editing, setEditing] = useState(false);

  // The dashboard is built from finished answers, so send everyone else back.
  useEffect(() => {
    if (!finished) router.replace(pageAfterLogin(progress));
  }, [finished, progress, router]);

  if (!progress || !finished) return null;

  const user = loadUser();
  const name = user?.businessName?.trim() || "";
  const data = buildDashboard(progress.answers);

  // Every change is saved straight away.
  function update(next: DashboardLayout) {
    setLayout(next);
    saveLayout(next);
  }

  return (
    <div className="flex min-h-screen font-sans">
      <Sidebar businessName={name || "Your business"} />

      <div className="flex-1 bg-ob-accent-932">
        {/* Pinned: the shared top bar stays visible while the page scrolls. */}
        <div className="sticky top-0 z-20">
          <TopNavbar
            title="Dashboard"
            hasUnreadNotifications
            onProfileClick={() => router.push("/settings")}
            onNotificationsClick={() => router.push("/settings?tab=notifications")}
          />
        </div>

        <main className="px-8 py-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-[26px] font-semibold text-ob-brand-406">Your next steps, in one place</h1>
              <p className="mt-1 text-sm text-[#5f6b63]">Build {businessName(user)} one decision at a time.</p>
            </div>
            <CustomiseBar
              editing={editing}
              canReset={!isDefaultLayout(layout)}
              onStart={() => setEditing(true)}
              onReset={() => update(DEFAULT_LAYOUT)}
              onDone={() => setEditing(false)}
            />
          </div>

          {editing && (
            <EditHelp layout={layout} onShow={(id) => update({ ...layout, hidden: layout.hidden.filter((h) => h !== id) })} />
          )}

          <Blocks
            layout={layout}
            editing={editing}
            onChange={update}
            render={(id) => <BlockContent id={id} data={data} name={name} />}
            onStartEditing={() => setEditing(true)}
          />
        </main>
      </div>
    </div>
  );
}

// ---- customising ----

function CustomiseBar({
  editing,
  canReset,
  onStart,
  onReset,
  onDone,
}: {
  editing: boolean;
  canReset: boolean;
  onStart: () => void;
  onReset: () => void;
  onDone: () => void;
}) {
  const secondary =
    "rounded-md border border-ob-accent-732 bg-white px-4 py-2 text-[13px] font-semibold text-ob-brand-406 hover:bg-ob-accent-972 focus:outline-none focus-visible:ring-2 focus-visible:ring-ob-brand disabled:cursor-not-allowed disabled:opacity-50";
  if (!editing) {
    return (
      <button type="button" onClick={onStart} className={`${secondary} inline-flex items-center gap-2`}>
        <LayoutGrid size={15} aria-hidden="true" />
        Customise
      </button>
    );
  }
  return (
    <div className="flex gap-3">
      <button type="button" onClick={onReset} disabled={!canReset} className={secondary}>
        Reset layout
      </button>
      <button
        type="button"
        onClick={onDone}
        className="rounded-md bg-ob-brand px-4 py-2 text-[13px] font-semibold text-white hover:bg-ob-brand-394 focus:outline-none focus-visible:ring-2 focus-visible:ring-ob-brand focus-visible:ring-offset-2"
      >
        Done
      </button>
    </div>
  );
}

function EditHelp({ layout, onShow }: { layout: DashboardLayout; onShow: (id: BlockId) => void }) {
  return (
    <div className="mt-5 rounded-xl border border-dashed border-ob-accent-780 bg-white/70 px-5 py-4">
      <p className="text-sm text-[#27272a]">
        Drag a block by its <GripVertical size={14} aria-hidden="true" className="inline align-[-2px]" /> handle to
        move it, drag its right edge to make it narrower or wider, or hide the ones you don&apos;t need. Changes are
        saved straight away.
      </p>
      <p className="mt-1 text-xs text-[#5f6b63]">
        Keyboard: focus a handle, press Space to pick the block up, use the arrow keys to move it, and Space again to
        drop it. The Narrow, Wide and Full buttons change a block&apos;s width.
      </p>
      {layout.hidden.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-ob-brand-406">Hidden:</span>
          {layout.order
            .filter((id) => layout.hidden.includes(id))
            .map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => onShow(id)}
                className="inline-flex items-center gap-1.5 rounded-full border border-ob-accent-780 bg-white px-3 py-1 text-xs font-medium text-ob-brand-406 hover:bg-ob-accent-972 focus:outline-none focus-visible:ring-2 focus-visible:ring-ob-brand"
              >
                <Eye size={13} aria-hidden="true" />
                Show {blockInfo(id).label.toLowerCase()}
              </button>
            ))}
        </div>
      )}
    </div>
  );
}

const label = (id: unknown) => blockInfo(id as BlockId).label;

// What screen readers hear while a block is moved with the keyboard.
const announcements: Announcements = {
  onDragStart: ({ active }) => `Picked up ${label(active.id)}.`,
  onDragOver: ({ active, over }) =>
    over ? `${label(active.id)} is over ${label(over.id)}.` : `${label(active.id)} is not over a block.`,
  onDragEnd: ({ active, over }) =>
    over ? `${label(active.id)} was moved to where ${label(over.id)} was.` : `${label(active.id)} was dropped.`,
  onDragCancel: ({ active }) => `Moving ${label(active.id)} was cancelled.`,
};

function Blocks({
  layout,
  editing,
  onChange,
  render,
  onStartEditing,
}: {
  layout: DashboardLayout;
  editing: boolean;
  onChange: (layout: DashboardLayout) => void;
  render: (id: BlockId) => ReactNode;
  onStartEditing: () => void;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const visible = layout.order.filter((id) => !layout.hidden.includes(id));

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const from = layout.order.indexOf(active.id as BlockId);
    const to = layout.order.indexOf(over.id as BlockId);
    onChange({ ...layout, order: arrayMove(layout.order, from, to) });
  }

  if (visible.length === 0) {
    return (
      <div className="mt-5 rounded-xl bg-white px-5 py-8 text-center shadow-sm">
        <p className="text-sm text-[#5f6b63]">All blocks are hidden.</p>
        {!editing && (
          <button type="button" onClick={onStartEditing} className="mt-2 text-sm font-semibold text-ob-brand-406 hover:underline">
            Customise to show them
          </button>
        )}
      </div>
    );
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
      accessibility={{ announcements }}
    >
      <SortableContext items={visible} strategy={rectSortingStrategy}>
        {/* Three columns on wide screens; each block is 1, 2 or 3 columns wide. One per row below that. */}
        <div className={`mt-5 grid gap-6 xl:grid-cols-3 ${editing ? "gap-y-8" : ""}`}>
          {visible.map((id) => (
            <SortableBlock
              key={id}
              id={id}
              editing={editing}
              size={sizeOf(layout, id)}
              onResize={(size) => onChange(withSize(layout, id, size))}
              onHide={() => onChange({ ...layout, hidden: [...layout.hidden, id] })}
            >
              {render(id)}
            </SortableBlock>
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}

// Written out in full so Tailwind generates these classes.
const SPAN: Record<BlockSize, string> = {
  narrow: "xl:col-span-1",
  wide: "xl:col-span-2",
  full: "xl:col-span-3",
};

function SortableBlock({
  id,
  editing,
  size,
  onResize,
  onHide,
  children,
}: {
  id: BlockId;
  editing: boolean;
  size: BlockSize;
  onResize: (size: BlockSize) => void;
  onHide: () => void;
  children: ReactNode;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging, node } =
    useSortable({ id, disabled: !editing });
  const [preview, setPreview] = useState<BlockSize | null>(null); // width while the edge is being dragged
  const { label: name } = blockInfo(id);
  const shown = preview ?? size;

  // Drag the right edge: the width snaps to 1, 2 or 3 grid columns.
  function startResize(e: ReactPointerEvent<HTMLDivElement>) {
    const block = node.current;
    const grid = block?.parentElement;
    if (!block || !grid) return;
    e.preventDefault();
    e.stopPropagation();
    const handle = e.currentTarget;
    handle.setPointerCapture(e.pointerId);
    const gap = parseFloat(getComputedStyle(grid).columnGap) || 0;
    const column = (grid.getBoundingClientRect().width - 2 * gap) / 3;
    const left = block.getBoundingClientRect().left;
    const widthAt = (x: number) => sizeFromColumns(Math.round((x - left + gap) / (column + gap)));
    let latest = size;

    const move = (ev: PointerEvent) => {
      latest = widthAt(ev.clientX);
      setPreview(latest);
    };
    const end = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", end);
      handle.removeEventListener("pointercancel", end);
      setPreview(null);
      if (latest !== size) onResize(latest);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", end);
    handle.addEventListener("pointercancel", end);
  }

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`@container relative min-w-0 ${SPAN[shown]} ${
        editing ? "rounded-xl outline-2 outline-offset-4 outline-dashed outline-ob-accent-780" : ""
      } ${preview ? "outline-ob-brand" : ""} ${isDragging ? "z-10 opacity-80 shadow-lg" : ""}`}
    >
      {editing && (
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            aria-label={`Move ${name}`}
            className="inline-flex cursor-grab touch-none items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold text-ob-brand-406 hover:bg-ob-accent-972 focus:outline-none focus-visible:ring-2 focus-visible:ring-ob-brand active:cursor-grabbing"
          >
            <GripVertical size={16} aria-hidden="true" />
            {name}
          </button>
          <div className="flex items-center gap-1">
            {/* Widths only apply on wide screens, so the buttons only show there. */}
            <div role="group" aria-label={`${name} width`} className="hidden rounded-md bg-white/70 p-0.5 xl:flex">
              {SIZES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={shown === s.id}
                  onClick={() => onResize(s.id)}
                  className={`rounded px-2 py-0.5 text-[11px] font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-ob-brand ${
                    shown === s.id ? "bg-ob-brand text-white" : "text-[#5f6b63] hover:text-ob-brand-406"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onHide}
              aria-label={`Hide ${name}`}
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-[#5f6b63] hover:bg-ob-accent-972 hover:text-ob-brand-406 focus:outline-none focus-visible:ring-2 focus-visible:ring-ob-brand"
            >
              <EyeOff size={14} aria-hidden="true" />
              Hide
            </button>
          </div>
        </div>
      )}
      {/* While customising, the block's own links are switched off so a drag never opens one. */}
      <div inert={editing} className={editing ? "pointer-events-none select-none" : ""}>
        {children}
      </div>
      {editing && (
        // Resize handle on the right edge (mouse and touch; keyboard users have the width buttons).
        <div
          aria-hidden="true"
          title="Drag to resize"
          onPointerDown={startResize}
          className="group absolute inset-y-0 -right-4 hidden w-4 cursor-ew-resize touch-none items-center justify-center xl:flex"
        >
          <span
            className={`h-12 w-1.5 rounded-full transition-colors ${
              preview ? "bg-ob-brand" : "bg-ob-accent-780 group-hover:bg-ob-brand"
            }`}
          />
        </div>
      )}
    </div>
  );
}

// ---- the blocks themselves (same look as before) ----

function BlockContent({ id, data, name }: { id: BlockId; data: DashboardData; name: string }) {
  const { profileLine, stats, tasks, plan } = data;

  switch (id) {
    case "profile":
      // What we know about the business
      return (
        <section
          aria-label="Business profile"
          className="flex flex-wrap items-center gap-x-8 gap-y-1 rounded-xl bg-white px-5 py-4 shadow-sm"
        >
          {name && <p className="font-semibold text-ob-brand-406">{name}</p>}
          <p className="text-sm text-[#5f6b63]">{profileLine.join(" · ")}</p>
        </section>
      );

    case "stats":
      // Headline numbers
      return (
        <dl aria-label="Headline numbers" className="grid gap-4 @md:grid-cols-2 @4xl:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className="rounded-xl bg-white px-5 py-4 shadow-sm">
              <dt className="text-xs text-[#5f6b63]">{stat.label}</dt>
              <dd className="mt-1.5 text-2xl font-semibold text-[#27272a]">{stat.value}</dd>
              <dd className="mt-2 text-xs text-[#5f6b63]">{stat.detail}</dd>
            </div>
          ))}
        </dl>
      );

    case "tasks":
      // Starter tasks
      return (
        <section aria-labelledby="tasks-heading" className="h-full rounded-xl bg-white px-5 py-5 shadow-sm">
          <h2 id="tasks-heading" className="text-lg font-semibold text-ob-brand-406">
            Start with these tasks
          </h2>
          <p className="mt-0.5 text-xs text-[#5f6b63]">A clearer plan starts with the missing details.</p>

          <ol className="mt-4 divide-y divide-ob-accent-953">
            {tasks.map((task, i) => (
              // Highlight follows the mouse (or keyboard focus), not always the first task.
              <li
                key={task.title}
                className="group flex items-center gap-5 rounded-lg px-3 py-4 transition-colors hover:bg-ob-accent-966 focus-within:bg-ob-accent-966"
              >
                <span className="w-6 text-sm text-[#5f6b63]">{String(i + 1).padStart(2, "0")}</span>
                <div className="flex-1">
                  <p className="text-[15px] font-semibold text-[#27272a]">{task.title}</p>
                  <p className="mt-0.5 text-xs text-[#5f6b63]">{task.detail}</p>
                </div>
                <Link
                  href={task.href}
                  className="rounded-md px-4 py-2 text-[13px] font-semibold text-ob-brand-406 transition-colors group-hover:bg-ob-brand group-hover:text-white group-focus-within:bg-ob-brand group-focus-within:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-ob-brand focus-visible:ring-offset-2"
                >
                  {task.action}
                  <span className="sr-only">: {task.title}</span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      );

    case "plan":
      // Launch plan by module
      return (
        <section aria-labelledby="plan-heading">
          <h2 id="plan-heading" className="text-lg font-semibold text-ob-brand-406">
            Your launch plan
          </h2>
          <p className="mt-0.5 text-xs text-[#5f6b63]">Pick up where you left off.</p>
          <ul className="mt-3 space-y-3">
            {plan.map((area) => (
              <li key={area.module}>
                <Link href={area.href} className="block rounded-xl bg-white px-4 py-4 shadow-sm transition hover:shadow-md">
                  <div className="flex items-baseline justify-between">
                    <p className="font-semibold text-ob-brand-406">{area.module}</p>
                    <p className="text-xs text-[#5f6b63]">Not started</p>
                  </div>
                  <p className="mt-0.5 text-xs text-[#5f6b63]">{area.description}</p>
                  <div className="mt-3 h-1.5 rounded-full bg-ob-accent-925" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      );

    case "answers":
      // Answers can change
      return (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-ob-accent-966 px-5 py-4 shadow-sm">
          <div>
            <p className="text-sm font-semibold text-ob-brand-406">Built around your answers</p>
            <p className="mt-0.5 text-xs text-[#5f6b63]">
              Your plan can change as your business does. Update your answers whenever you need to.
            </p>
          </div>
          <Link href="/review" className="text-[13px] font-semibold text-ob-brand-406 hover:underline">
            Review answers
          </Link>
        </section>
      );
  }
}
