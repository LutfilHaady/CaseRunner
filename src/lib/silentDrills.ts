// Content for the silent drills. Only cases without a live version are used, so practising here spoils nothing.

export const STRUCTURES: { caseId: string; ideal: string[] }[] = [
  {
    caseId: "skylark-route",
    ideal: [
      "Revenue per flight: seats × load factor × fare, plus ancillaries",
      "Costs: variable per passenger, fixed per flight",
      "Breakeven load factor against forecast demand, including seasonality",
      "Competition: chance of entry and effect on fare and load",
      "Ways to improve: price, cost, aircraft size, extra revenue",
    ],
  },
  {
    caseId: "peakwell-acquisition",
    ideal: [
      "Standalone value: the target's growth, profit and market multiple",
      "Synergies: cost and revenue, less one-off costs, adjusted for risk",
      "Price: value to Peakwell versus asking price",
      "Risks: customers, key people, integration",
      "Deal structure: protect against the largest risks",
    ],
  },
  {
    caseId: "kinetix-growth",
    ideal: [
      "Size the gap: revenue today versus the 50% target",
      "Core business: more members or more spend per member",
      "New business: new products, new markets",
      "Compare options on revenue, profit, investment and risk",
      "Capacity and ability to execute",
    ],
  },
  {
    caseId: "lumo-cinemas",
    ideal: [
      "Ticket contribution: admissions × price × share kept",
      "Food and beverage contribution: admissions × spend × margin",
      "Fixed costs",
      "Compare each driver year on year, then explain why it moved (e.g. booking channel)",
      "Fixes, sized and checked for side effects",
    ],
  },
  {
    caseId: "parcelo-lockers",
    ideal: [
      "Market: population × parcels × share suitable for lockers × fee",
      "Competition: incumbent share and likely response",
      "Entry options: build or partner, with capex, share, running costs",
      "Economics: annual profit and payback for each",
      "Risks: price war, partner exclusivity",
    ],
  },
  {
    caseId: "arcadia-pharmacy",
    ideal: [
      "Buy: standalone value plus net synergies, against asking price",
      "Build: cost per store, ramp-up time, mature value",
      "Feasibility: sites, regulator, staff",
      "Compare value created and how fast",
      "Recommendation with conditions",
    ],
  },
  {
    caseId: "ledgerly-growth",
    ideal: [
      "Why growth stalled: new customers won versus customers lost",
      "ARR drivers: customers (acquisition, churn) × price",
      "Options: reduce churn, upsell, price, new market",
      "Compare on ARR gain, profit and risk",
      "Gap to doubling ARR",
    ],
  },
];

export const EXHIBITS: { caseId: string; exhibitId: string; context?: string; insight: string }[] = [
  { caseId: "skylark-route", exhibitId: "ex1", insight: "Each passenger contributes $100, so a flight breaks even at 90 passengers: a 50% load factor." },
  { caseId: "skylark-route", exhibitId: "ex2", context: "Breakeven load factor is 50%.", insight: "January, February and November fall below breakeven. Consider a reduced low-season schedule." },
  { caseId: "skylark-route", exhibitId: "ex3", insight: "Per flight: ancillaries +$1,080, lean turnaround +$500, fare rise +$360, larger aircraft +$300. Ancillaries first." },
  { caseId: "peakwell-acquisition", exhibitId: "ex1", insight: "Crunchwell grows about 21% a year with margin up from 10% to 12%. At 12× it is worth $72M, so $120M is a $48M premium." },
  { caseId: "peakwell-acquisition", exhibitId: "ex2", insight: "Run-rate synergies are $6.0M cost plus $4.5M profit from revenue (not $15M), with $10M one-off. The revenue part is the riskiest." },
  { caseId: "kinetix-growth", exhibitId: "ex1", insight: "Each gym needs about 1,560 members to break even and has 500 spare places. Extra members add $960 each a year with little extra cost." },
  { caseId: "kinetix-growth", exhibitId: "ex2", insight: "Filling gyms (about +$4.8M) and training (+$3.8M) make the profit. Kuala Lumpur adds revenue but roughly breaks even and needs $16M capex." },
  { caseId: "lumo-cinemas", exhibitId: "ex1", insight: "Profit fell from $12.5M to about $4.1M, mostly from lower F&B contribution rather than tickets." },
  { caseId: "lumo-cinemas", exhibitId: "ex2", insight: "Customers moved to an app that sells no food: app share rose from 20% to 60% and app customers spend $2.50 less." },
  { caseId: "parcelo-lockers", exhibitId: "ex2", insight: "Building earns more (about $6.6M a year, 3-year payback) than partnering (about $3.5M, 4 years), but its lockers would run near capacity." },
  { caseId: "parcelo-lockers", exhibitId: "ex3", insight: "Building invites a price cut, and a LockIt exclusive with KedaiMart would remove the partner option. Move on KedaiMart early." },
  { caseId: "arcadia-pharmacy", exhibitId: "ex2", insight: "Net synergies are about $4.7M a year (closures add only about $1M net), against $8M one-off." },
  { caseId: "arcadia-pharmacy", exhibitId: "ex3", insight: "Building is limited to about 25 sites and takes three years. Buying carries regulator and pharmacist retention risk." },
  { caseId: "ledgerly-growth", exhibitId: "ex1", insight: "Customers are flat because losses (6k) now equal wins (6k). Churn, not acquisition, is the problem." },
  { caseId: "ledgerly-growth", exhibitId: "ex2", insight: "Cutting churn adds about $6M ARR. The price rise adds nothing, and Indonesia is small and loss-making." },
];
