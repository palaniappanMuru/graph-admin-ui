"use client";

import { useActionState, useState, useTransition } from "react";
import { AccomplishmentRow, Ref } from "@/lib/types";
import LinkPicker from "@/app/components/LinkPicker";
import { useToast } from "@/app/components/Toast";
import {
  createAccomplishment,
  updateAccomplishmentText,
  updateAccomplishmentTags,
  deleteAccomplishment,
  linkAccomplishmentToSkill,
  delinkAccomplishmentFromSkill,
  createSkillAndLinkToAccomplishment,
  linkAccomplishmentToProject,
  delinkAccomplishmentFromProject,
  createProjectAndLinkToAccomplishment,
} from "@/lib/actions";

function TagEditor({ accomplishmentId, tags }: { accomplishmentId: string; tags: string[] }) {
  const [draft, setDraft] = useState("");
  const [pending, startTransition] = useTransition();

  function save(next: string[]) {
    startTransition(async () => {
      const fd = new FormData();
      fd.set("id", accomplishmentId);
      fd.set("tagsJson", JSON.stringify(next));
      await updateAccomplishmentTags(fd);
    });
  }

  function addTag() {
    const t = draft.trim();
    if (!t || tags.includes(t)) return;
    setDraft("");
    save([...tags, t]);
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {tags.map((t) => (
        <span
          key={t}
          className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-medium text-sky-800"
        >
          {t}
          <button
            type="button"
            onClick={() => save(tags.filter((x) => x !== t))}
            aria-label={`Remove tag ${t}`}
          >
            ×
          </button>
        </span>
      ))}
      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            addTag();
          }
        }}
        placeholder="+ tag"
        disabled={pending}
        className="w-20 rounded border border-dashed border-gray-300 px-1.5 py-0.5 text-xs"
      />
    </div>
  );
}

function AccomplishmentItem({
  index,
  accomplishment,
  skillOptions,
  projectOptions,
}: {
  index: number;
  accomplishment: AccomplishmentRow;
  skillOptions: Ref[];
  projectOptions: Ref[];
}) {
  const [editing, setEditing] = useState(false);
  const [, startTransition] = useTransition();
  const showToast = useToast();

  function handleDelete() {
    startTransition(async () => {
      const fd = new FormData();
      fd.set("id", accomplishment.id);
      await deleteAccomplishment(fd);
      showToast("Accomplishment deleted");
    });
  }

  return (
    <li className="flex gap-3 rounded border border-gray-200 p-3">
      <span className="pt-0.5 text-sm font-medium text-gray-400">{index}.</span>
      <div className="flex-1 space-y-2">
        {editing ? (
          <form
            action={updateAccomplishmentText}
            className="flex gap-2"
            onSubmit={() => setEditing(false)}
          >
            <input type="hidden" name="id" value={accomplishment.id} />
            <textarea
              name="text"
              defaultValue={accomplishment.text}
              rows={2}
              autoFocus
              className="flex-1 rounded border border-gray-300 px-2 py-1 text-sm"
            />
            <button type="submit" className="self-start rounded bg-gray-800 px-3 py-1 text-sm text-white">
              Save
            </button>
          </form>
        ) : (
          <div className="flex items-start justify-between gap-3">
            <p className="flex-1 text-sm">{accomplishment.text}</p>
            <div className="flex items-center gap-2 text-gray-400">
              <button onClick={() => setEditing(true)} title="Edit" className="hover:text-gray-700">
                ✎
              </button>
              <button onClick={handleDelete} title="Delete" className="hover:text-red-600">
                🗑
              </button>
            </div>
          </div>
        )}

        <TagEditor accomplishmentId={accomplishment.id} tags={accomplishment.tags} />

        <div className="flex flex-wrap items-center gap-2">
          <LinkPicker
            triggerLabel="Link Skill"
            chipClassName="bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
            linked={accomplishment.skills}
            options={skillOptions}
            parentId={accomplishment.id}
            parentIdField="accId"
            optionIdField="skillId"
            searchable
            linkAction={linkAccomplishmentToSkill}
            delinkAction={delinkAccomplishmentFromSkill}
            createAndLinkAction={createSkillAndLinkToAccomplishment}
          />
          <LinkPicker
            triggerLabel="Link Project"
            chipClassName="bg-orange-100 text-orange-800 hover:bg-orange-200"
            linked={accomplishment.projects}
            options={projectOptions}
            parentId={accomplishment.id}
            parentIdField="accId"
            optionIdField="projectId"
            linkAction={linkAccomplishmentToProject}
            delinkAction={delinkAccomplishmentFromProject}
            createAndLinkAction={createProjectAndLinkToAccomplishment}
          />
        </div>
      </div>
    </li>
  );
}

function AddAccomplishmentForm() {
  const [state, formAction] = useActionState(createAccomplishment, {});
  return (
    <form action={formAction} className="space-y-1">
      <div className="flex gap-2">
        <input
          name="text"
          required
          placeholder="Write a new accomplishment..."
          className="flex-1 rounded border border-gray-300 px-3 py-2 text-sm"
        />
        <button type="submit" className="whitespace-nowrap rounded bg-blue-600 px-4 py-2 text-sm text-white">
          + Add
        </button>
      </div>
      {state.error && <p className="text-xs text-red-600">{state.error}</p>}
    </form>
  );
}

export default function AccomplishmentsPanel({
  accomplishments,
  skillOptions,
  projectOptions,
  filterBySkill,
  onClearSkillFilter,
}: {
  accomplishments: AccomplishmentRow[];
  skillOptions: Ref[];
  projectOptions: Ref[];
  filterBySkill: Ref | null;
  onClearSkillFilter: () => void;
}) {
  const [search, setSearch] = useState("");
  const visible = accomplishments.filter(
    (a) =>
      (a.text.toLowerCase().includes(search.toLowerCase()) ||
        a.tags.some((t) => t.toLowerCase().includes(search.toLowerCase()))) &&
      (!filterBySkill || a.skills.some((s) => s.id === filterBySkill.id))
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <span aria-hidden>🏅</span> Accomplishments{" "}
          <span className="rounded bg-gray-100 px-2 py-0.5 text-sm font-normal text-gray-500">
            {visible.length} of {accomplishments.length}
          </span>
        </h2>
      </div>

      {filterBySkill && (
        <div className="flex items-center gap-2 rounded bg-blue-50 px-3 py-1.5 text-sm text-blue-800">
          Filtered by skill: <span className="font-medium">{filterBySkill.name}</span>
          <button
            type="button"
            onClick={onClearSkillFilter}
            className="ml-auto rounded-full bg-blue-100 px-2 py-0.5 text-xs hover:bg-blue-200"
            title="Clear skill filter"
          >
            Clear ×
          </button>
        </div>
      )}

      <AddAccomplishmentForm />

      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Filter accomplishments or tags..."
        className="w-full rounded border border-gray-300 px-3 py-1.5 text-sm"
      />

      <ul className="space-y-2">
        {visible.map((a, i) => (
          <AccomplishmentItem
            key={a.id}
            index={i + 1}
            accomplishment={a}
            skillOptions={skillOptions}
            projectOptions={projectOptions}
          />
        ))}
        {visible.length === 0 && <p className="text-sm text-gray-400">No accomplishments yet.</p>}
      </ul>
    </div>
  );
}
