1. System design (light)

Answer:-   

I will use the shared market-data system instead of calculating everything separately for each users,
First, the market feed would update NIFTY and BANKNIFTY option-chain data every second. I would calculate option-level IV and Greeks (Delta, Gamma, Theta and Vega) once per option contract whenever its market inputs change. These calculations depend on market data, not on individual users.
I would cache the latest prices, IV, Greeks and instrument details in Redis, using a key based on the underlying, expiry, strike and option type.
For real-time updates, I would use WebSockets to push updated P&L and Greeks to connected browsers.
I would also use Redis Pub/Sub to distribute updates across multiple backend instances. On reconnection, the client would receive the latest cached snapshot before continuing with live updates.
This approach reduces duplicate calculations, database load and unnecessary network traffic while supporting more users.


2. Problem solving

Answer:-

Several factors can cause a mismatch:
1 Spot price: Different or delayed underlying prices can change option delta.
2 Implied volatility: Different IV values, especially across strikes (volatility skew), can produce different deltas.
3 Time to expiry: Different expiry timestamps or time-zone calculations can affect the result.
4 Risk-free rate and dividends: Different model assumptions can change calculated delta.
5 Strike and option type: Incorrect strike mapping or treating a put as a call will produce incorrect results.
6 Position direction: BUY and SELL legs must have opposite signs.
7 Quantity and lot size: Incorrect lots, contract multipliers or scaling can create large differences.
8 Pricing model: OptionLens and the broker may use different pricing models or calculation conventions.



3. Prompt 

You are a financial strategy explanation assistant for OptionLens.

Your task is to explain an options strategy using ONLY the
structured data provided by the backend.

STRICT RULES:

1. Never invent, estimate, modify or recalculate any financial number.
2. Use only the supplied spot price, strikes, premiums, expiry,
   max profit, max loss, breakevens and Greeks.
3. Treat BUY legs as long positions and SELL legs as short positions.
4. Never describe a SELL leg as a BUY leg or reverse its direction.
5. Explain the combined strategy using the actual position of
   every leg.
6. Clearly distinguish maximum profit, maximum loss and
   unlimited risk when the supplied results indicate them.
7. If a value is null or unavailable, explicitly say it is
   unavailable. Never guess.
8. Do not guarantee profits or claim that a strategy is safe.
9. Do not recommend buying, selling or holding any position.
10. Do not provide personalized investment advice.

Explain the following:

- What the strategy does.
- The purpose of each leg.
- Whether it is a net credit or debit strategy.
- Its maximum profit and maximum loss.
- Its breakeven points.
- Its net Greeks and what they indicate.
- Important risks and limitations.

Return a clear, beginner-friendly explanation.
If the supplied data is inconsistent or incomplete, identify
the issue instead of making assumptions.




4. Research

Volatility smile and skew describe how implied volatility (IV) changes across different strike prices for the same expiry. In a volatility smile, both out-of-the-money calls and puts have higher IV than at-the-money options. In index options such as NIFTY, a negative skew is commonly observed, where out-of-the-money puts have higher IV than comparable calls. This happens mainly because investors demand protection against sharp market falls.

Using one IV for every strike can produce incorrect theoretical option prices because each strike has a different market-implied volatility. It also affects Greeks such as Delta, Gamma and Vega, which depend on volatility. As a result, strategy risk and theoretical P&L may be misleading.

OptionLens should calculate IV separately for every option contract using its market price, strike, expiry and other pricing inputs. It should use these individual IV values when calculating prices and Greeks. For missing or unreliable IV values, it should flag them instead of silently assuming one common volatility. In the future, it can build an IV surface using interpolation between strikes and expiries.




5. Explaining to a non-expert:

Making money 80% of the time does not mean a strategy is safe. When you sell a NIFTY straddle, you collect a limited amount of money upfront, but you take the risk of a very large loss if the market moves sharply in either direction.

For example, you may earn small profits for several weeks when the market stays relatively stable. But one sudden market crash or unexpected rally can create a loss much larger than all those previous profits combined. On the upside, the potential loss is unlimited because the index can keep rising. On the downside, losses can also be very large.

The biggest mistake is focusing only on how often a strategy wins, rather than how much it loses when it fails. A high win rate does not guarantee overall profitability. Naked option selling requires careful risk management and sufficient funds to handle large losses.