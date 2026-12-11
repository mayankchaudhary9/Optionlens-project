# Part B – Review of AI-Generated Trading Code


```
type Fill = {
  id: string;
  symbol: string; // e.g. 'NIFTY 29DEC 24000 CE' or 'BANKNIFTY 30DEC 52000  PE'
  side: 'BUY' | 'SELL';
  lots: number;
  price: number; // premium per unit
  time: string; // from the broker API, e.g. '2026-12-01T09:20:15+05:30'
};
type Position = { symbol: string; qty: number; avgPrice: number; realised: 
number };
const LOT_SIZE = 75;
const BROKERAGE_PER_ORDER = 20; // rupees
const STT_RATE = 0.001; // illustrative rate on premium turnover
export function buildPositions(fills: Fill[]): Map<string, Position> {
  const positions = new Map<string, Position>();
  for (const f of fills) {
    const qty = f.lots * LOT_SIZE;
    const signed = f.side === 'BUY' ? qty : -qty;
    const pos = positions.get(f.symbol) ?? { symbol: f.symbol, qty: 0, 
avgPrice: 0, realised: 0 };
    if (pos.qty === 0 || Math.sign(pos.qty) === Math.sign(signed)) {
      // opening or adding to a position
      pos.avgPrice = (pos.avgPrice + f.price) / 2;
      pos.qty += signed;
    } else {
      // reducing a position
      const closing = Math.min(Math.abs(signed), Math.abs(pos.qty));
      pos.realised += (f.price - pos.avgPrice) * closing;
      pos.qty += signed;
    }
    positions.set(f.symbol, pos);
  }
  return positions;
}
export function dayPnl(fills: Fill[], ltp: Record<string, number>) {
  const positions = buildPositions(fills);
  let realised = 0;
  let unrealised = 0;
  let charges = 0;
for (const p of positions.values()) {
realised += p.realised;
unrealised += (ltp[p.symbol] - p.avgPrice) * p.qty;
}
for (const f of fills) {
const turnover = f.price * f.lots;
charges += BROKERAGE_PER_ORDER;
charges += turnover * STT_RATE;
}
}
const total = realised + unrealised - charges;
return {
realised: Math.round(realised),
unrealised: Math.round(unrealised),
charges: Math.round(charges),
total: Math.round(total),
}
```



## 1. Introduction

This review examines the given TypeScript code used to calculate trading positions, realised profit/loss, unrealised profit/loss and trading charges.

The code is intended to process option trading records (fills) and calculate the trader's overall P&L.

However, it contains several calculation and logic mistakes. These mistakes can show incorrect quantities, average prices, profits, losses and charges.

I have identified the following issues.

## 2. What Does the Code Do?

The code contains two main functions.

### A. buildPositions()

This function takes a list of BUY and SELL trades and creates a position for each option contract.

It tries to:
- Calculate the total quantity using the number of lots and lot size.
- Identify whether a trade opens, increases or reduces a position.
- Calculate the average entry price.
- Calculate realised profit or loss when an existing position is closed.

### B. dayPnl()

This function uses the positions created by `buildPositions()` to calculate the daily P&L.

It calculates:
- **Realised P&L:** Profit or loss from quantities that have already been closed.
- **Unrealised P&L:** Profit or loss on quantities that are still open, based on the latest market price (LTP).
- **Charges:** Brokerage and STT.
- **Total P&L:** Realised P&L + Unrealised P&L - Charges.

The overall idea is correct, but the implementation has important problems.

## 3. Bugs Found

### Bug 1: Incorrect average price for the first trade

**Problematic code:**

pos.avgPrice = (pos.avgPrice + f.price) / 2;

When a new position is created, its average price is initially zero.

For example, if a trader buys one lot at ₹100, the code calculates:

(0 + 100) / 2 = ₹50

The correct average price should be ₹100.

**Impact on trader:** The application displays an incorrect entry price, which also makes unrealised P&L incorrect.




### Bug 2: Incorrect average price when adding more lots

The code uses a simple average instead of a quantity-weighted average.

For example:
- Buy 1 lot at ₹100.
- Buy 2 lots at ₹120.
- Lot size = 75.

The correct average price is:

((75 × 100) + (150 × 120)) / 225 = ₹113.33

The code does not consider how many units were purchased at each price.

**Impact on trader:** The displayed average price and unrealised P&L can be incorrect, especially when different quantities are traded at different prices.




### Bug 3: Incorrect realised P&L when closing a short position

**Problematic code:**

pos.realised += (f.price - pos.avgPrice) * closing;

This calculation assumes the existing position is a BUY position.

For a SELL position, the calculation must be reversed.

Example:
- Sell 1 lot at ₹100.
- Buy it back at ₹80.
- Lot size = 75.

Correct profit:

(100 - 80) × 75 = ₹1,500

For a short position, the code uses the wrong direction for the calculation.

**Impact on trader:** A profitable short-option trade can be displayed as a loss, or the reported P&L can otherwise be incorrect.




### Bug 4: Incorrect handling when a position changes direction

Suppose:
- Buy 1 lot at ₹100.
- Sell 2 lots at ₹120.
- Lot size = 75.

The SELL trade closes the existing BUY position and opens a new SELL position.

The correct result should be:
- Realised profit = ₹1,500.
- Remaining position = 1 lot SELL.
- New average entry price = ₹120.

The code changes the quantity but does not reset the average price for the newly opened position.

**Impact on trader:** The remaining short position gets an incorrect average entry price, causing future P&L calculations to be wrong.




### Bug 5: Hardcoded lot size

**Problematic code:**

const LOT_SIZE = 75;

The code assumes that every option contract has a lot size of 75.

However, lot sizes can differ between instruments and can change over time.

**Impact on trader:** The application may calculate incorrect quantities, realised P&L and unrealised P&L for contracts with different lot sizes.

**Suggested improvement:** Get the correct lot size from instrument or contract metadata instead of using one fixed value.




### Bug 6: Incorrect turnover calculation

**Problematic code:**

const turnover = f.price * f.lots;

The calculation does not multiply the premium by the lot size.

Example:
- Premium = ₹100.
- Lots = 2.
- Lot size = 75.

Correct premium turnover:

100 × 2 × 75 = ₹15,000

The code calculates only ₹200.

**Impact on trader:** Charges calculated from turnover will be much lower than the correct amount.




### Bug 7: Brokerage charged for every fill instead of every order

**Problematic code:**

charges += BROKERAGE_PER_ORDER;

The code adds brokerage for every fill.

However, one order can be executed in multiple partial fills. Those fills may belong to the same order.

Example:
- One order is executed in three separate fills.
- Brokerage per order = ₹20.

Expected brokerage under a per-order fee model = ₹20.

The code calculates ₹60.

**Impact on trader:** Brokerage may be counted multiple times, making total charges too high and net profit too low.

**Suggested improvement:** Use the broker's order ID to identify fills belonging to the same order and apply the actual brokerage rules.




### Bug 8: STT applied without checking the transaction side

**Problematic code:**

charges += turnover * STT_RATE;

The code applies the same STT calculation to every fill without checking whether it is a BUY or SELL transaction.

For Indian exchange-traded options, STT treatment depends on the transaction type and applicable rules.

**Impact on trader:** The application may calculate incorrect taxes and display an incorrect net P&L.

**Suggested improvement:** Calculate STT according to the applicable rules for each transaction type. Keep charge rates configurable because tax and broker charges can change.

### Bug 9: Fills are not processed in chronological order

The code processes fills in the order they are received:

for (const f of fills) {

It does not check or sort the trades by their execution time.

For example, a closing trade may be processed before the opening trade if the broker data arrives in a different order.

**Impact on trader:** Average prices, realised P&L and open quantities may be calculated incorrectly.

**Suggested improvement:** Process fills in execution-time order and use a stable tie-breaker, such as execution ID, when timestamps are equal.





## 4. Severity Ranking

I would rank the issues in the following order based on their potential impact on trading results.

| Priority | Bug | Severity |
|---|---|---|
| 1 | Incorrect realised P&L for short positions | Critical |
| 2 | Incorrect average price for the first trade | Critical |
| 3 | Incorrect weighted average price | High |
| 4 | Incorrect position reversal handling | High |
| 5 | Incorrect turnover calculation | High |
| 6 | Hardcoded lot size | High |
| 7 | STT applied without checking transaction side | High |
| 8 | Brokerage charged per fill | Medium |
| 9 | No chronological ordering of fills | Medium |




### Most Dangerous Bug

I consider the incorrect realised P&L calculation for short positions the most dangerous issue.

Option sellers often make money when they close a short position by buying the option back at a lower price.

If the application calculates this incorrectly, the trader may see the wrong profit or loss.

This can affect trading decisions, risk monitoring and confidence in the application.

## 5. Unit Test for the Most Dangerous Scenario

The following Jest test checks whether closing a short position at a lower price produces a profit.

**Test file:** `build-positions.spec.ts`

```ts
import { buildPositions } from './build-positions';

describe('buildPositions', () => {
  it('should calculate profit when a short position is closed at a lower price', () => {
    const fills = [
      {
        id: '1',
        symbol: 'NIFTY 29DEC 24000 CE',
        side: 'SELL' as const,
        lots: 1,
        price: 100,
        time: '2026-12-01T09:20:00+05:30',
      },
      {
        id: '2',
        symbol: 'NIFTY 29DEC 24000 CE',
        side: 'BUY' as const,
        lots: 1,
        price: 80,
        time: '2026-12-01T09:25:00+05:30',
      },
    ];

    const positions = buildPositions(fills);
    const position = positions.get('NIFTY 29DEC 24000 CE');

    expect(position?.qty).toBe(0);
    expect(position?.realised).toBe(1500);
  });
});
```

**Expected result:**

The trader sells 75 units at ₹100 and buys them back at ₹80.

Profit = (100 - 80) × 75 = ₹1,500.

The test should pass after the position calculation is corrected.

**Note:** The supplied code also has the first-average-price bug. Therefore, this test currently fails because of multiple calculation problems. It tests the expected short-position closing result, but the average-price issue must also be fixed before the short P&L calculation can be tested independently.

## 6. AI Usage Disclosure

I used AI assistance to understand the supplied code, identify possible calculation mistakes and organize the code review.

I did not treat every AI-generated suggestion as automatically correct. I checked the calculations using small BUY and SELL trade examples and compared the expected trading results with the code's logic.

I also used AI to help prepare the Jest test scenario. The findings and examples should be verified against the final implementation and applicable broker charge rules before being treated as production-ready.

## 7. Conclusion

The supplied code has multiple problems in position management, average price calculation, realised P&L and charge calculation.

These issues can cause a trading application to show incorrect results, which may lead users to make decisions based on unreliable information.

The position calculation and P&L logic should be corrected and covered with unit tests before this code is used in a real trading application.