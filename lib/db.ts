import { randomUUID } from "node:crypto";
import { getRedis } from "./redis";

/*
 * Redis key shape
 *   user:byname:<username>           -> userId
 *   user:<userId>                    -> hash { id, username, passwordHash, createdAt }
 *   user:<userId>:tx                 -> list of txIds (newest first via LPUSH)
 *   tx:<txId>                        -> hash { id, userId, date, description, category, amount, type }
 *   user:<userId>:settings           -> hash { balance, weeklySave, mealBudget, mealPlanApplied }
 *   user:<userId>:budgets            -> hash { <Category>: amount }
 *   user:<userId>:goals              -> list of goalIds
 *   goal:<goalId>                    -> hash { id, userId, title, target, saved, createdAt, completedAt? }
 *   user:<userId>:scratch:lastGrant  -> "YYYY-MM-DD" of last daily grant
 *   user:<userId>:scratch:cards      -> list of cardIds (newest first via LPUSH)
 *   scratch:<cardId>                 -> hash { id, userId, grantDate, scratchedAt?, value?, source, maxValue }
 *   user:<userId>:game:bonus:<date>  -> int counter of game bonus cards awarded today
 */

export type TxType = "expense" | "income";

export type User = {
  id: string;
  username: string;
  passwordHash: string;
  createdAt: number;
};

export type Transaction = {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD
  description: string;
  category: string;
  amount: number; // always positive rupees; sign comes from `type`
  type: TxType;
};

export type Settings = {
  balance: number;
  weeklySave: number;
  mealBudget: number;
  mealPlanApplied: boolean;
};

export type Budgets = Record<string, number>;

export type Goal = {
  id: string;
  userId: string;
  title: string;
  target: number;
  saved: number;
  createdAt: number;
  completedAt: number | null;
};

export type ScratchCard = {
  id: string;
  userId: string;
  grantDate: string; // YYYY-MM-DD
  scratchedAt: number | null;
  value: number | null; // rupees, set when scratched
  source: "daily" | "game"; // origin, drives label + cap
  maxValue: number; // upper bound on reward (₹)
};

export const DAILY_CARDS = 3;
export const SCRATCH_MIN = 1;
export const SCRATCH_MAX = 5;
export const GAME_BONUS_MAX = 2; // reward cards from the game cap at ₹2
export const GAME_BONUS_PER_DAY = 3; // and you can earn at most this many a day
export const GAME_BONUS_THRESHOLD = 50; // score required to earn a bonus card

const DEFAULT_SETTINGS: Settings = {
  balance: 8420,
  weeklySave: 50,
  mealBudget: 900,
  mealPlanApplied: false,
};

export const EXPENSE_CATEGORIES = [
  "Food",
  "Coffee",
  "Transport",
  "Groceries",
  "Tuition",
  "Subscriptions",
  "Shopping",
  "Entertainment",
  "Other",
] as const;

export const INCOME_CATEGORIES = [
  "Allowance",
  "Part-time",
  "Scholarship",
  "Gift",
  "Other",
] as const;

// ---------- users ----------

export async function findUserByUsername(username: string): Promise<User | null> {
  const r = await getRedis();
  const id = await r.get(`user:byname:${username.toLowerCase()}`);
  if (!id) return null;
  return getUserById(id);
}

export async function getUserById(id: string): Promise<User | null> {
  const r = await getRedis();
  const data = await r.hGetAll(`user:${id}`);
  if (!data.id) return null;
  return {
    id: data.id,
    username: data.username,
    passwordHash: data.passwordHash,
    createdAt: Number(data.createdAt),
  };
}

export async function createUser(username: string, passwordHash: string): Promise<User> {
  const r = await getRedis();
  const id = randomUUID();
  const user: User = {
    id,
    username,
    passwordHash,
    createdAt: Date.now(),
  };
  const lcKey = `user:byname:${username.toLowerCase()}`;

  // Reserve username atomically; if already taken, NX returns null and we throw.
  const reserved = await r.set(lcKey, id, { NX: true });
  if (!reserved) throw new Error("USERNAME_TAKEN");

  await r.hSet(`user:${id}`, {
    id,
    username,
    passwordHash,
    createdAt: String(user.createdAt),
  });

  // Sensible starter setup so the app feels alive immediately.
  await seedNewUser(id);

  return user;
}

// ---------- settings ----------

export async function getSettings(userId: string): Promise<Settings> {
  const r = await getRedis();
  const raw = await r.hGetAll(`user:${userId}:settings`);
  return {
    balance: raw.balance ? Number(raw.balance) : DEFAULT_SETTINGS.balance,
    weeklySave: raw.weeklySave ? Number(raw.weeklySave) : DEFAULT_SETTINGS.weeklySave,
    mealBudget: raw.mealBudget ? Number(raw.mealBudget) : DEFAULT_SETTINGS.mealBudget,
    mealPlanApplied: raw.mealPlanApplied === "1",
  };
}

export async function updateSettings(
  userId: string,
  patch: Partial<Settings>,
): Promise<Settings> {
  const r = await getRedis();
  const hashPatch: Record<string, string> = {};
  if (patch.balance !== undefined) hashPatch.balance = String(patch.balance);
  if (patch.weeklySave !== undefined) hashPatch.weeklySave = String(patch.weeklySave);
  if (patch.mealBudget !== undefined) hashPatch.mealBudget = String(patch.mealBudget);
  if (patch.mealPlanApplied !== undefined)
    hashPatch.mealPlanApplied = patch.mealPlanApplied ? "1" : "0";

  if (Object.keys(hashPatch).length > 0) {
    await r.hSet(`user:${userId}:settings`, hashPatch);
  }
  return getSettings(userId);
}

// ---------- transactions ----------

export async function listTransactions(userId: string): Promise<Transaction[]> {
  const r = await getRedis();
  const ids = await r.lRange(`user:${userId}:tx`, 0, -1);
  if (ids.length === 0) return [];
  const txs = await Promise.all(
    ids.map(async (id) => {
      const data = await r.hGetAll(`tx:${id}`);
      if (!data.id) return null;
      return {
        id: data.id,
        userId: data.userId,
        date: data.date,
        description: data.description,
        category: data.category,
        amount: Number(data.amount),
        type: (data.type as TxType) || "expense",
      } satisfies Transaction;
    }),
  );
  return txs.filter((t): t is Transaction => t !== null);
}

export async function addTransaction(
  userId: string,
  input: Omit<Transaction, "id" | "userId">,
): Promise<Transaction> {
  const r = await getRedis();
  const id = randomUUID();
  const tx: Transaction = { id, userId, ...input };
  await r.hSet(`tx:${id}`, {
    id,
    userId,
    date: tx.date,
    description: tx.description,
    category: tx.category,
    amount: String(tx.amount),
    type: tx.type,
  });
  await r.lPush(`user:${userId}:tx`, id);
  return tx;
}

export async function deleteTransaction(userId: string, txId: string): Promise<boolean> {
  const r = await getRedis();
  const owner = await r.hGet(`tx:${txId}`, "userId");
  if (owner !== userId) return false;
  await r.del(`tx:${txId}`);
  await r.lRem(`user:${userId}:tx`, 0, txId);
  return true;
}

// ---------- budgets ----------

export async function getBudgets(userId: string): Promise<Budgets> {
  const r = await getRedis();
  const raw = await r.hGetAll(`user:${userId}:budgets`);
  const out: Budgets = {};
  for (const [k, v] of Object.entries(raw)) {
    const n = Number(v);
    if (Number.isFinite(n) && n > 0) out[k] = n;
  }
  return out;
}

export async function setBudget(
  userId: string,
  category: string,
  amount: number,
): Promise<void> {
  const r = await getRedis();
  if (amount <= 0) {
    await r.hDel(`user:${userId}:budgets`, category);
    return;
  }
  await r.hSet(`user:${userId}:budgets`, { [category]: String(Math.round(amount)) });
}

// ---------- goals ----------

export async function listGoals(userId: string): Promise<Goal[]> {
  const r = await getRedis();
  const ids = await r.lRange(`user:${userId}:goals`, 0, -1);
  if (ids.length === 0) return [];
  const goals = await Promise.all(
    ids.map(async (id) => {
      const data = await r.hGetAll(`goal:${id}`);
      if (!data.id) return null;
      return {
        id: data.id,
        userId: data.userId,
        title: data.title,
        target: Number(data.target),
        saved: Number(data.saved),
        createdAt: Number(data.createdAt),
        completedAt: data.completedAt ? Number(data.completedAt) : null,
      } satisfies Goal;
    }),
  );
  return goals.filter((g): g is Goal => g !== null);
}

export async function getGoal(userId: string, goalId: string): Promise<Goal | null> {
  const r = await getRedis();
  const data = await r.hGetAll(`goal:${goalId}`);
  if (!data.id || data.userId !== userId) return null;
  return {
    id: data.id,
    userId: data.userId,
    title: data.title,
    target: Number(data.target),
    saved: Number(data.saved),
    createdAt: Number(data.createdAt),
    completedAt: data.completedAt ? Number(data.completedAt) : null,
  };
}

export async function createGoal(
  userId: string,
  title: string,
  target: number,
): Promise<Goal> {
  const r = await getRedis();
  const id = randomUUID();
  const goal: Goal = {
    id,
    userId,
    title,
    target: Math.round(target),
    saved: 0,
    createdAt: Date.now(),
    completedAt: null,
  };
  await r.hSet(`goal:${id}`, {
    id,
    userId,
    title,
    target: String(goal.target),
    saved: "0",
    createdAt: String(goal.createdAt),
  });
  await r.rPush(`user:${userId}:goals`, id);
  return goal;
}

export async function contributeToGoal(
  userId: string,
  goalId: string,
  amount: number,
): Promise<Goal | null> {
  if (amount <= 0) return null;
  const r = await getRedis();
  const goal = await getGoal(userId, goalId);
  if (!goal) return null;
  const newSaved = Math.min(goal.target, goal.saved + Math.round(amount));
  const hit = newSaved >= goal.target && !goal.completedAt;
  const patch: Record<string, string> = { saved: String(newSaved) };
  if (hit) patch.completedAt = String(Date.now());
  await r.hSet(`goal:${goalId}`, patch);
  return getGoal(userId, goalId);
}

export async function deleteGoal(userId: string, goalId: string): Promise<boolean> {
  const r = await getRedis();
  const goal = await getGoal(userId, goalId);
  if (!goal) return false;
  await r.del(`goal:${goalId}`);
  await r.lRem(`user:${userId}:goals`, 0, goalId);
  return true;
}

// ---------- scratch cards ----------

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

async function readScratchCard(id: string): Promise<ScratchCard | null> {
  const r = await getRedis();
  const data = await r.hGetAll(`scratch:${id}`);
  if (!data.id) return null;
  return {
    id: data.id,
    userId: data.userId,
    grantDate: data.grantDate,
    scratchedAt: data.scratchedAt ? Number(data.scratchedAt) : null,
    value: data.value ? Number(data.value) : null,
    source: (data.source as "daily" | "game") ?? "daily",
    maxValue: data.maxValue ? Number(data.maxValue) : SCRATCH_MAX,
  };
}

async function grantDailyCards(userId: string): Promise<void> {
  const r = await getRedis();
  const today = todayKey();
  const last = await r.get(`user:${userId}:scratch:lastGrant`);
  if (last === today) return;
  for (let i = 0; i < DAILY_CARDS; i++) {
    const id = randomUUID();
    await r.hSet(`scratch:${id}`, {
      id,
      userId,
      grantDate: today,
      source: "daily",
      maxValue: String(SCRATCH_MAX),
    });
    await r.lPush(`user:${userId}:scratch:cards`, id);
  }
  await r.set(`user:${userId}:scratch:lastGrant`, today);
}

export async function listScratchCards(userId: string): Promise<ScratchCard[]> {
  await grantDailyCards(userId);
  const r = await getRedis();
  const ids = await r.lRange(`user:${userId}:scratch:cards`, 0, 49);
  const cards = await Promise.all(ids.map((id) => readScratchCard(id)));
  return cards.filter((c): c is ScratchCard => c !== null);
}

export async function scratchCardAction(
  userId: string,
  cardId: string,
): Promise<ScratchCard | null> {
  const r = await getRedis();
  const card = await readScratchCard(cardId);
  if (!card || card.userId !== userId) return null;
  if (card.scratchedAt) return card; // idempotent

  const cap = Math.max(SCRATCH_MIN, card.maxValue || SCRATCH_MAX);
  const value =
    SCRATCH_MIN + Math.floor(Math.random() * (cap - SCRATCH_MIN + 1));
  const scratchedAt = Date.now();
  await r.hSet(`scratch:${cardId}`, {
    scratchedAt: String(scratchedAt),
    value: String(value),
  });

  // Credit the cashback as an income transaction so it shows up in history
  // and rolls into the live balance.
  await addTransaction(userId, {
    date: todayKey(),
    description:
      card.source === "game"
        ? "Memory Match reward"
        : "Scratch card cashback",
    category: "Gift",
    amount: value,
    type: "income",
  });

  return {
    ...card,
    scratchedAt,
    value,
  };
}

export async function awardGameBonusCard(
  userId: string,
): Promise<
  | { ok: true; card: ScratchCard; awardedToday: number }
  | { ok: false; reason: "limit_reached"; awardedToday: number }
> {
  const r = await getRedis();
  const today = todayKey();
  const counterKey = `user:${userId}:game:bonus:${today}`;
  // INCR is atomic; if we cross the daily cap we DECR back so users don't
  // get "ghost" used slots after they hit the limit.
  const next = await r.incr(counterKey);
  if (next === 1) {
    // First award of the day — expire counter at end of UTC day-ish so it
    // tidies itself up.
    await r.expire(counterKey, 60 * 60 * 36);
  }
  if (next > GAME_BONUS_PER_DAY) {
    await r.decr(counterKey);
    return { ok: false, reason: "limit_reached", awardedToday: next - 1 };
  }
  const id = randomUUID();
  await r.hSet(`scratch:${id}`, {
    id,
    userId,
    grantDate: today,
    source: "game",
    maxValue: String(GAME_BONUS_MAX),
  });
  await r.lPush(`user:${userId}:scratch:cards`, id);
  const card = (await readScratchCard(id))!;
  return { ok: true, card, awardedToday: next };
}

export async function getGameBonusToday(userId: string): Promise<number> {
  const r = await getRedis();
  const today = todayKey();
  const v = await r.get(`user:${userId}:game:bonus:${today}`);
  return v ? Number(v) : 0;
}

export async function getScratchSummary(userId: string): Promise<{
  totalEarned: number;
  scratched: number;
  available: number;
}> {
  const cards = await listScratchCards(userId);
  const scratched = cards.filter((c) => c.scratchedAt);
  return {
    totalEarned: scratched.reduce((s, c) => s + (c.value ?? 0), 0),
    scratched: scratched.length,
    available: cards.length - scratched.length,
  };
}

// ---------- seed ----------

async function seedNewUser(userId: string) {
  const today = new Date();
  const day = (offset: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() - offset);
    return d.toISOString().slice(0, 10);
  };
  // Mix of income + expenses across the last ~2 weeks so charts have data.
  const seeds: Omit<Transaction, "id" | "userId">[] = [
    { date: day(13), description: "Monthly allowance", category: "Allowance", amount: 8000, type: "income" },
    { date: day(12), description: "Coffee — Campus Cafe", category: "Coffee", amount: 120, type: "expense" },
    { date: day(11), description: "Late-night food — Pizza Hut", category: "Food", amount: 420, type: "expense" },
    { date: day(10), description: "Uber", category: "Transport", amount: 220, type: "expense" },
    { date: day(9), description: "Grocery — MiniMart", category: "Groceries", amount: 560, type: "expense" },
    { date: day(8), description: "Netflix", category: "Subscriptions", amount: 199, type: "expense" },
    { date: day(7), description: "Tutoring gig", category: "Part-time", amount: 1500, type: "income" },
    { date: day(6), description: "Movie night", category: "Entertainment", amount: 320, type: "expense" },
    { date: day(5), description: "Chai — Tapri", category: "Coffee", amount: 40, type: "expense" },
    { date: day(4), description: "Bus pass", category: "Transport", amount: 250, type: "expense" },
    { date: day(3), description: "Late-night food — Swiggy", category: "Food", amount: 380, type: "expense" },
    { date: day(2), description: "Stationery", category: "Shopping", amount: 180, type: "expense" },
    { date: day(1), description: "Coffee — Campus Cafe", category: "Coffee", amount: 120, type: "expense" },
    { date: day(0), description: "Grocery — MiniMart", category: "Groceries", amount: 410, type: "expense" },
  ];
  // Insert in chronological order so LPUSH leaves newest at the head.
  for (const s of seeds) {
    await addTransaction(userId, s);
  }

  // A couple starter budgets and a goal so the empty states aren't bare.
  await setBudget(userId, "Food", 1500);
  await setBudget(userId, "Coffee", 500);
  await setBudget(userId, "Transport", 800);
  await createGoal(userId, "New laptop", 50000);
  await createGoal(userId, "Trip to Goa", 12000);
}
