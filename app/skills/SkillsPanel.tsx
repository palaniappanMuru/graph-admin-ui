"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { Ref, SkillRow } from "@/lib/types";
import {
  EMPTY_FILTER_VALUE,
  LEVEL_BADGE_CLASSES,
  LEVEL_OPTIONS,
  SKILL_CATEGORY_KEY,
  SKILL_CREATED_AT_KEY,
  SKILL_DELETED_KEY,
  SKILL_EXPERIENCE_KEY,
  SKILL_LAST_USED_KEY,
  SKILL_LEVEL_KEY,
  SKILL_TYPE_KEY,
  isDeletedFlag,
  isMissingFlag,
  levelRank,
} from "@/lib/skillSchema";
import LinkPicker from "@/app/components/LinkPicker";
import { useToast } from "@/app/components/Toast";
import {
  createSkill,
  softDeleteSkill,
  restoreSkill,
  linkSkillToJobRole,
  delinkSkillFromJobRole,
  createJobRoleAndLinkToSkill,
  linkSkillToCourse,
  delinkSkillFromCourse,
  createCourseAndLinkToSkill,
} from "@/lib/actions";
import SkillEditForm from "./SkillEditForm";

type SortField = "name" | typeof SKILL_LEVEL_KEY | typeof SKILL_EXPERIENCE_KEY | typeof SKILL_LAST_USED_KEY | typeof SKILL_CREATED_AT_KEY;

function AddSkillForm() {
  const [state, formAction, isPending] = useActionState(createSkill, {});
  const showToast = useToast();
  const wasPending = useRef(false);
  useEffect(() => {
    if (wasPending.current && !isPending && state.error) showToast(state.error);
    wasPending.current = isPending;
  }, [isPending, state, showToast]);

  return (
    <form action={formAction} className="flex gap-2">
      <input
        name="name"
        placeholder="New skill name"
        required
        className="rounded border border-gray-300 px-2 py-1.5 text-sm"
      />
      <button type="submit" className="whitespace-nowrap rounded bg-blue-600 px-3 py-1.5 text-sm text-white">
        + Add Skill
      </button>
    </form>
  );
}

export default function SkillsPanel({
  skills,
  jobRoleOptions,
  courseOptions,
  selectedSkillId,
  onSelectSkill,
}: {
  skills: SkillRow[];
  jobRoleOptions: Ref[];
  courseOptions: Ref[];
  selectedSkillId: string | null;
  onSelectSkill: (skill: Ref | null) => void;
}) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [type, setType] = useState("All");
  const [level, setLevel] = useState("All");
  const [missingFilter, setMissingFilter] = useState<"All" | "Missing" | "NotMissing">("All");
  const [accomplishmentFilter, setAccomplishmentFilter] = useState<"All" | "With" | "Without">("All");
  const [statusFilter, setStatusFilter] = useState<"Active" | "Deleted" | "All">("Active");
  const [sortField, setSortField] = useState<SortField>(SKILL_CREATED_AT_KEY);
  const [sortDir, setSortDir] = useState<1 | -1>(-1);
  const [editingId, setEditingId] = useState<string | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>();
    skills.forEach((s) => {
      const v = s.props[SKILL_CATEGORY_KEY];
      if (v) set.add(v);
    });
    return Array.from(set).sort();
  }, [skills]);

  const types = useMemo(() => {
    const set = new Set<string>();
    skills.forEach((s) => {
      const v = s.props[SKILL_TYPE_KEY];
      if (v) set.add(v);
    });
    return Array.from(set).sort();
  }, [skills]);

  // Returns null for "this skill has no usable value for this sort field" so empty
  // values can be sunk to the bottom regardless of direction (see comparator below) —
  // otherwise, with most/all rows lacking a brand-new property like years_experience,
  // every comparison returns 0 and the stable sort silently keeps the prior order,
  // making the sort control look like it does nothing.
  function sortKey(skill: SkillRow, field: SortField): number | string | null {
    if (field === SKILL_LEVEL_KEY) {
      const rank = levelRank(skill.props[SKILL_LEVEL_KEY]);
      return rank === -1 ? null : rank;
    }
    const raw = skill.props[field];
    if (raw === undefined || raw === "") return field === "name" ? "" : null;
    const n = Number(raw);
    return Number.isNaN(n) ? raw : n;
  }

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    let rows = skills;
    if (statusFilter !== "All") {
      rows = rows.filter((s) =>
        statusFilter === "Deleted"
          ? isDeletedFlag(s.props[SKILL_DELETED_KEY])
          : !isDeletedFlag(s.props[SKILL_DELETED_KEY])
      );
    }
    if (q) {
      rows = rows.filter((s) => Object.values(s.props).some((v) => v.toLowerCase().includes(q)));
    }
    if (category !== "All") {
      rows = rows.filter((s) =>
        category === EMPTY_FILTER_VALUE
          ? !s.props[SKILL_CATEGORY_KEY]
          : s.props[SKILL_CATEGORY_KEY] === category
      );
    }
    if (type !== "All") {
      rows = rows.filter((s) =>
        type === EMPTY_FILTER_VALUE ? !s.props[SKILL_TYPE_KEY] : s.props[SKILL_TYPE_KEY] === type
      );
    }
    if (level !== "All") {
      rows = rows.filter((s) =>
        level === EMPTY_FILTER_VALUE ? !s.props[SKILL_LEVEL_KEY] : s.props[SKILL_LEVEL_KEY] === level
      );
    }
    if (missingFilter !== "All") {
      rows = rows.filter((s) =>
        missingFilter === "Missing"
          ? isMissingFlag(s.props.is_missing)
          : !isMissingFlag(s.props.is_missing)
      );
    }
    if (accomplishmentFilter !== "All") {
      rows = rows.filter((s) =>
        accomplishmentFilter === "With" ? s.hasAccomplishment : !s.hasAccomplishment
      );
    }
    return [...rows].sort((a, b) => {
      const av = sortKey(a, sortField);
      const bv = sortKey(b, sortField);
      if (av === null && bv === null) return 0;
      if (av === null) return 1;
      if (bv === null) return -1;
      if (typeof av === "number" && typeof bv === "number") return (av - bv) * sortDir;
      return String(av).localeCompare(String(bv)) * sortDir;
    });
  }, [
    skills,
    search,
    category,
    type,
    level,
    missingFilter,
    accomplishmentFilter,
    statusFilter,
    sortField,
    sortDir,
  ]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <span aria-hidden>⚡</span> Skills{" "}
          <span className="rounded bg-gray-100 px-2 py-0.5 text-sm font-normal text-gray-500">
            {visible.length} of {skills.length}
          </span>
        </h2>
        <AddSkillForm />
      </div>

      <div className="flex flex-wrap gap-2">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search skills..."
          className="flex-1 rounded border border-gray-300 px-3 py-1.5 text-sm"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded border border-gray-300 px-2 py-1.5 text-sm"
        >
          <option value="All">All Categories</option>
          <option value={EMPTY_FILTER_VALUE}>(Empty)</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={type}
          onChange={(e) => setType(e.target.value)}
          className="rounded border border-gray-300 px-2 py-1.5 text-sm"
        >
          <option value="All">All Types</option>
          <option value={EMPTY_FILTER_VALUE}>(Empty)</option>
          {types.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select
          value={level}
          onChange={(e) => setLevel(e.target.value)}
          className="rounded border border-gray-300 px-2 py-1.5 text-sm"
        >
          <option value="All">All Levels</option>
          <option value={EMPTY_FILTER_VALUE}>(Empty)</option>
          {LEVEL_OPTIONS.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
        <select
          value={missingFilter}
          onChange={(e) => setMissingFilter(e.target.value as typeof missingFilter)}
          className="rounded border border-gray-300 px-2 py-1.5 text-sm"
        >
          <option value="All">Missing: All</option>
          <option value="Missing">Missing only</option>
          <option value="NotMissing">Not missing</option>
        </select>
        <select
          value={accomplishmentFilter}
          onChange={(e) => setAccomplishmentFilter(e.target.value as typeof accomplishmentFilter)}
          className="rounded border border-gray-300 px-2 py-1.5 text-sm"
        >
          <option value="All">Accomplishment: All</option>
          <option value="With">With accomplishment</option>
          <option value="Without">Without accomplishment</option>
        </select>
        <select
          value={sortField}
          onChange={(e) => setSortField(e.target.value as SortField)}
          className="rounded border border-gray-300 px-2 py-1.5 text-sm"
        >
          <option value={SKILL_CREATED_AT_KEY}>Sort: Newest</option>
          <option value="name">Sort: Name</option>
          <option value={SKILL_LEVEL_KEY}>Sort: Level</option>
          <option value={SKILL_EXPERIENCE_KEY}>Sort: Experience</option>
          <option value={SKILL_LAST_USED_KEY}>Sort: Last Used</option>
        </select>
        <button
          type="button"
          onClick={() => setSortDir((d) => (d === 1 ? -1 : 1))}
          className="rounded border border-gray-300 px-2 py-1.5 text-sm"
          title="Toggle sort direction"
        >
          {sortDir === 1 ? "▲" : "▼"}
        </button>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
          className="rounded border border-gray-300 px-2 py-1.5 text-sm"
        >
          <option value="Active">Status: Active</option>
          <option value="Deleted">Status: Deleted</option>
          <option value="All">Status: All</option>
        </select>
      </div>

      <ul className="space-y-2">
        {visible.map((skill) => {
          const deleted = isDeletedFlag(skill.props[SKILL_DELETED_KEY]);
          const selected = selectedSkillId === skill.id;
          return (
            <li
              key={skill.id}
              className={`rounded border p-3 ${
                selected
                  ? "border-blue-400 ring-1 ring-blue-400"
                  : deleted
                    ? "border-gray-200 bg-gray-50 opacity-70"
                    : "border-gray-200"
              }`}
            >
              {editingId === skill.id ? (
                <SkillEditForm skill={skill} onDone={() => setEditingId(null)} />
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onSelectSkill(selected ? null : { id: skill.id, name: skill.props.name })
                        }
                        title={
                          selected
                            ? "Click to clear accomplishment filter"
                            : "Click to filter accomplishments by this skill"
                        }
                        className={`font-medium hover:underline ${selected ? "text-blue-700" : ""}`}
                      >
                        {skill.props.name}
                      </button>
                      {skill.props[SKILL_CATEGORY_KEY] && (
                        <span className="rounded bg-gray-100 px-2 py-0.5 text-xs text-gray-500">
                          {skill.props[SKILL_CATEGORY_KEY]}
                        </span>
                      )}
                      {skill.props[SKILL_TYPE_KEY] && (
                        <span className="rounded bg-indigo-50 px-2 py-0.5 text-xs text-indigo-600">
                          {skill.props[SKILL_TYPE_KEY]}
                        </span>
                      )}
                      {isMissingFlag(skill.props.is_missing) && (
                        <span className="rounded bg-red-50 px-2 py-0.5 text-xs text-red-600">Missing</span>
                      )}
                      {deleted && (
                        <span className="rounded bg-gray-200 px-2 py-0.5 text-xs text-gray-600">Deleted</span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-sm">
                      {skill.props[SKILL_LEVEL_KEY] && (
                        <span
                          className={`rounded px-2 py-0.5 text-xs font-medium ${
                            LEVEL_BADGE_CLASSES[skill.props[SKILL_LEVEL_KEY]] ?? "bg-gray-100 text-gray-700"
                          }`}
                        >
                          {skill.props[SKILL_LEVEL_KEY]}
                        </span>
                      )}
                      {skill.props[SKILL_EXPERIENCE_KEY] && (
                        <span className="text-gray-500">{skill.props[SKILL_EXPERIENCE_KEY]}y exp</span>
                      )}
                      {skill.props[SKILL_LAST_USED_KEY] && (
                        <span className="text-gray-500">Last: {skill.props[SKILL_LAST_USED_KEY]}</span>
                      )}
                      {!deleted && (
                        <button
                          onClick={() => setEditingId(skill.id)}
                          title="Edit"
                          className="text-gray-400 hover:text-gray-700"
                        >
                          ✎
                        </button>
                      )}
                    </div>
                  </div>

                  <LinkPicker
                    triggerLabel="Link Job Role"
                    chipClassName="bg-violet-100 text-violet-800 hover:bg-violet-200"
                    linked={skill.jobRoles}
                    options={jobRoleOptions}
                    parentId={skill.id}
                    parentIdField="skillId"
                    optionIdField="jobRoleId"
                    linkAction={linkSkillToJobRole}
                    delinkAction={delinkSkillFromJobRole}
                    createAndLinkAction={createJobRoleAndLinkToSkill}
                  />
                  <LinkPicker
                    triggerLabel="Link Course"
                    chipClassName="bg-pink-100 text-pink-800 hover:bg-pink-200"
                    linked={skill.courses}
                    options={courseOptions}
                    parentId={skill.id}
                    parentIdField="skillId"
                    optionIdField="courseId"
                    linkAction={linkSkillToCourse}
                    delinkAction={delinkSkillFromCourse}
                    createAndLinkAction={createCourseAndLinkToSkill}
                  />

                  <form action={deleted ? restoreSkill : softDeleteSkill}>
                    <input type="hidden" name="id" value={skill.id} />
                    <button
                      type="submit"
                      title={deleted ? "Restore this skill" : "Delete this skill"}
                      className={deleted ? "text-emerald-600 hover:text-emerald-800" : "text-gray-400 hover:text-red-600"}
                    >
                      {deleted ? "↩" : "🗑"}
                    </button>
                  </form>
                </div>
              )}
            </li>
          );
        })}
        {visible.length === 0 && <p className="text-sm text-gray-400">No skills match.</p>}
      </ul>
    </div>
  );
}
