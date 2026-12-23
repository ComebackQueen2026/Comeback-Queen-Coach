import { redirect } from "next/navigation";
import { currentMember, isAdmin } from "@/lib/members";
import { journalLink } from "@/lib/journal";

export const dynamic = "force-dynamic";

/** "Download your journal": signed-in members only, through a link that expires in 10 minutes. */
export async function GET() {
  if (!(await currentMember()) && !(await isAdmin())) redirect("/?next=journal");
  const url = await journalLink();
  if (!url) redirect("/?journal=missing");
  redirect(url);
}
