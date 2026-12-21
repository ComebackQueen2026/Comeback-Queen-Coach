import { redirect } from "next/navigation";

/** Health history has its own easy address: it's the Health history part of the Lifestyle Overview. */
export default async function Health({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  redirect(`/overview?part=health${error ? "&error=1" : ""}`);
}
