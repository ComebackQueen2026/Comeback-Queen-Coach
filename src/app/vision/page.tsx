import Link from "next/link";
import { redirect } from "next/navigation";
import { currentMember } from "@/lib/members";
import { MAX_ITEMS, WORD_IDEAS, getVision } from "@/lib/vision";
import { addWords, removeItem } from "./actions";
import Uploader from "./uploader";
import Wallpaper from "./wallpaper";

export const dynamic = "force-dynamic";

export default async function Vision() {
  const member = await currentMember();
  if (!member) redirect("/");
  const items = await getVision(member.id);

  return (
    <main className="narrow">
      <p><Link href="/">← Back to my coach</Link></p>
      <h2>My vision board</h2>
      <p>Picture the woman you’re becoming. Add photos that make you feel it (places, moments, people, the strong and rested you) and a few words to live by. Then turn your board into a wallpaper, so you see it every day.</p>
      {items === null ? (
        <p className="card">Your vision board is almost ready. Please check back soon.</p>
      ) : (
        <>
          <section className="card">
            <h3>✂️ My board</h3>
            {items.length ? <Wallpaper items={items.map(({ id, kind, text }) => ({ id, kind, text }))} name={member.first_name} /> : <p className="note">Add a photo or a few words below, and your scrapbook board appears here.</p>}
          </section>
          <section className="card" id="board">
            <h3>Add photos and words</h3>
            <Uploader full={items.length >= MAX_ITEMS} />
            <p className="note">Photos from your phone or computer. Up to {MAX_ITEMS} pieces in all. Only you can see them.</p>
            <form action={addWords} className="row" style={{ gap: 8, marginTop: 10 }}>
              <input name="text" aria-label="Words for my board" placeholder="Words for my board, e.g. Strong and rested" maxLength={80} />
              <button className="ghost">Add words</button>
            </form>
            <div className="opts" style={{ marginTop: 8 }}>
              {WORD_IDEAS.filter((w) => !items.some((i) => i.text === w)).slice(0, 8).map((w) => (
                <form key={w} action={addWords}><input type="hidden" name="text" value={w} /><button className="chip">+ {w}</button></form>
              ))}
            </div>
            {items.length > 0 && (<>
              <p className="note" style={{ marginTop: 14 }}>My pieces (tap ✕ to take one off):</p>
              <div className="vgrid">
                {items.map((i) => (
                  <div key={i.id} className={`vtile ${i.kind}`}>
                    {i.kind === "photo"
                      // eslint-disable-next-line @next/next/no-img-element
                      ? <img src={`/vision/img/${i.id}`} alt="My vision board photo" loading="lazy" />
                      : <span>{i.text}</span>}
                    <form action={removeItem}><input type="hidden" name="id" value={i.id} /><button className="vx" aria-label="Remove">✕</button></form>
                  </div>
                ))}
              </div>
            </>)}
          </section>
        </>
      )}
    </main>
  );
}
