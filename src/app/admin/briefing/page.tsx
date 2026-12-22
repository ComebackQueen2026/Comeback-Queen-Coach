import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/members";
import { hasBriefingKey } from "@/lib/briefing";
import BriefingKey from "./key";
import { turnOff } from "./actions";

export const dynamic = "force-dynamic";

export default async function BriefingPage() {
  if (!(await isAdmin())) redirect("/");
  const exists = await hasBriefingKey();
  return (
    <main className="narrow">
      <p><Link href="/admin">← Members</Link></p>
      <h2>☀️ Monday briefing</h2>
      <div className="card">
        <p>This key lets Claude look at how your clients’ week went. It can look, but it can’t change anything.</p>
        <p className="note"><strong>Claude sees:</strong> first names, tier, how active they were, goal progress, mood and energy scores, and who is waiting on you.</p>
        <p className="note"><strong>Claude doesn’t see:</strong> chats, notes, health history or life events. Those stay here in the app.</p>
        <BriefingKey exists={exists} />
      </div>
      {exists && (
        <form action={turnOff} className="card">
          <p className="note">The briefing key is on. Turn it off any time and Claude can’t look any more.</p>
          <button className="ghost">Turn it off</button>
        </form>
      )}
    </main>
  );
}
