"use client";

import { useState } from "react";
import { AccomplishmentRow, Ref, SkillRow } from "@/lib/types";
import AccomplishmentsPanel from "@/app/accomplishments/AccomplishmentsPanel";
import SkillsPanel from "@/app/skills/SkillsPanel";

/**
 * Owns the "selected skill" filter shared between the two panels: SkillsPanel reports
 * which skill (if any) is selected/deselected, AccomplishmentsPanel filters its list to
 * that skill's accomplishments. Lives here (not in the server-rendered page) since both
 * panels are independent client components that otherwise have no shared state.
 */
export default function DashboardClient({
  skills,
  jobRoleOptions,
  courseOptions,
  skillOptions,
  projectOptions,
  accomplishments,
}: {
  skills: SkillRow[];
  jobRoleOptions: Ref[];
  courseOptions: Ref[];
  skillOptions: Ref[];
  projectOptions: Ref[];
  accomplishments: AccomplishmentRow[];
}) {
  const [selectedSkill, setSelectedSkill] = useState<Ref | null>(null);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <AccomplishmentsPanel
        accomplishments={accomplishments}
        skillOptions={skillOptions}
        projectOptions={projectOptions}
        filterBySkill={selectedSkill}
        onClearSkillFilter={() => setSelectedSkill(null)}
      />
      <SkillsPanel
        skills={skills}
        jobRoleOptions={jobRoleOptions}
        courseOptions={courseOptions}
        selectedSkillId={selectedSkill?.id ?? null}
        onSelectSkill={setSelectedSkill}
      />
    </div>
  );
}
