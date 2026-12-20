import Link from "next/link";
import { redirect } from "next/navigation";
import { currentMember, isAdmin } from "@/lib/members";
import { EXERCISES, GROUPS, WORKOUTS } from "@/lib/exercises";
import ExerciseFinder from "./finder";

export const dynamic = "force-dynamic";

export default async function Exercises() {
  const [member, admin] = await Promise.all([currentMember(), isAdmin()]);
  if (!member && !admin) redirect("/");
  const items = EXERCISES.map((e) => ({ slug: e.slug, name: e.name, group: e.group, workouts: e.workouts, benefits: e.benefits }));
  return (
    <main className="narrow">
      <p><Link href="/">← Back to my coach</Link></p>
      <h2>Exercise Directory</h2>
      <p>Every move in your Comeback Queen workouts: how to do it, why it helps, and easier or harder options so it fits your body today.</p>
      <ExerciseFinder items={items} groups={[...GROUPS]} workouts={WORKOUTS} />
    </main>
  );
}
