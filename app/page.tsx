import {
  listSkillsTable,
  listJobRolesForPicker,
  listCoursesForPicker,
  listSkillsForPicker,
  listProjectsForPicker,
  listAccomplishments,
  listGraphStats,
  GraphStats,
} from "@/lib/queries";
import { SkillRow, AccomplishmentRow, Ref } from "@/lib/types";
import Header from "@/app/components/Header";
import DashboardClient from "@/app/DashboardClient";

export const dynamic = "force-dynamic";

interface DashboardData {
  skills: SkillRow[];
  jobRoleOptions: Ref[];
  courseOptions: Ref[];
  skillOptions: Ref[];
  projectOptions: Ref[];
  accomplishments: AccomplishmentRow[];
  stats: GraphStats;
}

export default async function DashboardPage() {
  const uri = process.env.NEO4J_URI ?? "bolt://localhost:7687";
  let data: DashboardData | null = null;
  let error: string | null = null;

  try {
    const [skills, jobRoleOptions, courseOptions, skillOptions, projectOptions, accomplishments, stats] =
      await Promise.all([
        listSkillsTable(),
        listJobRolesForPicker(),
        listCoursesForPicker(),
        listSkillsForPicker(),
        listProjectsForPicker(),
        listAccomplishments(),
        listGraphStats(),
      ]);
    data = { skills, jobRoleOptions, courseOptions, skillOptions, projectOptions, accomplishments, stats };
  } catch (e) {
    error = e instanceof Error ? e.message : "Failed to connect to Neo4j.";
  }

  return (
    <div>
      <Header connected={data !== null} uri={uri} stats={data?.stats ?? null} />
      <main className="mx-auto max-w-7xl px-6 py-6">
        {error ? (
          <div className="rounded border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            Could not load graph data: {error}
          </div>
        ) : (
          <DashboardClient
            skills={data!.skills}
            jobRoleOptions={data!.jobRoleOptions}
            courseOptions={data!.courseOptions}
            skillOptions={data!.skillOptions}
            projectOptions={data!.projectOptions}
            accomplishments={data!.accomplishments}
          />
        )}
      </main>
    </div>
  );
}
