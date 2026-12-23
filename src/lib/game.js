/** Pure helpers for the Catch the Coins mini-game. */

export const GAME_DURATION_SECONDS = 30;

export const ITEM_TYPES = {
  coin: { emoji: "🪙", label: "Tiffin Coin", points: 10, weight: 0.55 },
  snack: { emoji: "🥟", label: "Hot Samosa", points: 20, weight: 0.2 },
  spoiled: { emoji: "🍅", label: "Spoiled Bite", points: -15, weight: 0.25 },
};

/** Pick a falling-item type using the configured weights. */
export function pickItemType(rand = Math.random) {
  const roll = rand();
  let acc = 0;
  for (const type of Object.keys(ITEM_TYPES)) {
    acc += ITEM_TYPES[type].weight;
    if (roll < acc) return type;
  }
  return "coin";
}

export function scoreFor(type) {
  return ITEM_TYPES[type]?.points ?? 0;
}

/** Rank title shown on the game-over screen. */
export function titleFor(score) {
  if (score >= 300) return "Tiffin Master";
  if (score >= 200) return "Foodie Champion";
  if (score >= 100) return "Snack Catcher";
  if (score >= 40) return "Getting Warmed Up";
  return "Keep Practising";
}

/** Fall speed ramps up as the round progresses (px per second). */
export function fallSpeedFor(elapsedMs) {
  const ramp = Math.min(elapsedMs / GAME_DURATION_SECONDS / 1000, 1);
  return 175 + 155 * ramp;
}

/** Spawn interval shrinks as the round progresses (ms between spawns). */
export function spawnIntervalFor(elapsedMs) {
  const ramp = Math.min(elapsedMs / GAME_DURATION_SECONDS / 1000, 1);
  return 820 - 410 * ramp;
}
