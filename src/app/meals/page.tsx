import Link from "next/link";
import { redirect } from "next/navigation";
import { currentMember } from "@/lib/members";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { planWeekStart, weekLabel, torontoToday } from "@/lib/weekplan";
import { emptyWeek, type MealWeek } from "@/lib/meals";
import Planner from "./planner";

export const dynamic = "force-dynamic";

export default async function Meals() {
  const m = await currentMember();
  if (!m) redirect("/");
  if (m.tier === "silver") redirect("/");
  const week = planWeekStart();
  const { data } = await supabaseAdmin().from("app_settings").select("value").eq("key", `meals:${m.id}:${week}`).maybeSingle();
  let saved: MealWeek = emptyWeek();
  try { if (data?.value) saved = { ...emptyWeek(), ...JSON.parse(data.value) }; } catch { /* start fresh */ }
  return (
    <main className="narrow meals">
      <p><Link href="/">← Back to my coach</Link></p>
      <div className="mhero">
        <small>EASY EAT CLEAN · {weekLabel(week).toUpperCase()}</small>
        <h2>My meals 🥗</h2>
      </div>
      <Planner initial={saved} today={["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][torontoToday().dow]} />
      <p className="note" style={{ textAlign: "center" }}>Every meal is from Andrea’s <a href="/eat-clean" target="_blank" rel="noopener noreferrer">Easy Eat Clean Guide</a>. Adjust portions to your hunger. 80% is the goal, not perfect.</p>
    </main>
  );
}
