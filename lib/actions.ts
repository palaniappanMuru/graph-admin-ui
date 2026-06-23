"use server";

import { revalidatePath } from "next/cache";
import { runQuery, runRead } from "./neo4j";
import { isEmbeddingKey } from "./skillSchema";

export interface FormState {
  error?: string;
}

function str(formData: FormData, key: string): string {
  const v = formData.get(key);
  if (typeof v !== "string" || v.trim() === "") {
    throw new Error(`Missing required field: ${key}`);
  }
  return v;
}

function optStr(formData: FormData, key: string): string | null {
  const v = formData.get(key);
  return typeof v === "string" && v.trim() !== "" ? v : null;
}

async function isSkillNameTaken(name: string, excludeId?: string): Promise<boolean> {
  const rows = await runRead<{ c: number }>(
    `MATCH (s:Skill)
     WHERE toLower(trim(s.name)) = toLower(trim($name)) ${excludeId ? "AND elementId(s) <> $excludeId" : ""}
     RETURN count(s) AS c`,
    excludeId ? { name, excludeId } : { name }
  );
  return (rows[0]?.c ?? 0) > 0;
}

// ---- Skills ----

export async function createSkill(_prevState: FormState, formData: FormData): Promise<FormState> {
  const name = str(formData, "name");
  if (await isSkillNameTaken(name)) {
    return { error: `A skill named "${name}" already exists.` };
  }
  await runQuery(
    `CREATE (s:Skill {name: $name, is_missing: "no", deleted: "no", created_at: $createdAt})`,
    { name, createdAt: String(Date.now()) }
  );
  revalidatePath("/");
  return {};
}

/**
 * Updates only the given keys (SET +=) and removes only the given keys, rather than
 * replacing the whole node (SET =). This guarantees embedding/vector properties (which
 * the UI never reads or sends) are never touched, even if present on the node. Also
 * re-validates name uniqueness if the name is being changed.
 */
export async function updateSkillProperties(_prevState: FormState, formData: FormData): Promise<FormState> {
  const id = str(formData, "id");
  const setProps = JSON.parse(str(formData, "setPropsJson")) as Record<string, string>;
  const removeKeysRaw = JSON.parse(str(formData, "removeKeysJson")) as string[];

  if (setProps.name && (await isSkillNameTaken(setProps.name, id))) {
    return { error: `A skill named "${setProps.name}" already exists.` };
  }

  const safeSetProps = Object.fromEntries(
    Object.entries(setProps).filter(([key]) => !isEmbeddingKey(key))
  );
  const safeRemoveKeys = removeKeysRaw.filter((key) => !isEmbeddingKey(key));

  await runQuery(
    `MATCH (s:Skill) WHERE elementId(s) = $id
     SET s += $setProps
     WITH s
     FOREACH (k IN $removeKeys | REMOVE s[k])`,
    { id, setProps: safeSetProps, removeKeys: safeRemoveKeys }
  );
  revalidatePath("/");
  return {};
}

export async function softDeleteSkill(formData: FormData): Promise<void> {
  const id = str(formData, "id");
  await runQuery(`MATCH (s:Skill) WHERE elementId(s) = $id SET s.deleted = "yes"`, { id });
  revalidatePath("/");
}

export async function restoreSkill(formData: FormData): Promise<void> {
  const id = str(formData, "id");
  await runQuery(`MATCH (s:Skill) WHERE elementId(s) = $id SET s.deleted = "no"`, { id });
  revalidatePath("/");
}

export async function linkSkillToJobRole(formData: FormData): Promise<void> {
  const skillId = str(formData, "skillId");
  const jobRoleId = str(formData, "jobRoleId");
  await runQuery(
    `MATCH (s:Skill), (jr:JobRole) WHERE elementId(s) = $skillId AND elementId(jr) = $jobRoleId
     MERGE (jr)-[:REQUIRED]->(s)`,
    { skillId, jobRoleId }
  );
  revalidatePath("/");
}

export async function delinkSkillFromJobRole(formData: FormData): Promise<void> {
  const skillId = str(formData, "skillId");
  const jobRoleId = str(formData, "jobRoleId");
  await runQuery(
    `MATCH (jr:JobRole)-[r:REQUIRED]->(s:Skill)
     WHERE elementId(s) = $skillId AND elementId(jr) = $jobRoleId
     DELETE r`,
    { skillId, jobRoleId }
  );
  revalidatePath("/");
}

export async function createJobRoleAndLinkToSkill(
  _prevState: FormState,
  formData: FormData
): Promise<FormState> {
  const skillId = str(formData, "skillId");
  const name = str(formData, "name");
  await runQuery(
    `MATCH (s:Skill) WHERE elementId(s) = $skillId
     CREATE (jr:JobRole {name: $name, name_key: toLower(trim($name)), deleted: "no"})
     MERGE (jr)-[:REQUIRED]->(s)`,
    { skillId, name }
  );
  revalidatePath("/");
  return {};
}

export async function linkSkillToCourse(formData: FormData): Promise<void> {
  const skillId = str(formData, "skillId");
  const courseId = str(formData, "courseId");
  await runQuery(
    `MATCH (s:Skill), (c:Course) WHERE elementId(s) = $skillId AND elementId(c) = $courseId
     MERGE (s)-[:LEARNED_IN]->(c)`,
    { skillId, courseId }
  );
  revalidatePath("/");
}

export async function delinkSkillFromCourse(formData: FormData): Promise<void> {
  const skillId = str(formData, "skillId");
  const courseId = str(formData, "courseId");
  await runQuery(
    `MATCH (s:Skill)-[r:LEARNED_IN]->(c:Course)
     WHERE elementId(s) = $skillId AND elementId(c) = $courseId
     DELETE r`,
    { skillId, courseId }
  );
  revalidatePath("/");
}

export async function createCourseAndLinkToSkill(
  _prevState: FormState,
  formData: FormData
): Promise<FormState> {
  const skillId = str(formData, "skillId");
  const name = str(formData, "name");
  await runQuery(
    `MATCH (s:Skill) WHERE elementId(s) = $skillId
     CREATE (c:Course {name: $name, deleted: "no"})
     MERGE (s)-[:LEARNED_IN]->(c)`,
    { skillId, name }
  );
  revalidatePath("/");
  return {};
}

// ---- Accomplishments ----

export async function createAccomplishment(_prevState: FormState, formData: FormData): Promise<FormState> {
  const text = str(formData, "text");
  const rows = await runQuery<{ id: string }>(
    `MATCH (c:Candidate)
     WITH c LIMIT 1
     CREATE (a:Accomplishment {text: $text, tags: []})
     MERGE (c)-[:ACHIEVED]->(a)
     RETURN elementId(a) AS id`,
    { text }
  );
  if (rows.length === 0) {
    return {
      error:
        "No Candidate node found in Neo4j. Create one first (e.g. via the resume_agent pipeline or directly in Neo4j Browser) before adding accomplishments.",
    };
  }
  revalidatePath("/");
  return {};
}

export async function updateAccomplishmentText(formData: FormData): Promise<void> {
  const id = str(formData, "id");
  const text = str(formData, "text");
  await runQuery(`MATCH (a:Accomplishment) WHERE elementId(a) = $id SET a.text = $text`, { id, text });
  revalidatePath("/");
}

export async function updateAccomplishmentTags(formData: FormData): Promise<void> {
  const id = str(formData, "id");
  const tags = JSON.parse(str(formData, "tagsJson")) as string[];
  await runQuery(`MATCH (a:Accomplishment) WHERE elementId(a) = $id SET a.tags = $tags`, { id, tags });
  revalidatePath("/");
}

export async function deleteAccomplishment(formData: FormData): Promise<void> {
  const id = str(formData, "id");
  await runQuery(`MATCH (a:Accomplishment) WHERE elementId(a) = $id DETACH DELETE a`, { id });
  revalidatePath("/");
}

export async function linkAccomplishmentToSkill(formData: FormData): Promise<void> {
  const accId = str(formData, "accId");
  const skillId = str(formData, "skillId");
  await runQuery(
    `MATCH (a:Accomplishment), (s:Skill) WHERE elementId(a) = $accId AND elementId(s) = $skillId
     MERGE (a)-[:USING]->(s)`,
    { accId, skillId }
  );
  revalidatePath("/");
}

export async function delinkAccomplishmentFromSkill(formData: FormData): Promise<void> {
  const accId = str(formData, "accId");
  const skillId = str(formData, "skillId");
  await runQuery(
    `MATCH (a:Accomplishment)-[r:USING]->(s:Skill)
     WHERE elementId(a) = $accId AND elementId(s) = $skillId
     DELETE r`,
    { accId, skillId }
  );
  revalidatePath("/");
}

export async function createSkillAndLinkToAccomplishment(
  _prevState: FormState,
  formData: FormData
): Promise<FormState> {
  const accId = str(formData, "accId");
  const name = str(formData, "name");
  if (await isSkillNameTaken(name)) {
    return { error: `A skill named "${name}" already exists.` };
  }
  await runQuery(
    `MATCH (a:Accomplishment) WHERE elementId(a) = $accId
     CREATE (s:Skill {name: $name, is_missing: "no", deleted: "no", created_at: $createdAt})
     MERGE (a)-[:USING]->(s)`,
    { accId, name, createdAt: String(Date.now()) }
  );
  revalidatePath("/");
  return {};
}

export async function linkAccomplishmentToProject(formData: FormData): Promise<void> {
  const accId = str(formData, "accId");
  const projectId = str(formData, "projectId");
  await runQuery(
    `MATCH (a:Accomplishment), (p:Project) WHERE elementId(a) = $accId AND elementId(p) = $projectId
     MERGE (a)-[:GAINED_IN]->(p)`,
    { accId, projectId }
  );
  revalidatePath("/");
}

export async function delinkAccomplishmentFromProject(formData: FormData): Promise<void> {
  const accId = str(formData, "accId");
  const projectId = str(formData, "projectId");
  await runQuery(
    `MATCH (a:Accomplishment)-[r:GAINED_IN]->(p:Project)
     WHERE elementId(a) = $accId AND elementId(p) = $projectId
     DELETE r`,
    { accId, projectId }
  );
  revalidatePath("/");
}

export async function createProjectAndLinkToAccomplishment(
  _prevState: FormState,
  formData: FormData
): Promise<FormState> {
  const accId = str(formData, "accId");
  const name = str(formData, "name");
  await runQuery(
    `MATCH (a:Accomplishment) WHERE elementId(a) = $accId
     CREATE (p:Project {name: $name, deleted: "no"})
     MERGE (a)-[:GAINED_IN]->(p)`,
    { accId, name }
  );
  revalidatePath("/");
  return {};
}

// ---- /manage: simple soft-delete-aware CRUD for Course / Job Role / Project ----

export async function createCourse(_prevState: FormState, formData: FormData): Promise<FormState> {
  const name = str(formData, "name");
  await runQuery(`CREATE (c:Course {name: $name, deleted: "no"})`, { name });
  revalidatePath("/manage");
  return {};
}

export async function renameCourse(_prevState: FormState, formData: FormData): Promise<FormState> {
  const id = str(formData, "id");
  const name = str(formData, "name");
  await runQuery(`MATCH (c:Course) WHERE elementId(c) = $id SET c.name = $name`, { id, name });
  revalidatePath("/manage");
  return {};
}

export async function softDeleteCourse(formData: FormData): Promise<void> {
  const id = str(formData, "id");
  await runQuery(`MATCH (c:Course) WHERE elementId(c) = $id SET c.deleted = "yes"`, { id });
  revalidatePath("/manage");
}

export async function restoreCourse(formData: FormData): Promise<void> {
  const id = str(formData, "id");
  await runQuery(`MATCH (c:Course) WHERE elementId(c) = $id SET c.deleted = "no"`, { id });
  revalidatePath("/manage");
}

export async function createJobRole(_prevState: FormState, formData: FormData): Promise<FormState> {
  const name = str(formData, "name");
  await runQuery(`CREATE (jr:JobRole {name: $name, name_key: toLower(trim($name)), deleted: "no"})`, {
    name,
  });
  revalidatePath("/manage");
  return {};
}

export async function renameJobRole(_prevState: FormState, formData: FormData): Promise<FormState> {
  const id = str(formData, "id");
  const name = str(formData, "name");
  await runQuery(
    `MATCH (jr:JobRole) WHERE elementId(jr) = $id SET jr.name = $name, jr.name_key = toLower(trim($name))`,
    { id, name }
  );
  revalidatePath("/manage");
  return {};
}

export async function softDeleteJobRole(formData: FormData): Promise<void> {
  const id = str(formData, "id");
  await runQuery(`MATCH (jr:JobRole) WHERE elementId(jr) = $id SET jr.deleted = "yes"`, { id });
  revalidatePath("/manage");
}

export async function restoreJobRole(formData: FormData): Promise<void> {
  const id = str(formData, "id");
  await runQuery(`MATCH (jr:JobRole) WHERE elementId(jr) = $id SET jr.deleted = "no"`, { id });
  revalidatePath("/manage");
}

export async function createProject(_prevState: FormState, formData: FormData): Promise<FormState> {
  const name = str(formData, "name");
  const description = optStr(formData, "description");
  await runQuery(`CREATE (p:Project {name: $name, description: $description, deleted: "no"})`, {
    name,
    description,
  });
  revalidatePath("/manage");
  return {};
}

export async function renameProject(_prevState: FormState, formData: FormData): Promise<FormState> {
  const id = str(formData, "id");
  const name = str(formData, "name");
  await runQuery(`MATCH (p:Project) WHERE elementId(p) = $id SET p.name = $name`, { id, name });
  revalidatePath("/manage");
  return {};
}

export async function softDeleteProject(formData: FormData): Promise<void> {
  const id = str(formData, "id");
  await runQuery(`MATCH (p:Project) WHERE elementId(p) = $id SET p.deleted = "yes"`, { id });
  revalidatePath("/manage");
}

export async function restoreProject(formData: FormData): Promise<void> {
  const id = str(formData, "id");
  await runQuery(`MATCH (p:Project) WHERE elementId(p) = $id SET p.deleted = "no"`, { id });
  revalidatePath("/manage");
}
