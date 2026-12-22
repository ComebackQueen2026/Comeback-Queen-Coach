import Link from "next/link";
import { redirect } from "next/navigation";
import { currentMember, royal } from "@/lib/members";
import { PLAN_TIERS, getComebackPlan, reviewDate } from "@/lib/comebackplan";
import PlanView from "@/components/PlanView";

export const dynamic = "force-dynamic";

export default async function MyPlan() {
  const member = await currentMember();
  if (!member) redirect("/");
  if (!PLAN_TIERS.includes(member.tier)) redirect("/");
  const plan = await getComebackPlan(member.id);
  const review = reviewDate(plan);
  return (
    <main className="narrow">
      <p><Link href="/">← Back to my coach</Link></p>
      <h2>🗺️ My Comeback Plan</h2>
      {plan?.content ? (<>
        <p className="note">From Andrea, just for you. It covers the next 3 months{review ? `, and you’ll look at it together again by ${review.toLocaleDateString("en-CA", { month: "long", day: "numeric", timeZone: "America/Toronto" })}` : ""}. Start with “This week”. Your coach knows your plan, so ask anything.</p>
        <PlanView text={plan.content} />
        <p className="note">This page is private. Only you, Andrea and your coach can see it.</p>
      </>) : (
        <div className="card">
          <p>Andrea is putting your Comeback Plan together, {royal(member)}. It’s her personal feedback on your Lifestyle Overview and goals, built around the 10 Principles of a Comeback: a 3-month big picture and small steps for each week.</p>
          <p>Finish your <Link href="/overview">Lifestyle Overview</Link>, <Link href="/health">Health history</Link> and <Link href="/goals">goals</Link> first, so it can be all about you. You’ll get an email when it’s ready.</p>
        </div>
      )}
    </main>
  );
}
