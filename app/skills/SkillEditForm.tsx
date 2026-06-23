"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { SkillRow } from "@/lib/types";
import {
  LEVEL_OPTIONS,
  SKILL_CATEGORY_KEY,
  SKILL_EXPERIENCE_KEY,
  SKILL_IS_MISSING_KEY,
  SKILL_LAST_USED_KEY,
  SKILL_LEVEL_KEY,
  SKILL_TYPE_KEY,
  isMissingFlag,
  isReservedSkillKey,
} from "@/lib/skillSchema";
import { updateSkillProperties } from "@/lib/actions";
import { useToast } from "@/app/components/Toast";

/** Inline edit form for every non-embedding property on a Skill: the known/fixed fields
 * get dedicated inputs (is_missing gets its own toggle), anything else is editable as a
 * free-form key/value row. */
export default function SkillEditForm({
  skill,
  onDone,
}: {
  skill: SkillRow;
  onDone: () => void;
}) {
  const [state, formAction, isPending] = useActionState(updateSkillProperties, {});
  const showToast = useToast();
  const [name, setName] = useState(skill.props.name ?? "");
  const [category, setCategory] = useState(skill.props[SKILL_CATEGORY_KEY] ?? "");
  const [type, setType] = useState(skill.props[SKILL_TYPE_KEY] ?? "");
  const [level, setLevel] = useState(skill.props[SKILL_LEVEL_KEY] ?? "");
  const [yearsExperience, setYearsExperience] = useState(skill.props[SKILL_EXPERIENCE_KEY] ?? "");
  const [lastUsed, setLastUsed] = useState(skill.props[SKILL_LAST_USED_KEY] ?? "");
  const [isMissing, setIsMissing] = useState(isMissingFlag(skill.props[SKILL_IS_MISSING_KEY]));

  const extraEntries = Object.entries(skill.props).filter(([key]) => !isReservedSkillKey(key));
  const [extraRows, setExtraRows] = useState(extraEntries.map(([key, value]) => ({ key, value })));

  // Only close the form after a real submit-and-settle round trip (not on initial mount,
  // where isPending/state are indistinguishable from a "successful" no-op state).
  const wasPending = useRef(false);
  useEffect(() => {
    if (wasPending.current && !isPending) {
      if (state.error) showToast(state.error);
      else onDone();
    }
    wasPending.current = isPending;
  }, [isPending, state, onDone, showToast]);

  const finalProps: Record<string, string> = {};
  finalProps.name = name.trim() || skill.props.name;
  if (category.trim()) finalProps[SKILL_CATEGORY_KEY] = category.trim();
  if (type.trim()) finalProps[SKILL_TYPE_KEY] = type.trim();
  if (level.trim()) finalProps[SKILL_LEVEL_KEY] = level.trim();
  if (yearsExperience.trim()) finalProps[SKILL_EXPERIENCE_KEY] = yearsExperience.trim();
  if (lastUsed.trim()) finalProps[SKILL_LAST_USED_KEY] = lastUsed.trim();
  finalProps[SKILL_IS_MISSING_KEY] = isMissing ? "yes" : "no";
  for (const row of extraRows) {
    if (row.key.trim()) finalProps[row.key.trim()] = row.value;
  }

  const originalKeys = Object.keys(skill.props);
  const removeKeys = originalKeys.filter((k) => !(k in finalProps));

  return (
    <form action={formAction} className="space-y-3 rounded border border-blue-200 bg-blue-50/40 p-3">
      <input type="hidden" name="id" value={skill.id} />
      <input type="hidden" name="setPropsJson" value={JSON.stringify(finalProps)} />
      <input type="hidden" name="removeKeysJson" value={JSON.stringify(removeKeys)} />

      {state.error && <p className="text-sm text-red-600">{state.error}</p>}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <label className="text-xs text-gray-500">
          Name
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-0.5 w-full rounded border border-gray-300 px-2 py-1 text-sm"
          />
        </label>
        <label className="text-xs text-gray-500">
          Category
          <input
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="e.g. Data Engineering"
            className="mt-0.5 w-full rounded border border-gray-300 px-2 py-1 text-sm"
          />
        </label>
        <label className="text-xs text-gray-500">
          Type
          <input
            value={type}
            onChange={(e) => setType(e.target.value)}
            placeholder="e.g. tech_skill, soft_skill"
            className="mt-0.5 w-full rounded border border-gray-300 px-2 py-1 text-sm"
          />
        </label>
        <label className="text-xs text-gray-500">
          Level
          <select
            value={level}
            onChange={(e) => setLevel(e.target.value)}
            className="mt-0.5 w-full rounded border border-gray-300 px-2 py-1 text-sm"
          >
            <option value="">—</option>
            {LEVEL_OPTIONS.map((lvl) => (
              <option key={lvl} value={lvl}>
                {lvl}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-gray-500">
          Years experience
          <input
            value={yearsExperience}
            onChange={(e) => setYearsExperience(e.target.value)}
            placeholder="e.g. 5"
            className="mt-0.5 w-full rounded border border-gray-300 px-2 py-1 text-sm"
          />
        </label>
        <label className="text-xs text-gray-500">
          Last used
          <input
            value={lastUsed}
            onChange={(e) => setLastUsed(e.target.value)}
            placeholder="e.g. 2024"
            className="mt-0.5 w-full rounded border border-gray-300 px-2 py-1 text-sm"
          />
        </label>
        <label className="flex items-center gap-2 self-end text-xs text-gray-500">
          <input
            type="checkbox"
            checked={isMissing}
            onChange={(e) => setIsMissing(e.target.checked)}
            className="h-4 w-4"
          />
          Missing (gap)
        </label>
      </div>

      {extraRows.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-xs font-semibold uppercase text-gray-500">Other properties</div>
          {extraRows.map((row, i) => (
            <div key={i} className="flex gap-2">
              <input
                value={row.key}
                onChange={(e) =>
                  setExtraRows((rs) => rs.map((r, j) => (j === i ? { ...r, key: e.target.value } : r)))
                }
                placeholder="property"
                className="w-36 rounded border border-gray-300 px-2 py-1 text-sm"
              />
              <input
                value={row.value}
                onChange={(e) =>
                  setExtraRows((rs) => rs.map((r, j) => (j === i ? { ...r, value: e.target.value } : r)))
                }
                placeholder="value"
                className="flex-1 rounded border border-gray-300 px-2 py-1 text-sm"
              />
              <button
                type="button"
                onClick={() => setExtraRows((rs) => rs.filter((_, j) => j !== i))}
                className="rounded border px-2 py-1 text-sm text-gray-600"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setExtraRows((rs) => [...rs, { key: "", value: "" }])}
          className="rounded border px-3 py-1 text-sm text-gray-700"
        >
          + Add other property
        </button>
        <button type="submit" className="rounded bg-gray-800 px-3 py-1 text-sm text-white">
          Save
        </button>
        <button type="button" onClick={onDone} className="rounded border px-3 py-1 text-sm text-gray-600">
          Cancel
        </button>
      </div>
    </form>
  );
}
