import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/members";
import { supabaseUrl } from "@/lib/supabase/url";
import { EXERCISES } from "@/lib/exercises";
import { SECTIONS, getVideos } from "@/lib/exvideos";
import ConfirmButton from "../confirm";
import ClipUploader from "./uploader";
import { addMove, deleteMove, editMove, removeClip, setLive } from "./actions";

export const dynamic = "force-dynamic";

const DONE: Record<string, string> = {
  added: "✅ Move added. Now add its clip below.",
  saved: "✅ Saved.",
  deleted: "Deleted.",
  removed: "Clip removed. The drawing shows again.",
  missing: "Please give the move a name and pick its section.",
  live: "✅ Videos are ON. Members can see your clips and new moves now.",
  hidden: "🙈 Videos are hidden again. Members see the drawings only.",
};

type Row = { slug: string; name: string; group: string; place: "home" | "gym"; how?: string; mine: boolean };

export default async function Videos({ searchParams }: { searchParams: Promise<{ s?: string; todo?: string; done?: string }> }) {
  if (!(await isAdmin())) redirect("/");
  const { s: sec, todo, done } = await searchParams;
  const v = await getVideos();
  const rows: Row[] = [
    ...EXERCISES.map((e) => ({ slug: e.slug, name: e.name, group: e.group, place: (e.place === "gym" ? "gym" : "home") as Row["place"], mine: false })),
    ...v.moves.map((m) => ({ ...m, mine: true })),
  ];
  const section = SECTIONS.find((x) => x === sec) ?? SECTIONS[0];
  const filmed = (r: Row) => !!v.clips[r.slug];
  const here = rows.filter((r) => r.group === section && (todo !== "1" || !filmed(r))).sort((a, b) => a.name.localeCompare(b.name));
  const total = rows.filter(filmed).length;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  const qs = (s: string, t?: string) => `/admin/videos?s=${encodeURIComponent(s)}${t ? "&todo=1" : ""}`;

  return (
    <main className="narrow">
      <p><Link href="/admin">← Admin</Link> · <Link href="/exercises">See the directory</Link></p>
      <h2>🎬 Exercise videos</h2>
      {done && DONE[done] && <p className="card" role="status">{DONE[done]}</p>}

      <div className={`card${v.live ? "" : " warn"}`}>
        <h3>{v.live ? "✅ Members can see your videos" : "🙈 Hidden from members"}</h3>
        <p>{v.live
          ? "Members see your clip on every move you’ve filmed, plus the new moves you added. Moves with no clip still show the drawing."
          : "Only you can see your clips and new moves. Members still see the drawings. Add clips whenever you like, then turn it on when you’re ready."}</p>
        <p className="note">{total} of {rows.length} moves filmed.</p>
        <form action={setLive}>
          <input type="hidden" name="live" value={String(!v.live)} />
          {v.live
            ? <ConfirmButton label="Hide videos from members" question="Hide your videos and new moves from members again?" />
            : <ConfirmButton className="go" label="Show videos to members" question="Turn on your videos for every member now?" />}
        </form>
      </div>

      <div className="card">
        <h3>How to film a clip</h3>
        <ul>
          <li>📱 Hold your phone tall.</li>
          <li>🧍‍♀️ Whole body in the picture.</li>
          <li>⏱️ About 10 seconds: 2 or 3 slow reps.</li>
          <li>💡 Same spot, good light. No sound needed.</li>
        </ul>
        <p className="note">The app makes each clip smaller for you before it uploads.</p>
      </div>

      <details className="card" id="add" open={done === "missing"}>
        <summary><strong>➕ Add a new move</strong></summary>
        <form action={addMove}>
          <label htmlFor="name">Name</label>
          <input id="name" name="name" required maxLength={80} placeholder="e.g. Squat to overhead press" />
          <label htmlFor="group">Section</label>
          <select id="group" name="group" defaultValue={section}>{SECTIONS.map((g) => <option key={g}>{g}</option>)}</select>
          <label htmlFor="place">Where</label>
          <select id="place" name="place"><option value="home">🏡 Home or anywhere</option><option value="gym">🏋️ Gym</option></select>
          <label htmlFor="how">How to do it (optional, a few short lines)</label>
          <textarea id="how" name="how" rows={4} maxLength={1500} placeholder={"Feet hip width.\nSquat down.\nStand and press the weights overhead."} />
          <button className="go">Add this move</button>
        </form>
      </details>

      <nav className="tabs" aria-label="Sections" style={{ flexWrap: "wrap" }}>
        {SECTIONS.map((g) => {
          const all = rows.filter((r) => r.group === g);
          return <Link key={g} href={qs(g, todo)} className={g === section ? "on" : ""} aria-current={g === section ? "page" : undefined}>{g} ({all.filter(filmed).length}/{all.length})</Link>;
        })}
      </nav>
      <p>{todo === "1" ? <Link href={qs(section)}>Show all moves</Link> : <Link href={qs(section, "1")}>Show only moves not filmed yet</Link>}</p>

      {here.length === 0 && <p className="note">{todo === "1" ? "Everything here is filmed! 🎉" : "No moves here yet. Add one above."}</p>}
      {here.map((r) => (
        <div key={r.slug} className="card" id={`m-${r.slug}`}>
          <h3>{filmed(r) ? "✅" : "⬜"} {r.name}</h3>
          <p className="note">{r.place === "gym" ? "🏋️ Gym" : "🏡 Home or anywhere"}{r.mine ? " · Your new move" : ""} · <Link href={`/exercises/${r.slug}`}>Preview</Link></p>
          <div className="row">
            <ClipUploader slug={r.slug} url={supabaseUrl()} anon={anon} has={filmed(r)} />
            {filmed(r) && (
              <form action={removeClip}><input type="hidden" name="slug" value={r.slug} />
                <ConfirmButton className="ghost small" label="Remove clip" question={`Remove the clip for ${r.name}?`} /></form>
            )}
          </div>
          {r.mine && (
            <details>
              <summary className="note">Change name, section or how-to</summary>
              <form action={editMove}>
                <input type="hidden" name="slug" value={r.slug} />
                <label>Name<input name="name" defaultValue={r.name} maxLength={80} /></label>
                <label>Section<select name="group" defaultValue={r.group}>{SECTIONS.map((g) => <option key={g}>{g}</option>)}</select></label>
                <label>Where<select name="place" defaultValue={r.place}><option value="home">🏡 Home or anywhere</option><option value="gym">🏋️ Gym</option></select></label>
                <label>How to do it<textarea name="how" rows={4} maxLength={1500} defaultValue={r.how} /></label>
                <button className="go small">Save</button>
              </form>
              <form action={deleteMove}><input type="hidden" name="slug" value={r.slug} />
                <ConfirmButton className="ghost small" label="Delete this move" question={`Delete ${r.name} and its clip?`} /></form>
            </details>
          )}
        </div>
      ))}
    </main>
  );
}
