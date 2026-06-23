export interface Ref {
  id: string;
  name: string;
}

export interface SkillRow {
  id: string;
  props: Record<string, string>;
  jobRoles: Ref[];
  courses: Ref[];
  hasAccomplishment: boolean;
}

export interface AccomplishmentRow {
  id: string;
  text: string;
  tags: string[];
  skills: Ref[];
  projects: Ref[];
}

/** Simple soft-delete-aware reference entity (Course / Job Role / Project) for /manage. */
export interface ManagedEntity {
  id: string;
  name: string;
  deleted: boolean;
}
