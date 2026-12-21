import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { currentMember, isAdmin } from "@/lib/members";
import { EXERCISES, WORKOUTS } from "@/lib/exercises";

export const dynamic = "force-dynamic";

export default async function ExercisePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [member, admin] = await Promise.all([currentMember(), isAdmin()]);
  if (!member && !admin) redirect("/");
  const e = EXERCISES.find((x) => x.slug === slug);
  if (!e) notFound();
  return (
    <main className="narrow">
      <p><Link href={`/exercises?where=${e.place === "gym" ? "gym" : "home"}`}>← Exercise Directory{e.place === "gym" ? " (gym)" : ""}</Link></p>
      <h2>{e.name}</h2>
      <p className="note">{e.place === "gym" ? "🏋️ Gym · " : "🏡 Home or anywhere · "}{e.group} · You need: {e.equipment}</p>
      {e.workouts.length > 0 && <p className="note">In {e.workouts.map((n) => `Workout ${n} (${WORKOUTS[n]})`).join(", ")}</p>}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="exart" src={`/exercises/${e.slug}.svg`} alt={`${e.name}: start and finish positions`} />
      <div className="card">
        <h3>How to do it</h3>
        <ol className="steps">{e.how.map((s, i) => <li key={i}>{s}</li>)}</ol>
        <p><strong>Think:</strong> {e.cues}</p>
      </div>
      <div className="card">
        <h3>Why it helps</h3>
        <p>{e.benefits}</p>
      </div>
      <div className="card">
        <h3>Make it work for you</h3>
        <p><strong>Easier:</strong> {e.easier}</p>
        <p><strong>Harder:</strong> {e.harder}</p>
      </div>
      <div className="card warn">
        <h3>Watch for</h3>
        <p>{e.watch}</p>
        <p className="note">Stop if you feel sharp pain, dizziness or chest discomfort. Your coach can help you pick the right version.</p>
      </div>
    </main>
  );
}
