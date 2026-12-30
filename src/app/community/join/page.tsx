import Link from "next/link";
import { enter } from "../access";
import { joinAction } from "../actions";
import { avatarUrl } from "@/lib/avatar";

export const dynamic = "force-dynamic";

const RULES = [
  ["💗", "Be kind.", "We cheer, we don’t judge."],
  ["🔒", "What’s shared here stays here.", "No screenshots, no sharing outside."],
  ["🌱", "Share what worked for you,", "not medical advice."],
  ["🚫", "No selling or links", "to other programs."],
  ["👑", "Andrea looks after this space", "and may hide a post."],
];

export default async function Join({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const { edit } = await searchParams;
  const { admin, member, profs, photos, me } = await enter(false);
  if (admin) return <main className="narrow"><p><Link href="/community">← Our Queens</Link></p><p className="card">You post as <b>Andrea · Coach</b>, so there’s nothing to set up here.</p></main>;
  const prof = profs[me];
  const defName = prof?.name || [member!.first_name, member!.last_name ? member!.last_name.slice(0, 1) + "." : ""].filter(Boolean).join(" ");
  const photo = avatarUrl(me, photos);
  return (
    <main className="narrow queens">
      <p><Link href="/">← Back</Link></p>
      <header className="qtop"><small>{edit ? "MY NAME AND PHOTO" : "WELCOME"}</small><h2>{edit ? "How the Queens see you" : "Welcome to Our Queens 👑"}</h2><p>{edit ? "Change it any time." : "A private space for women on their comeback."}</p></header>
      {!edit && (
        <div className="card"><h3>Our house rules</h3>
          {RULES.map(([e, b, t]) => <p key={b} className="qruleline"><span>{e}</span><span><b>{b}</b> {t}</span></p>)}
        </div>
      )}
      <form action={joinAction} className="card">
        <label htmlFor="name">The name the Queens see</label>
        <input id="name" name="name" defaultValue={defName} maxLength={30} required />
        <p className="note">A first name is plenty. Your email and your tier are never shown.</p>
        {photo ? (
          <label className="opt"><input type="checkbox" name="photo" defaultChecked={prof ? prof.photo : false} /> <img src={photo} alt="" className="qface" /> Show my profile photo</label>
        ) : <p className="note">No photo? The Queens see your first letter. <Link href="/account#photo">Add a photo</Link></p>}
        <input type="hidden" name="back" value="/community" />
        <button className="go">{edit ? "Save" : "I’m in 👑"}</button>
      </form>
    </main>
  );
}
