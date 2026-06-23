import Link from "next/link";
import { listCourses, listJobRoles, listProjects } from "@/lib/queries";
import {
  createCourse,
  renameCourse,
  softDeleteCourse,
  restoreCourse,
  createJobRole,
  renameJobRole,
  softDeleteJobRole,
  restoreJobRole,
  createProject,
  renameProject,
  softDeleteProject,
  restoreProject,
} from "@/lib/actions";
import ManageEntityList from "./ManageEntityList";

export const dynamic = "force-dynamic";

export default async function ManagePage() {
  const [courses, jobRoles, projects] = await Promise.all([
    listCourses(),
    listJobRoles(),
    listProjects(),
  ]);

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-6 py-6">
      <Link href="/" className="text-sm text-blue-600 hover:underline">
        ← Back to dashboard
      </Link>
      <h1 className="text-xl font-semibold">Manage Reference Data</h1>
      <p className="text-sm text-gray-500">
        Simple create / rename / soft-delete for Courses, Job Roles, and Projects. Skills have
        their own full editor on the dashboard.
      </p>

      <ManageEntityList
        label="Courses"
        items={courses}
        createAction={createCourse}
        renameAction={renameCourse}
        softDeleteAction={softDeleteCourse}
        restoreAction={restoreCourse}
      />
      <ManageEntityList
        label="Job Roles"
        items={jobRoles}
        createAction={createJobRole}
        renameAction={renameJobRole}
        softDeleteAction={softDeleteJobRole}
        restoreAction={restoreJobRole}
      />
      <ManageEntityList
        label="Projects"
        items={projects}
        createAction={createProject}
        renameAction={renameProject}
        softDeleteAction={softDeleteProject}
        restoreAction={restoreProject}
      />
    </div>
  );
}
