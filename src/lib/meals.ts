// Easy meal planning from Andrea's Easy Eat Clean Guide (Gold and Premium; Silver keeps the guide itself).
export type Slot = "b" | "l" | "d" | "s";
export type Group = "🥬 Fruit and veg" | "🍗 Protein" | "🧀 Dairy" | "🥜 Pantry";
export type Meal = { id: string; slot: Slot; name: string; emoji: string; items: [string, Group][] };

const FV: Group = "🥬 Fruit and veg", PR: Group = "🍗 Protein", DA: Group = "🧀 Dairy", PA: Group = "🥜 Pantry";

export const MEALS: Meal[] = [
  { id: "oat", slot: "b", emoji: "🥣", name: "Oatmeal bowl, blueberries, cinnamon", items: [["Oatmeal", PA], ["Blueberries", FV], ["Cinnamon", PA], ["Collagen protein or Premier Protein", PA]] },
  { id: "eggwrap", slot: "b", emoji: "🌯", name: "5-minute egg white wrap", items: [["Liquid egg whites", PR], ["Pre-washed spinach", FV], ["Peppers", FV], ["Feta", DA], ["Whole wheat thin wraps", PA]] },
  { id: "yogbowl", slot: "b", emoji: "🫐", name: "Greek yogurt bowl, berries, hemp hearts", items: [["Probiotic Greek yogurt", DA], ["Blueberries", FV], ["Hemp hearts", PA], ["Cinnamon", PA]] },
  { id: "shake", slot: "b", emoji: "🥤", name: "Protein shake and a banana", items: [["Premier Protein", PA], ["Bananas", FV]] },

  { id: "chsalad", slot: "l", emoji: "🥗", name: "Greens, chicken strips, goat cheese", items: [["Pre-washed mixed greens", FV], ["Frozen cooked chicken strips", PR], ["Goat cheese", DA]] },
  { id: "turkeywrap", slot: "l", emoji: "🌯", name: "Turkey and hummus wrap", items: [["Turkey slices", PR], ["Hummus", PA], ["Whole wheat thin wraps", PA], ["Pre-washed spinach", FV]] },
  { id: "leftpasta", slot: "l", emoji: "🍝", name: "Leftover black bean pasta", items: [] },
  { id: "salmonsalad", slot: "l", emoji: "🐟", name: "Leftover salmon on greens", items: [["Pre-washed mixed greens", FV], ["Lemons", FV]] },

  { id: "salmon", slot: "d", emoji: "🐟", name: "Air-fried salmon, greens, sweet potato", items: [["Frozen salmon pieces", PR], ["Sweet potatoes", FV], ["Pre-washed mixed greens", FV], ["Lemons", FV], ["Mrs. Dash", PA]] },
  { id: "pasta", slot: "d", emoji: "🍝", name: "Black bean pasta bowl (make extra)", items: [["Black bean pasta", PA], ["Pre-washed spinach", FV], ["Cherry tomatoes", FV], ["Garlic", FV], ["Feta", DA], ["Olive oil", PA], ["Frozen cooked chicken strips", PR]] },
  { id: "salmonbroc", slot: "d", emoji: "🐟", name: "Salmon, broccoli, sweet potato", items: [["Frozen salmon pieces", PR], ["Broccoli", FV], ["Sweet potatoes", FV]] },
  { id: "chicken", slot: "d", emoji: "🍗", name: "Chicken, sweet potato, broccoli", items: [["Frozen cooked chicken strips", PR], ["Sweet potatoes", FV], ["Broccoli", FV]] },

  { id: "yog", slot: "s", emoji: "🫐", name: "Greek yogurt and berries", items: [["Probiotic Greek yogurt", DA], ["Blueberries", FV]] },
  { id: "applenuts", slot: "s", emoji: "🍎", name: "Apple and walnuts", items: [["Apples", FV], ["Walnuts", PA]] },
  { id: "eggs", slot: "s", emoji: "🥚", name: "Boiled eggs", items: [["Eggs (omega-3)", PR]] },
  { id: "veghummus", slot: "s", emoji: "🫑", name: "Peppers and hummus", items: [["Peppers", FV], ["Hummus", PA]] },
  { id: "cottage", slot: "s", emoji: "🍍", name: "Cottage cheese and berries", items: [["Cottage cheese", DA], ["Blueberries", FV]] },
  { id: "edamame", slot: "s", emoji: "🫛", name: "Edamame", items: [["Frozen edamame", PR]] },
  { id: "banananuts", slot: "s", emoji: "🍌", name: "Banana and nuts", items: [["Bananas", FV], ["Almonds", PA]] },
  { id: "choc", slot: "s", emoji: "🍫", name: "Dark chocolate and walnuts", items: [["Dark chocolate (70%+)", PA], ["Walnuts", PA]] },
  { id: "rollups", slot: "s", emoji: "🌯", name: "Turkey and spinach roll-ups", items: [["Turkey slices", PR], ["Pre-washed spinach", FV]] },
  { id: "seeds", slot: "s", emoji: "🎃", name: "Pumpkin seeds", items: [["Pumpkin seeds", PA]] },
];
export const BY_ID = new Map(MEALS.map((m) => [m.id, m]));

export type DayMeals = { b: string; l: string; d: string; s: string[] };
export const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

/** Andrea's 4-day plan from the guide. */
export const FOUR_DAY: DayMeals[] = [
  { b: "oat", l: "chsalad", d: "salmon", s: ["yog", "applenuts"] },
  { b: "eggwrap", l: "turkeywrap", d: "pasta", s: ["eggs", "cottage"] },
  { b: "oat", l: "leftpasta", d: "salmonbroc", s: ["banananuts", "veghummus"] },
  { b: "yogbowl", l: "salmonsalad", d: "chicken", s: ["eggs", "edamame", "choc"] },
];
/** Mon to Thu are days 1 to 4, then it rotates (Fri = day 1 again). */
export const fourDayWeek = (): Record<string, DayMeals> => Object.fromEntries(WEEK.map((d, i) => [d, { ...FOUR_DAY[i % 4], s: [...FOUR_DAY[i % 4].s] }]));

export type MealWeek = { days: Record<string, DayMeals>; got: string[]; own: string[]; prep: string[] };
export const emptyWeek = (): MealWeek => ({ days: {}, got: [], own: [], prep: [] });

/** The grocery list made from her meals: item, group and how many meals use it. */
export function groceries(w: MealWeek): { group: Group; items: { name: string; n: number }[] }[] {
  const count = new Map<string, { g: Group; n: number }>();
  for (const d of Object.values(w.days)) for (const id of [d.b, d.l, d.d, ...(d.s ?? [])]) {
    for (const [name, g] of BY_ID.get(id)?.items ?? []) count.set(name, { g, n: (count.get(name)?.n ?? 0) + 1 });
  }
  const groups: Group[] = [FV, PR, DA, PA];
  return groups.map((g) => ({ group: g, items: [...count.entries()].filter(([, v]) => v.g === g).map(([name, v]) => ({ name, n: v.n })).sort((a, b) => a.name.localeCompare(b.name)) })).filter((x) => x.items.length);
}

/** Sunday prep, worked out from her week. */
export function prepList(w: MealWeek): { id: string; emoji: string; what: string; why: string }[] {
  const all = Object.values(w.days).flatMap((d) => [d.b, d.l, d.d, ...(d.s ?? [])]);
  const n = (ids: string[]) => all.filter((x) => ids.includes(x)).length;
  const out: { id: string; emoji: string; what: string; why: string }[] = [];
  if (n(["eggs"])) out.push({ id: "eggs", emoji: "🥚", what: "Boil a dozen eggs", why: `Snacks for ${n(["eggs"])} ${n(["eggs"]) === 1 ? "day" : "days"}` });
  const salmon = n(["salmon", "salmonbroc"]);
  if (salmon) out.push({ id: "salmon", emoji: "🐟", what: `Air-fry ${salmon + n(["salmonsalad"])} salmon pieces`, why: "Dinners, plus extra for lunch" });
  const sp = n(["salmon", "salmonbroc", "chicken"]);
  if (sp) out.push({ id: "sweetpot", emoji: "🍠", what: "Cube and air-fry sweet potatoes", why: `${sp} ${sp === 1 ? "dinner" : "dinners"}` });
  if (n(["pasta"])) out.push({ id: "pasta", emoji: "🍝", what: "Make extra black bean pasta", why: "Dinner, plus lunch the next day" });
  if (n(["veghummus", "eggwrap"])) out.push({ id: "peppers", emoji: "🫑", what: "Slice peppers", why: "Snack boxes and wraps" });
  if (n(["chsalad", "salmonsalad", "salmon"])) out.push({ id: "greens", emoji: "🥬", what: "Put greens in easy-grab containers", why: "So a salad is always 2 minutes away" });
  if (n(["yog", "yogbowl", "cottage"])) out.push({ id: "berries", emoji: "🫐", what: "Wash the berries", why: "Yogurt and cottage cheese bowls" });
  return out;
}
