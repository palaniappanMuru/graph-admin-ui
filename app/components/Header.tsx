import Link from "next/link";
import { GraphStats } from "@/lib/queries";

const LEGEND: { label: string; dotClassName: string }[] = [
  { label: "Skill", dotClassName: "bg-emerald-500" },
  { label: "Project", dotClassName: "bg-orange-500" },
  { label: "Job Role", dotClassName: "bg-violet-500" },
  { label: "Course", dotClassName: "bg-pink-500" },
];

export default function Header({
  connected,
  uri,
  stats,
}: {
  connected: boolean;
  uri: string;
  stats: GraphStats | null;
}) {
  return (
    <header className="sticky top-0 z-20 border-b border-gray-200 bg-white">
      <div className="flex items-center justify-between px-6 py-3">
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white" aria-hidden>
            ⌗
          </span>
          <span className="text-lg font-semibold">SkillGraph</span>
          <span className="rounded bg-gray-100 px-2 py-0.5 text-xs text-gray-500">
            {connected ? "Neo4j Connected" : "Neo4j Disconnected"}
          </span>
          <Link href="/manage" className="text-sm text-blue-600 hover:underline">
            Manage Reference Data →
          </Link>
        </div>
        <div className="flex items-center gap-2 text-sm text-gray-500">
          <span className={`h-2 w-2 rounded-full ${connected ? "bg-green-500" : "bg-red-500"}`} />
          {uri}
        </div>
      </div>
      <div className="flex items-center justify-between px-6 py-2 text-sm">
        <div className="flex items-center gap-4 text-gray-500">
          <span>Legend:</span>
          {LEGEND.map((item) => (
            <span key={item.label} className="flex items-center gap-1.5">
              <span className={`h-2.5 w-2.5 rounded-full ${item.dotClassName}`} />
              {item.label}
            </span>
          ))}
        </div>
        {stats && (
          <div className="text-gray-400">
            {stats.nodeTypeCount} node types · {stats.relationshipCount} relationships
          </div>
        )}
      </div>
    </header>
  );
}
