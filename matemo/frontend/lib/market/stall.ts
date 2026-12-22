/**
 * Kendi Tezgâhın: the child's own stall, kept from visit to visit (Kotlin's MarketStallEngine; Selim, 7 December 2026).
 * Buy stock from the wholesaler, sell it to a customer at one of three prices (the dearest is more than they pay), grow
 * the stall so it holds more. Pretend money only: no stars, no Play purchase. The same products, prices and rules as
 * Kotlin; all money is integer kuruş.
 */

export interface StallItem {
  /** The product's name key (`market.item.<item>`). */
  item: string;
  wholesale: number;
  /** The most a customer pays, and says so. */
  fair: number;
}

export const STALL_ITEMS: readonly StallItem[] = [
  { item: "appleBasket", wholesale: 1200, fair: 1700 },
  { item: "cookie", wholesale: 900, fair: 1400 },
  { item: "flowers", wholesale: 1800, fair: 2500 },
  { item: "toy", wholesale: 2300, fair: 3100 },
  { item: "notebook", wholesale: 1400, fair: 2000 },
  { item: "juice", wholesale: 800, fair: 1300 },
];

export interface StallState {
  wallet: number;
  /** How many of each product (STALL_ITEMS order) are on the stall. */
  stock: number[];
  /** 1–5: each level holds two more of every product. */
  level: number;
  sales: number;
  /** Sale prices minus what the sold products cost. */
  profit: number;
  /** Sale prices, added up. */
  earned: number;
  purchases: number;
}

export const START_WALLET = 15000;
export const MAX_LEVEL = 5;
const MAX_WALLET = 10_000_000;

export const freshStall = (): StallState => ({
  wallet: START_WALLET,
  stock: STALL_ITEMS.map(() => 0),
  level: 1,
  sales: 0,
  profit: 0,
  earned: 0,
  purchases: 0,
});

/** How many of one product the stall holds. */
export const capacity = (state: StallState) => 2 + state.level * 2;
export const upgradePrice = (state: StallState) => 4000 * state.level;

/** The three prices offered for a product: a little over cost, the fair price, too dear. */
export const prices = (i: number): number[] => {
  const x = STALL_ITEMS[i];
  return [x.wholesale + 200, x.fair, x.fair + 300];
};
/** A customer pays at most the fair price. */
export const accepts = (i: number, price: number) => price <= STALL_ITEMS[i].fair;

const whole = (n: unknown, max = Infinity): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= max;

export function isValidStall(value: unknown): value is StallState {
  if (!value || typeof value !== "object") return false;
  const s = value as StallState;
  return (
    whole(s.wallet, MAX_WALLET) &&
    Number.isInteger(s.level) &&
    s.level >= 1 &&
    s.level <= MAX_LEVEL &&
    whole(s.sales) &&
    whole(s.purchases) &&
    whole(s.profit) &&
    whole(s.earned) &&
    Array.isArray(s.stock) &&
    s.stock.length === STALL_ITEMS.length &&
    s.stock.every((q) => whole(q, capacity(s)))
  );
}

/** One more of a product, if there is room and money; otherwise the same state. */
export function buy(state: StallState, i: number): StallState {
  const x = STALL_ITEMS[i];
  if (!isValidStall(state) || !x || state.stock[i] >= capacity(state) || state.wallet < x.wholesale) return state;
  return {
    ...state,
    wallet: state.wallet - x.wholesale,
    stock: state.stock.map((q, j) => (j === i ? q + 1 : q)),
    purchases: state.purchases + 1,
  };
}

/** One sold at one of its three prices, if it is in stock and the customer accepts it; otherwise the same state. */
export function sell(state: StallState, i: number, price: number): StallState {
  const x = STALL_ITEMS[i];
  if (!isValidStall(state) || !x || state.stock[i] <= 0 || !prices(i).includes(price) || !accepts(i, price)) return state;
  return {
    ...state,
    wallet: state.wallet + price,
    stock: state.stock.map((q, j) => (j === i ? q - 1 : q)),
    sales: state.sales + 1,
    earned: state.earned + price,
    profit: state.profit + price - x.wholesale,
  };
}

/** The next level, if it is not the last and there is money; otherwise the same state. */
export function upgrade(state: StallState): StallState {
  if (!isValidStall(state) || state.level >= MAX_LEVEL || state.wallet < upgradePrice(state)) return state;
  return { ...state, wallet: state.wallet - upgradePrice(state), level: state.level + 1 };
}
