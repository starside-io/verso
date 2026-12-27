# Logic

The rules that keep a business case standing when a board asks questions. No tool checks them. Read this before you write the first number, and again before you call the deck done. The slides in [patterns.md](patterns.md#board-deck) follow it and share one example: guided setup that halves customer churn.

## Start from a model

Compute every figure of the deck from one small table of base figures: volumes, prices, costs, growth, dates. Keep it beside the slides, for example in `model/` in the deck folder (a spreadsheet, a JSON file or a script). The CLI reads only `deck.json`, `slides/`, `themes/`, `assets/`, `styles.css` and `verso.config.*`, so it ignores that folder.

If a script writes the slide files, running it again overwrites every edit made by hand or in `verso edit`. Say so in your final message, and once people edit the slides, change figures in both places or let the script print figures only.

## Name the baseline

- Every percentage, saving and uplift says what it is measured against: today, the plan, or doing nothing.
- Doing nothing has a price. If the deck says that customers leave or costs rise, that trend runs through every slide, the "do nothing" row of the options table included. A row that shows $0 and nothing else is wrong: the yearly loss stands beside it.
- A gap against doing nothing is not growth against today. Where the two differ, show both.

Example: revenue is $48M and falls to $40M by 2028 if nothing changes. The plan reaches $50M. "Grows revenue by 25%" is wrong. "Reaches $50M: $2M above today, $10M above doing nothing" is right.

## Count every effect once

- An avoided loss is not added revenue. Name it "revenue protected", and never add it to a figure that is already measured against the loss.
- If a bridge includes an effect, the text beside it cannot add or subtract it again.
- When the baseline moves, both ends of the comparison move with it.
- Where the cause and the size of the fix do not match, explain it on the slide. If 64% leave for a reason you can fix and the plan keeps a quarter of them, say what happens to the rest.

## Gates that can fail

- A gate has to fail if the phase it tests added nothing. Write today's value, the plan and the gate side by side: a threshold that today's figures or an earlier phase already meet proves nothing.
- Say what break-even includes. One that covers the running cost and leaves out the investment is called "running break-even". A gate described as "above break-even" clears the full one, or names the one it uses.
- An early warning differs from the current pace. A trigger equal to today's rate always fires or never does.

Example: the pilot brought sites to 95 orders a day. A gate of 90 for the next phase passes even if that phase does nothing. Ask for 110, or for 95 at the new sites alone.

## Payback

- "Pays back in N" is the one-off cost divided by the net benefit a year, after running cost: $1.9M / $2.6M is nine months.
- With a ramp-up, read it from cumulative cash instead and count from the first spending. Give both when they differ, as the [cash slide](patterns.md#cash-and-payback) does.
- The time until a site, a hire or a tool is productive is not payback. Call it "time to full output".
- If any slide uses a discount rate, every payback and total says "discounted" or "undiscounted".

## Dates that work

- The decision comes before the step that cannot be undone, with room for the notice it needs: offers, leases, termination periods, consultation. A gate on 30 June cannot control hires who start on 1 July.
- A measure needs time to show its effect. Yearly churn cannot be judged three months after launch. Use a measure that moves sooner (days to go live, losses by month 6) and say how it relates to the yearly one.
- List every date in the plan, the gates, the risks and the decision, and check that they agree.

## Conditions and total commitment

- "Condition: none" is only true when nothing outside your control is open. Labour consultation, a regulator, a supplier, a hiring freeze or a budget elsewhere is a condition, and it stands on the decision slide.
- The ask shows the whole commitment: every tranche, later capital, and what is owed if you stop. "Release $0.4M" alone hides the $1.5M behind it.

## One story about priorities

The "do first" quadrant of a matrix, the scores in the options table and the order of the phases agree. If phase one holds an idea that the matrix calls hard, move one of them or say why it goes first. "Three ideas are left out" means that the matrix shows exactly three outside the plan.

## What a board expects to see

- **Options**: doing nothing (costed), the proposal, and its strongest challenger. That is usually the proposal without its most expensive or riskiest part. Options nobody would choose make the choice look rigged.
- **Sensitivity**: cost overrun and delay as well as a smaller benefit, and the case where all of them happen.
- **Risks**: for a regulated or labour-heavy programme the regulator, labour, delivery and reputation, each with a trigger and an owner.
