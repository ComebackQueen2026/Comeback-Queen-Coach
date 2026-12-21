import Link from "next/link";
import { redirect } from "next/navigation";
import { currentMember } from "@/lib/members";
import { getLogs, logDate } from "@/lib/workoutlog";
import ProgramText from "@/app/program/text";

export const dynamic = "force-dynamic";

/** Notes for Andrea below a line of '---' stay private. */
const forHer = (t: string) => t.split(/\n\s*---+\s*\n/)[0].trim();

export default async function MyWorkouts() {
  const member = await currentMember();
  if (!member) redirect("/");
  const logs = (await getLogs(member.id, true)) ?? [];
  return (
    <main className="narrow">
      <p><Link href="/">← Back to my coach</Link></p>
      <h2>My workouts with Andrea</h2>
      <p>Every session Andrea records for you is saved here, newest first, so you can repeat a workout on your own or see how far you’ve come. Look up any move in the <Link href="/exercises">Exercise Directory</Link>.</p>
      {logs.length === 0 && <p className="card">No workouts here yet. After your sessions with Andrea, they’ll appear here.</p>}
      {logs.map((l) => (
        <div key={l.id} className="card">
          <h3>{logDate(l.session_date)}{l.title ? ` · ${l.title}` : ""}</h3>
          <ProgramText text={forHer(l.content)} />
        </div>
      ))}
    </main>
  );
}
