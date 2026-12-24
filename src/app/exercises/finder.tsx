"use client";
import Link from "next/link";
import { useState } from "react";

type Item = { slug: string; name: string; group: string; workouts: number[]; benefits: string; video?: boolean; art?: boolean };

export default function ExerciseFinder({ items, groups, workouts }: { items: Item[]; groups: string[]; workouts: Record<number, string> }) {
  const [q, setQ] = useState("");
  const [w, setW] = useState("");
  const needle = q.trim().toLowerCase();
  const shown = items.filter((e) =>
    (!needle || `${e.name} ${e.group} ${e.benefits}`.toLowerCase().includes(needle)) &&
    (!w || e.workouts.includes(Number(w))));
  return (
    <>
      <div className="card">
        <label htmlFor="q">Search</label>
        <input id="q" type="search" placeholder="e.g. squat, glutes, plank" value={q} onChange={(e) => setQ(e.target.value)} />
        {Object.keys(workouts).length > 0 && (<>
        <label htmlFor="w">Show moves from a workout</label>
        <select id="w" value={w} onChange={(e) => setW(e.target.value)}>
          <option value="">All workouts</option>
          {Object.entries(workouts).map(([n, name]) => <option key={n} value={n}>Workout {n}: {name}</option>)}
        </select></>)}
      </div>
      {shown.length === 0 && <p className="note">No moves match that. Try another word.</p>}
      {groups.map((g) => {
        const list = shown.filter((e) => e.group === g);
        if (!list.length) return null;
        return (
          <section key={g} className="exgroup">
            <h3>{g}</h3>
            <ul className="exlist">
              {list.map((e) => (
                <li key={e.slug} style={{ display: "flex", gap: 12, alignItems: "center" }}>
                  {e.art === false
                    ? <span className="exthumb" aria-hidden="true" style={{ display: "grid", placeItems: "center", fontSize: 28 }}>🎬</span>
                    // eslint-disable-next-line @next/next/no-img-element
                    : <img className="exthumb" src={`/exercises/${e.slug}.svg`} alt="" loading="lazy" />}
                  <span>
                    <Link href={`/exercises/${e.slug}`}><strong>{e.name}</strong></Link>{e.video && <span className="pill" style={{ marginLeft: 6 }}>▶ Video</span>}
                    {e.benefits && <span className="note" style={{ display: "block" }}>{e.benefits.split(". ")[0].replace(/\.$/, "")}.</span>}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}
