import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { currentMember, isAdmin } from "@/lib/members";
import { EXERCISES, WORKOUTS } from "@/lib/exercises";
import { canSee, clipUrl, getVideos } from "@/lib/exvideos";

export const dynamic = "force-dynamic";

export default async function ExercisePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [member, admin] = await Promise.all([currentMember(), isAdmin()]);
  if (!member && !admin) redirect("/");
  const vids = await getVideos();
  const see = canSee(vids, admin);
  const video = see ? await clipUrl(vids.clips[slug]) : null;
  const hiddenNote = admin && !vids.live && <p className="card warn">🙈 Only you can see this {video ? "video" : "move"}. Members see it once you turn videos on in <Link href="/admin/videos">Admin</Link>.</p>;
  const clip = video && <video className="exart exvideo" src={video} autoPlay loop muted playsInline controls={false} aria-label="Andrea demonstrating the move" />;
  const e = EXERCISES.find((x) => x.slug === slug);
  if (!e) {
    const m = see ? vids.moves.find((x) => x.slug === slug) : undefined;
    if (!m) notFound();
    const steps = m.how.split(/\n+/).map((l) => l.trim()).filter(Boolean);
    return (
      <main className="narrow">
        <p><Link href={`/exercises?where=${m.place}`}>← Exercise Directory{m.place === "gym" ? " (gym)" : ""}</Link></p>
        <h2>{m.name}</h2>
        <p className="note">{m.place === "gym" ? "🏋️ Gym · " : "🏡 Home or anywhere · "}{m.group}</p>
        {hiddenNote}
        {clip || <p className="card note">Andrea’s video for this move is coming soon.</p>}
        {steps.length > 0 && <div className="card"><h3>How to do it</h3><ol className="steps">{steps.map((l, i) => <li key={i}>{l}</li>)}</ol></div>}
        <div className="card warn">
          <h3>Watch for</h3>
          <p className="note">Stop if you feel sharp pain, dizziness or chest discomfort. Your coach can help you pick the right version.</p>
        </div>
      </main>
    );
  }
  return (
    <main className="narrow">
      <p><Link href={`/exercises?where=${e.place === "gym" ? "gym" : "home"}`}>← Exercise Directory{e.place === "gym" ? " (gym)" : ""}</Link></p>
      <h2>{e.name}</h2>
      <p className="note">{e.place === "gym" ? "🏋️ Gym · " : "🏡 Home or anywhere · "}{e.group} · You need: {e.equipment}</p>
      {e.workouts.length > 0 && <p className="note">In {e.workouts.map((n) => `Workout ${n} (${WORKOUTS[n]})`).join(", ")}</p>}
      {video && hiddenNote}
      {clip || <>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="exart" src={`/exercises/${e.slug}.svg`} alt={`${e.name}: start and finish positions`} />
      </>}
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
