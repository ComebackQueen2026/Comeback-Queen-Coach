import { redirect } from "next/navigation";
import Link from "next/link";
import { daysAgoIso, isAdmin, programWeek, todayToronto, type Member } from "@/lib/members";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { saveMember, setActive } from "./actions";

export const dynamic = "force-dynamic";

export default async function Admin() {
  if (!(await isAdmin())) redirect("/");
  const db = supabaseAdmin();
  const { data } = await db.from("members").select("*").order("created_at", { ascending: false });
  const members = (data ?? []) as (Member & { created_at: string })[];
  const { data: recent } = await db
    .from("messages")
    .select("member_id, created_at")
    .eq("role", "user")
    .eq("hidden", false)
    .gte("created_at", daysAgoIso(7));
  const activeWeek = new Map<string, number>();
  (recent ?? []).forEach((r) => activeWeek.set(r.member_id, (activeWeek.get(r.member_id) ?? 0) + 1));
  const today = todayToronto();

  return (
    <main className="wide">
      <div>
        <h2>Members</h2>
        <p className="note">Add each buyer here so they can sign in. Adding an email that already exists updates that member.</p>
      </div>
      <form action={saveMember} className="card">
        <div className="grid">
          <div><label htmlFor="email">Email</label><input id="email" name="email" type="email" required /></div>
          <div><label htmlFor="first_name">First name</label><input id="first_name" name="first_name" /></div>
          <div>
            <label htmlFor="tier">Tier</label>
            <select id="tier" name="tier" defaultValue="silver">
              <option value="silver">Silver</option><option value="gold">Gold</option><option value="premium">Premium</option>
            </select>
          </div>
          <div><label htmlFor="program_start">Program start</label><input id="program_start" name="program_start" type="date" defaultValue={today} /></div>
        </div>
        <label htmlFor="notes">Notes for the coach (optional, e.g. &quot;recovering from knee surgery&quot;)</label>
        <input id="notes" name="notes" />
        <div className="row"><button className="go">Save member</button></div>
      </form>
      <div className="scroll">
        <table>
          <thead><tr><th>Name</th><th>Email</th><th>Tier</th><th>Week</th><th>Messages this week</th><th>Status</th></tr></thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.id}>
                <td>{m.first_name}</td>
                <td className="email">{m.email}</td>
                <td>{m.tier}</td>
                <td>{programWeek(m.program_start) || "Not started"}</td>
                <td>{activeWeek.get(m.id) ?? 0}</td>
                <td>
                  <form action={setActive}>
                    <input type="hidden" name="id" value={m.id} />
                    <input type="hidden" name="active" value={String(!m.active)} />
                    <button className="ghost">{m.active ? "Active · pause" : "Paused · reactivate"}</button>
                  </form>
                </td>
              </tr>
            ))}
            {members.length === 0 && <tr><td colSpan={6}>No members yet. Add yourself first to test the coach.</td></tr>}
          </tbody>
        </table>
      </div>
      <p><Link href="/">Back to the coach</Link></p>
    </main>
  );
}
