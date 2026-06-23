// Skill properties stay schema-less in Neo4j (any key/value is allowed), but the UI
// gives these well-known keys special treatment (dedicated columns, badge styling).
// Any other property on a Skill node still shows up as a plain extra field.
export const SKILL_CATEGORY_KEY = "category";
export const SKILL_TYPE_KEY = "type";
export const SKILL_LEVEL_KEY = "level";
export const SKILL_EXPERIENCE_KEY = "years_experience";
export const SKILL_LAST_USED_KEY = "last_used";

// Rendered as dedicated inputs/badges (not in the generic "Other properties" editor).
export const FIXED_SKILL_KEYS = [
  SKILL_CATEGORY_KEY,
  SKILL_TYPE_KEY,
  SKILL_LEVEL_KEY,
  SKILL_EXPERIENCE_KEY,
  SKILL_LAST_USED_KEY,
] as const;

// Internal bookkeeping keys: never shown in "Other properties", never freely editable as
// arbitrary text. is_missing gets its own dedicated toggle; deleted/created_at are only
// ever changed by the soft-delete/restore actions and the create action, respectively.
export const SKILL_IS_MISSING_KEY = "is_missing";
export const SKILL_DELETED_KEY = "deleted";
export const SKILL_CREATED_AT_KEY = "created_at";
export const SYSTEM_SKILL_KEYS = [SKILL_IS_MISSING_KEY, SKILL_DELETED_KEY, SKILL_CREATED_AT_KEY] as const;

// Ranked low -> high so sorting/badge color can use index rather than alphabetical order.
export const LEVEL_OPTIONS = ["Beginner", "Intermediate", "Advanced", "Expert"] as const;

export const LEVEL_BADGE_CLASSES: Record<string, string> = {
  Expert: "bg-emerald-100 text-emerald-800",
  Advanced: "bg-blue-100 text-blue-800",
  Intermediate: "bg-amber-100 text-amber-800",
  Beginner: "bg-gray-100 text-gray-700",
};

/** Embeddings (vector vectors stored for semantic search) must never be shown or edited here. */
export function isEmbeddingKey(key: string): boolean {
  return /embed/i.test(key);
}

/** Keys that must never appear in the free-form "Other properties" editor. */
export function isReservedSkillKey(key: string): boolean {
  return (
    key === "name" ||
    isEmbeddingKey(key) ||
    (FIXED_SKILL_KEYS as readonly string[]).includes(key) ||
    (SYSTEM_SKILL_KEYS as readonly string[]).includes(key)
  );
}

export function levelRank(level: string | undefined): number {
  if (!level) return -1;
  return LEVEL_OPTIONS.indexOf(level as (typeof LEVEL_OPTIONS)[number]);
}

export function isMissingFlag(value: string | undefined): boolean {
  return value === "yes";
}

export function isDeletedFlag(value: string | undefined): boolean {
  return value === "yes";
}

/** Sentinel select-option value meaning "this property is unset/blank on the skill". */
export const EMPTY_FILTER_VALUE = "__empty__";
