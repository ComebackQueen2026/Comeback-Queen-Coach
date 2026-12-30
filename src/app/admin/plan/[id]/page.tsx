import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdmin, type Member } from "@/lib/members";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { PLAN_TIERS, SAMPLE, getComebackPlan, publicPart, reviewDate } from "@/lib/comebackplan";
import { getGoals } from "@/lib/goals";
import { getOverview, overviewComplete } from "@/lib/overview";
import PlanView from "@/components/PlanView";
import Submit from "@/app/admin/program/[id]/submit";
import Revise from "./revise";
import { makePlanDraft, restartPlanClock, savePlan } from "./actions";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const DONE: Record<string, string> = {
  drafted: "Here’s a first draft. Read it, change anything (yourself or with Claude), then save or send.",
  nodraft: "A draft couldn’t be written this time. Please try again, or write it yourself below.",
  saved: "Saved. She can’t see it until you tap Send.",
  sent: "Sent! It’s on her “My Comeback Plan” page, she has a short email (with no personal details in it), and her coach knows the plan now.",
  "sent-noemail": "It’s in her app, but the email didn’t go out. Let her know it’s ready.",
  empty: "There’s nothing to send yet.",
  renewed: "The next 3 months start today. Update the plan and tap Send so she sees the new one.",
};
const fmt = (d: Date) => d.toLocaleDateString("en-CA", { month: "long", day: "numeric", year: "numeric", timeZone: "America/Toronto" });

export default async function AdminPlan({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ done?: string }> }) {
  if (!(await isAdmin())) redirect("/");
  const { id } = await params;
  const { done } = await searchParams;
  const sample = id === "sample";
  let m: Member | null = null;
  if (!sample) {
    const { data } = await supabaseAdmin().from("members").select("*").eq("id", id).maybeSingle();
    m = data as Member | null;
    if (!m) redirect("/admin");
  }
  const plan = await getComebackPlan(id);
  const [goals, overview] = m ? await Promise.all([getGoals(m.id), getOverview(m.id)]) : [[], null];
  const text = plan?.draft || plan?.content || "";
  const review = reviewDate(plan);
  const name = sample ? SAMPLE.name : m!.first_name || m!.email;

  return (
    <main className="narrow">
      <p><Link href="/admin">← Members</Link>{m && <> · <Link href={`/admin/summary/${m.id}`}>Her overview, health + goals</Link></>}</p>
      <h2>🗺️ Comeback Plan: {name}</h2>
      {sample && <p className="card warn">This is a <b>made-up sample client</b>, so you can try it safely. Nothing here goes to anyone. Tap “Write a first draft”, then try changing it with Claude.</p>}
      {m && !PLAN_TIERS.includes(m.tier) && <p className="card warn">Comeback Plans are for Gold and Premium members. {name} is {m.tier}, so she won’t see it unless she upgrades.</p>}
      {done && DONE[done] && <p className="card" role="status">{DONE[done]}</p>}
      {m && (!overviewComplete(overview?.answers).done || !goals.some((g) => g.status === "active")) && (
        <p className="card warn">She hasn’t finished her Lifestyle Overview and goals yet, so a draft would be missing information. Logging her workouts doesn’t need any of this: <Link href={`/admin/log/${m.id}`}>🏋️ Log a workout</Link>.</p>
      )}
      {plan?.status === "sent" && review && (
        <div className="card">
          <p>Sent {plan.sent_at ? fmt(new Date(plan.sent_at)) : ""}. <b>Review together by {fmt(review)}</b>{review < new Date() ? " (that’s now due!)" : ""}.</p>
          <form action={restartPlanClock}><input type="hidden" name="id" value={id} /><button className="ghost small">We reviewed it: start the next 3 months</button></form>
        </div>
      )}

      <form action={makePlanDraft} className="card">
        <input type="hidden" name="id" value={id} />
        <p>Claude writes a first draft from {sample ? "the sample’s" : "her"} Lifestyle Overview, Health history and goals: your feedback by the 10 Principles, a 3-month big picture, this week’s small steps, and support resources if she needs them. It takes about a minute. {text ? "This replaces the draft below." : ""}</p>
        <Submit label={text ? "Write a new draft" : "Write a first draft"} busy="Writing… about a minute" />
      </form>

      <Revise id={id} />

      <form action={savePlan} className="card">
        <input type="hidden" name="id" value={id} />
        <label htmlFor="draft">The plan ({sample ? "sample only" : "she only sees it after you tap Send"})</label>
        {!sample && plan?.status === "sent" && plan.content && publicPart(text) !== plan.content.trim() && <p className="card warn">✏️ This has changes {m!.first_name || "she"} hasn’t seen yet. Tap <b>Send the update to {m!.first_name || "her"}</b> to update her plan.</p>}
        <p className="note">“## ” at the start of a line makes a heading, “- ” a bullet. Anything below a line of only --- stays private to you.</p>
        <textarea id="draft" name="draft" rows={26} defaultValue={text} />
        <div className="row">
          <button className="ghost" name="send" value="no">Save</button>
          {!sample && <button className="go" name="send" value="yes">{plan?.status === "sent" ? `Send the update to ${m!.first_name || "her"}` : `Send to ${m!.first_name || "her"}`}</button>}
        </div>
      </form>

      {text && (
        <div className="card">
          <h3>Preview: how {sample ? "it" : "she"} will see it</h3>
          <PlanView text={publicPart(text)} />
        </div>
      )}
    </main>
  );
}
