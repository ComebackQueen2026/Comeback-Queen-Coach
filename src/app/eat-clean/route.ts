import { redirect } from "next/navigation";
import { currentMember } from "@/lib/members";

export const dynamic = "force-dynamic";

/** Andrea's Easy Eat Clean Guide (every member gets it with Silver). Members only. */
const GUIDE = "https://drive.google.com/file/d/1i9Z1BG4dNWtN2jXXN38eFFvDzKZk7Fgh/view?usp=sharing";

export async function GET() {
  if (!(await currentMember())) redirect("/?next=eat-clean");
  redirect(GUIDE);
}
