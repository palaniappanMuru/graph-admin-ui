import { runRead } from "./neo4j";
import { isEmbeddingKey } from "./skillSchema";
import { AccomplishmentRow, ManagedEntity, Ref, SkillRow } from "./types";

function cleanRefs(raw: { id: string | null; name: string | null }[]): Ref[] {
  return raw.filter((r): r is Ref => r.id !== null && r.name !== null);
}

// Embedding/vector properties are never sent to the browser at all, regardless of UI state.
function stripEmbeddings(props: Record<string, unknown>): Record<string, string> {
  const cleaned: Record<string, string> = {};
  for (const [key, value] of Object.entries(props)) {
    if (isEmbeddingKey(key)) continue;
    cleaned[key] = String(value);
  }
  return cleaned;
}

export async function listSkillsTable(): Promise<SkillRow[]> {
  const rows = await runRead<{
    id: string;
    props: Record<string, unknown>;
    jobRoles: { id: string | null; name: string | null }[];
    courses: { id: string | null; name: string | null }[];
    accomplishmentCount: { toNumber(): number } | number;
  }>(
    `MATCH (s:Skill)
     OPTIONAL MATCH (jr:JobRole)-[:REQUIRED]->(s)
     OPTIONAL MATCH (s)-[:LEARNED_IN]->(c:Course)
     OPTIONAL MATCH (a:Accomplishment)-[:USING]->(s)
     RETURN elementId(s) AS id, properties(s) AS props,
            collect(DISTINCT {id: elementId(jr), name: jr.name}) AS jobRoles,
            collect(DISTINCT {id: elementId(c), name: c.name}) AS courses,
            count(DISTINCT a) AS accomplishmentCount
     ORDER BY props.name`
  );
  return rows.map((r) => ({
    id: r.id,
    props: stripEmbeddings(r.props),
    jobRoles: cleanRefs(r.jobRoles),
    courses: cleanRefs(r.courses),
    hasAccomplishment:
      (typeof r.accomplishmentCount === "number"
        ? r.accomplishmentCount
        : r.accomplishmentCount.toNumber()) > 0,
  }));
}

export interface GraphStats {
  nodeTypeCount: number;
  relationshipCount: number;
}

export async function listGraphStats(): Promise<GraphStats> {
  const rows = await runRead<{ relCount: { toNumber(): number } | number }>(
    `MATCH ()-[r]->() RETURN count(r) AS relCount`
  );
  const raw = rows[0]?.relCount ?? 0;
  const relationshipCount = typeof raw === "number" ? raw : raw.toNumber();
  // Node types shown are fixed to what the legend displays (Skill/Project/JobRole/Course).
  return { nodeTypeCount: 4, relationshipCount };
}

// "For picker" lists are used to link against from Skills/Accomplishments — soft-deleted
// entities are excluded since linking to a deleted entity wouldn't make sense.
export async function listJobRolesForPicker(): Promise<Ref[]> {
  return runRead<Ref>(
    `MATCH (jr:JobRole) WHERE coalesce(jr.deleted, "no") <> "yes"
     RETURN elementId(jr) AS id, jr.name AS name ORDER BY jr.name`
  );
}

export async function listCoursesForPicker(): Promise<Ref[]> {
  return runRead<Ref>(
    `MATCH (c:Course) WHERE coalesce(c.deleted, "no") <> "yes"
     RETURN elementId(c) AS id, c.name AS name ORDER BY c.name`
  );
}

export async function listSkillsForPicker(): Promise<Ref[]> {
  return runRead<Ref>(
    `MATCH (s:Skill) WHERE coalesce(s.deleted, "no") <> "yes"
     RETURN elementId(s) AS id, s.name AS name ORDER BY s.name`
  );
}

export async function listProjectsForPicker(): Promise<Ref[]> {
  return runRead<Ref>(
    `MATCH (p:Project) WHERE coalesce(p.deleted, "no") <> "yes"
     RETURN elementId(p) AS id, p.name AS name ORDER BY p.name`
  );
}

export async function listAccomplishments(): Promise<AccomplishmentRow[]> {
  const rows = await runRead<{
    id: string;
    text: string | null;
    tags: string[] | null;
    skills: { id: string | null; name: string | null }[];
    projects: { id: string | null; name: string | null }[];
  }>(
    `MATCH (a:Accomplishment)
     OPTIONAL MATCH (a)-[:USING]->(s:Skill)
     OPTIONAL MATCH (a)-[:GAINED_IN]->(p:Project)
     RETURN elementId(a) AS id, coalesce(a.text, a.description) AS text, a.tags AS tags,
            collect(DISTINCT {id: elementId(s), name: s.name}) AS skills,
            collect(DISTINCT {id: elementId(p), name: p.name}) AS projects
     ORDER BY text`
  );
  return rows.map((r) => ({
    id: r.id,
    // Accomplishment nodes created outside this UI (e.g. directly in Neo4j) may have no
    // text property at all; fall back to "" so the UI never crashes on null.
    text: r.text ?? "",
    tags: r.tags ?? [],
    skills: cleanRefs(r.skills),
    projects: cleanRefs(r.projects),
  }));
}

// ---- Simple reference-data lists for the /manage page (soft-delete aware) ----

export async function listCourses(): Promise<ManagedEntity[]> {
  return runRead<ManagedEntity>(
    `MATCH (c:Course)
     RETURN elementId(c) AS id, c.name AS name, coalesce(c.deleted, "no") = "yes" AS deleted
     ORDER BY name`
  );
}

export async function listJobRoles(): Promise<ManagedEntity[]> {
  return runRead<ManagedEntity>(
    `MATCH (jr:JobRole)
     RETURN elementId(jr) AS id, jr.name AS name, coalesce(jr.deleted, "no") = "yes" AS deleted
     ORDER BY name`
  );
}

export async function listProjects(): Promise<ManagedEntity[]> {
  return runRead<ManagedEntity>(
    `MATCH (p:Project)
     RETURN elementId(p) AS id, p.name AS name, coalesce(p.deleted, "no") = "yes" AS deleted
     ORDER BY name`
  );
}
