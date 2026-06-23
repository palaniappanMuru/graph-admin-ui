"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { Ref } from "@/lib/types";
import { FormState } from "@/lib/actions";
import { useToast } from "@/app/components/Toast";

const CREATE_NEW = "__create_new__";

/**
 * Compact chips of currently-linked items + a "+ Link" trigger that reveals either a
 * plain select (default) or a search-as-you-type list (searchable=true) of existing
 * items, with an inline "create new and link" fallback. Every mutation is a real
 * Server Action, so it works as a normal POST/revalidate round-trip with no client-side
 * data plumbing beyond the picker's own open/closed UI state.
 */
export default function LinkPicker({
  triggerLabel,
  chipClassName,
  linked,
  options,
  parentId,
  parentIdField,
  optionIdField,
  searchable = false,
  linkAction,
  delinkAction,
  createAndLinkAction,
}: {
  triggerLabel: string;
  /** Tailwind classes for the linked-item chips (color-codes by relation type) */
  chipClassName: string;
  linked: Ref[];
  options: Ref[];
  /** id of the entity this picker is attached to (e.g. the Skill's or Accomplishment's id) */
  parentId: string;
  /** hidden field name carrying parentId (e.g. "skillId", "accId") */
  parentIdField: string;
  /** field name carrying the chosen/created option's id (e.g. "jobRoleId", "skillId", "projectId", "courseId") */
  optionIdField: string;
  /** if true, the "link existing" picker is a search-as-you-type list instead of a plain <select> */
  searchable?: boolean;
  linkAction: (formData: FormData) => Promise<void>;
  delinkAction: (formData: FormData) => Promise<void>;
  createAndLinkAction: (prevState: FormState, formData: FormData) => Promise<FormState>;
}) {
  const [mode, setMode] = useState<"idle" | "picking" | "creating">("idle");
  const [query, setQuery] = useState("");
  const [createState, createFormAction, createPending] = useActionState(createAndLinkAction, {});
  const showToast = useToast();

  const wasPending = useRef(false);
  useEffect(() => {
    if (wasPending.current && !createPending) {
      if (createState.error) {
        showToast(createState.error);
      } else {
        setMode("idle");
        setQuery("");
      }
    }
    wasPending.current = createPending;
  }, [createPending, createState, showToast]);

  const linkedIds = new Set(linked.map((r) => r.id));
  const available = options.filter((o) => !linkedIds.has(o.id));
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? available.filter((o) => o.name.toLowerCase().includes(q)) : available;
  }, [available, query]);

  function close() {
    setMode("idle");
    setQuery("");
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {linked.map((r) => (
        <form key={r.id} action={delinkAction} className="inline">
          <input type="hidden" name={parentIdField} value={parentId} />
          <input type="hidden" name={optionIdField} value={r.id} />
          <button
            type="submit"
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${chipClassName}`}
            title={`Delink ${r.name}`}
          >
            {r.name}
            <span aria-hidden>×</span>
          </button>
        </form>
      ))}

      {mode === "creating" && (
        <form action={createFormAction} className="flex flex-col gap-1">
          <div className="flex items-center gap-1">
            <input type="hidden" name={parentIdField} value={parentId} />
            <input
              name="name"
              autoFocus
              placeholder="New name"
              className="w-32 rounded border border-gray-300 px-1.5 py-0.5 text-xs"
            />
            <button type="submit" className="rounded bg-gray-800 px-2 py-0.5 text-xs text-white">
              Add
            </button>
            <button type="button" onClick={close} className="text-xs text-gray-500 hover:underline">
              Cancel
            </button>
          </div>
          {createState.error && <p className="text-xs text-red-600">{createState.error}</p>}
        </form>
      )}

      {mode === "picking" && !searchable && (
        <form action={linkAction} className="flex items-center gap-1">
          <input type="hidden" name={parentIdField} value={parentId} />
          <select
            name={optionIdField}
            autoFocus
            defaultValue=""
            onChange={(e) => {
              if (e.target.value === CREATE_NEW) {
                setMode("creating");
              } else if (e.target.value !== "") {
                e.currentTarget.form?.requestSubmit();
                setMode("idle");
              }
            }}
            className="rounded border border-gray-300 px-1.5 py-0.5 text-xs"
          >
            <option value="">Choose...</option>
            {available.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
            <option value={CREATE_NEW}>+ Create new...</option>
          </select>
          <button type="button" onClick={close} className="text-xs text-gray-500 hover:underline">
            Cancel
          </button>
        </form>
      )}

      {mode === "picking" && searchable && (
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-1">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
              placeholder="Search..."
              className="w-36 rounded border border-gray-300 px-1.5 py-0.5 text-xs"
            />
            <button type="button" onClick={close} className="text-xs text-gray-500 hover:underline">
              Cancel
            </button>
          </div>
          <div className="flex max-h-32 flex-col gap-0.5 overflow-y-auto">
            {filtered.slice(0, 30).map((o) => (
              <form
                key={o.id}
                action={linkAction}
                onSubmit={() => setTimeout(close, 0)}
              >
                <input type="hidden" name={parentIdField} value={parentId} />
                <input type="hidden" name={optionIdField} value={o.id} />
                <button
                  type="submit"
                  className="w-full rounded px-1.5 py-0.5 text-left text-xs hover:bg-gray-100"
                >
                  {o.name}
                </button>
              </form>
            ))}
            {filtered.length === 0 && <p className="px-1.5 py-0.5 text-xs text-gray-400">No matches</p>}
            <button
              type="button"
              onClick={() => setMode("creating")}
              className="w-full rounded px-1.5 py-0.5 text-left text-xs text-blue-600 hover:bg-gray-100"
            >
              + Create new...
            </button>
          </div>
        </div>
      )}

      {mode === "idle" && (
        <button
          type="button"
          onClick={() => setMode("picking")}
          className="rounded-full border border-dashed border-gray-300 px-2.5 py-0.5 text-xs text-gray-500 hover:border-gray-400 hover:text-gray-700"
        >
          + {triggerLabel}
        </button>
      )}
    </div>
  );
}
