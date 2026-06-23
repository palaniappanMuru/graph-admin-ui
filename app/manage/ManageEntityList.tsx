"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { ManagedEntity } from "@/lib/types";
import { FormState } from "@/lib/actions";

function RenameForm({
  entity,
  renameAction,
  onDone,
}: {
  entity: ManagedEntity;
  renameAction: (prevState: FormState, formData: FormData) => Promise<FormState>;
  onDone: () => void;
}) {
  const [state, formAction, isPending] = useActionState(renameAction, {});
  const wasPending = useRef(false);
  useEffect(() => {
    if (wasPending.current && !isPending && !state.error) onDone();
    wasPending.current = isPending;
  }, [isPending, state, onDone]);

  return (
    <form action={formAction} className="flex items-center gap-2">
      <input type="hidden" name="id" value={entity.id} />
      <input
        name="name"
        defaultValue={entity.name}
        autoFocus
        className="flex-1 rounded border border-gray-300 px-2 py-1 text-sm"
      />
      <button type="submit" className="rounded bg-gray-800 px-3 py-1 text-sm text-white">
        Save
      </button>
      <button type="button" onClick={onDone} className="rounded border px-3 py-1 text-sm text-gray-600">
        Cancel
      </button>
      {state.error && <p className="text-xs text-red-600">{state.error}</p>}
    </form>
  );
}

function AddForm({
  createAction,
  placeholder,
}: {
  createAction: (prevState: FormState, formData: FormData) => Promise<FormState>;
  placeholder: string;
}) {
  const [state, formAction] = useActionState(createAction, {});
  return (
    <form action={formAction} className="flex flex-col items-end gap-1">
      <div className="flex gap-2">
        <input
          name="name"
          required
          placeholder={placeholder}
          className="rounded border border-gray-300 px-2 py-1.5 text-sm"
        />
        <button type="submit" className="whitespace-nowrap rounded bg-blue-600 px-3 py-1.5 text-sm text-white">
          + Add
        </button>
      </div>
      {state.error && <p className="text-xs text-red-600">{state.error}</p>}
    </form>
  );
}

export default function ManageEntityList({
  label,
  items,
  createAction,
  renameAction,
  softDeleteAction,
  restoreAction,
}: {
  label: string;
  items: ManagedEntity[];
  createAction: (prevState: FormState, formData: FormData) => Promise<FormState>;
  renameAction: (prevState: FormState, formData: FormData) => Promise<FormState>;
  softDeleteAction: (formData: FormData) => Promise<void>;
  restoreAction: (formData: FormData) => Promise<void>;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showDeleted, setShowDeleted] = useState(false);

  const visible = items.filter((i) => showDeleted || !i.deleted);

  return (
    <section className="space-y-3 rounded border border-gray-200 p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">
          {label} <span className="text-sm font-normal text-gray-500">({items.length})</span>
        </h2>
        <AddForm createAction={createAction} placeholder={`New ${label.toLowerCase()} name`} />
      </div>

      <label className="flex items-center gap-1.5 text-sm text-gray-600">
        <input type="checkbox" checked={showDeleted} onChange={(e) => setShowDeleted(e.target.checked)} />
        Show deleted
      </label>

      <ul className="space-y-1.5">
        {visible.map((item) => (
          <li
            key={item.id}
            className={`flex items-center justify-between gap-2 rounded border px-3 py-1.5 ${
              item.deleted ? "border-gray-200 bg-gray-50 opacity-70" : "border-gray-200"
            }`}
          >
            {editingId === item.id ? (
              <RenameForm entity={item} renameAction={renameAction} onDone={() => setEditingId(null)} />
            ) : (
              <>
                <span className="flex items-center gap-2 text-sm">
                  {item.name}
                  {item.deleted && (
                    <span className="rounded bg-gray-200 px-2 py-0.5 text-xs text-gray-600">Deleted</span>
                  )}
                </span>
                <div className="flex items-center gap-3 text-sm">
                  {!item.deleted && (
                    <button onClick={() => setEditingId(item.id)} className="text-gray-400 hover:text-gray-700">
                      ✎
                    </button>
                  )}
                  <form action={item.deleted ? restoreAction : softDeleteAction}>
                    <input type="hidden" name="id" value={item.id} />
                    <button
                      type="submit"
                      title={item.deleted ? "Restore" : "Delete"}
                      className={item.deleted ? "text-emerald-600 hover:text-emerald-800" : "text-gray-400 hover:text-red-600"}
                    >
                      {item.deleted ? "↩" : "🗑"}
                    </button>
                  </form>
                </div>
              </>
            )}
          </li>
        ))}
        {visible.length === 0 && <p className="text-sm text-gray-400">None yet.</p>}
      </ul>
    </section>
  );
}
