# Logic

The rules that keep a business case standing when a board asks questions. No tool checks them. Read this before you write the first number, and again before you call the deck done. The slides in [patterns.md](patterns.md#board-deck) follow it and share one example: guided setup that halves customer churn.

## Start from a model

Compute every figure of the deck from one small table of base figures: volumes, prices, costs, growth, dates. Keep it beside the slides, for example in `model/` in the deck folder (a spreadsheet, a JSON file or a script). The CLI reads only `deck.json`, `slides/`, `themes/`, `assets/`, `styles.css` and `verso.config.*`, so it ignores that folder.

If a script writes the slide files, running it again overwrites every edit made by hand or in `verso edit`. Say so in your final message, and once people edit the slides, change figures in both places or let the script print figures only.

## Name the baseline

- Every percentage, saving and uplift says what it is measured against: today, the plan, or doing nothing.
- Doing nothing has a price. If the deck says that customers leave or costs rise, that trend runs through every slide, the "do nothing" row of the options table included. A row that shows $0 and nothing else is wrong: the yearly loss stands beside it.
- A gap against doing nothing is not growth against today. Where the two differ, show both.

Example: revenue is $90M and falls to $75M by 2028 if nothing changes. The plan reaches $94M. "Grows revenue by 25%" is wrong. "Reaches $94M: $4M above today, $19M above doing nothing" is right.

Before and after go into **one** table with the columns today, doing nothing and target, not into two tables side by side that repeat the same labels.

## Count every effect once

- An avoided loss is not added revenue. Name it "revenue protected", and never add it to a figure that is already measured against the loss.
- If a bridge includes an effect, the text beside it cannot add or subtract it again.
- When the baseline moves, both ends of the comparison move with it.
- Where the cause and the size of the fix do not match, explain it on the slide. If 64% leave for a reason you can fix and the plan keeps a quarter of them, say what happens to the rest.

## Gates that can fail

- A gate has to fail if the phase it tests added nothing. Write today's value, the plan and the gate side by side: a threshold that today's figures or an earlier phase already meet proves nothing.
- Say what break-even includes. One that covers the running cost and leaves out the investment is called "running break-even". A gate described as "above break-even" clears the full one, or names the one it uses.
- An early warning differs from the current pace. A trigger equal to today's rate always fires or never does.

- **Set all gates to their minimum at the same time** and compute the case again. It still has to clear the break-even the deck states. Thresholds that each break even only while everything else goes to plan do not protect the money.
- A gate measured on a part (pilot sites, the first cohort) needs a threshold computed for that part. Borrow the one of the whole only if the part has the same mix, and say so on the slide.
- When things get worse on their own, add a "No action" column between today and plan. A gate that beats no action but not today is a slower decline: say which one it has to beat.
- Ask how each measure could be met without the effect. "4,000 visits at the new clinic" is met by moving visits from the old one. Measure what is new: the total of both sites, or patients who are new to the group.
- Safety, legal and regulatory duties are never released by a commercial gate. Fund them whatever the gate says, and do them first. If one comes last, the slide gives the reason.

Example: the pilot brought sites to 95 orders a day. A gate of 90 for the next phase passes even if that phase does nothing. Ask for 110, or for 95 at the new sites alone.

### If we stop

The result of stopping after phase one is computed with the figures that would make us stop: the failed gate, not the plan. "If we stop we still earn $2M a year" is wrong when that $2M needs the results the pilot has just missed. Show what is spent, what is owed, what is still running, and the return at the failed value, which is often zero.

## Payback

- "Pays back in N" is the one-off cost divided by the net benefit a year, after running cost: $1.9M / $2.6M is nine months.
- With a ramp-up, read it from cumulative cash instead and count from the first spending. Give both when they differ, as the [cash slide](patterns.md#cash-and-payback) does.
- Payback names its baseline in the title or right beside it. When payback against today and against doing nothing differ, show both: against a falling baseline it always looks faster.
- **The funding need is real cash.** Compare a credit facility or a cash balance with the actual cash flow of the plan, starting from today's balance. Cash "against doing nothing" is a way to judge a plan, and no bank lends against it. If doing nothing burns $5M a year, a plan that is "$3M better" still needs $2M.
- The time until a site, a hire or a tool is productive is not payback. Call it "time to full output".
- If any slide uses a discount rate, every payback and total says "discounted" or "undiscounted".

## Dates that work

- The decision comes before the step that cannot be undone, with room for the notice it needs: offers, leases, termination periods, consultation. A gate on 30 June cannot control hires who start on 1 July.
- A measure needs time to show its effect. Yearly churn cannot be judged three months after launch. Use a measure that moves sooner (days to go live, losses by month 6) and say how it relates to the yearly one.
- A trigger moves in the same direction as the loss it is priced at. If the risk is priced as volume lost, "waiting time above 20 days" is a trigger only when the slide links the two.
- List every date in the plan, the gates, the risks and the decision, and check that they agree.

## Conditions and total commitment

- "Condition: none" is only true when nothing outside your control is open. Labour consultation, a regulator, a supplier, a hiring freeze or a budget elsewhere is a condition, and it stands on the decision slide.
- The ask shows the whole commitment: every tranche, later capital, and what is owed if you stop. "Release $0.4M" alone hides the $1.5M behind it.

## What stops

When a site, a team or a product is converted, merged or closed, a slide says what stops there: which activity, how much of it a year, where it goes, and how much is expected to be lost on the way. Use the loss rate the deck uses elsewhere, or say why this one differs. A plan that shows only what opens leaves the first question from the floor unanswered.

## One story about priorities

The "do first" quadrant of a matrix, the scores in the options table and the order of the phases agree. If phase one holds an idea that the matrix calls hard, move one of them or say why it goes first. "Three ideas are left out" means that the matrix shows exactly three outside the plan.

Diagnosis and money agree as well. If the cause named as the main problem gets the smaller share of the budget, the slide with the budget says why: it is cheaper to fix, or it is paid for elsewhere.

## Claims the evidence carries

- **Averages do not prove a claim about each item.** "Every site is too small" needs the largest site, or all of them. "Eight beds on average" proves nothing about any single one.
- **"Survives any single miss" names the misses.** Write "holds if any one of the five tested misses occurs", show their sizes, and check them against the break-even beside it: a tested miss that goes past the break-even cannot survive.
- **Assumptions that drive the case stand on a slide**: flat demand, the cost of disruption, a productivity figure with no benchmark. In `notes` they do not count.
- **Assumptions the plan leans on show their margin.** "Natural turnover absorbs the 120 posts" needs both numbers: 160 people leave in that time, so 40 are to spare.
- **Titles and agendas keep their word.** "Four questions" is followed by four questions, with question marks, not by four topics. A title in dollars stands over a chart in dollars, or the slide shows the step from one unit to the other ("0.1 days = $1.2M").

## What a board expects to see

- **Options**: doing nothing (costed), the proposal, and its strongest challenger. That is usually the proposal without its most expensive or riskiest part. Options nobody would choose make the choice look rigged.
- **Sensitivity**: cost overrun and delay as well as a smaller benefit, and the case where all of them happen.
- **The challenger under the same stress**: run every case for the runner-up too, and on a shorter horizon. The cheaper option often wins once the benefit falls short. If it wins anywhere, show where and say why the recommendation still stands, or change it. The [sensitivity slide](patterns.md#sensitivity) does this.
- **Risks**: for a regulated or labour-heavy programme the regulator, labour, delivery and reputation, each with a trigger and an owner.
