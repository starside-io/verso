# Review

The checklist for a finished draft. The author applies it before calling a deck done, the reviewer applies it with fresh eyes. `verso validate` and `verso snapshot` find none of what stands under "Numbers and logic" and "The business case", and that is where the costly mistakes are.

Read the slides in order, with their `notes`, in the JSON and in the images. Write down every number, threshold and promise as you go. Then work through the list.

## 1. Numbers and logic

- **Recompute every headline number** from the deck's own data: totals, shares, growth rates, paybacks, multiples, the bars of a bridge. Write the sum down, do not estimate it. The same figure is the same on every slide and in `notes`.
- **Hold every threshold against the analysis.** Take each gate, target, stop rule and recommendation, and compare it with the sensitivity, options and risk slides. If the case breaks even at 150 orders a day, a gate that releases money at 90 is wrong. If the best comparable product reached 52% adoption, a plan that needs 57% has to say why.
- **Each title is the conclusion its own slide proves.** Cover the title, read the table or chart, and say what it shows. If the table argues for another option, change the title or the analysis, never only the wording.
- **Say what is cash and what is not.** Hours saved, avoided cost and revenue are not cash. A multiple that adds staff time to money ("8x return") has to say so on the slide, or be recomputed on cash alone.
- **Compare like with like**: same period, same base, same unit, one-off against yearly.

## 2. The business case

For a deck that asks for money or a decision. The reasoning behind each check is in [logic.md](logic.md). Write the answer down for each one, with slide ids.

- **Baseline.** What is each percentage or uplift measured against? If the deck says things get worse on their own, does "do nothing" carry that trend on every slide, the options table included, or does it look free there? Is a gap against doing nothing sold as growth against today?
- **Double counting.** Is an avoided loss added to revenue, or an effect counted in a bridge and again in the text beside it? Did both ends of each comparison move with the baseline?
- **Gates.** Set the phase to zero effect: does its gate still pass? Compare each gate with today's value and with what earlier phases deliver. Does break-even include the investment, and which break-even does "above break-even" mean? Would each warning trigger fire at today's rate?
- **Payback.** Divide the one-off cost by the net benefit a year, and check it against cumulative cash. Is "payback" really the time to become productive? With a discount rate anywhere, is every total labelled discounted or undiscounted?
- **Dates.** List them from plan, gates, risks and decision. Do they agree, does each decision come before the irreversible step with room for notice, and has each measure had time to show its effect?
- **Conditions.** List what the plan depends on and does not control. Does the decision slide show each one, or say "none"? Is the total commitment in the ask, with every later tranche?
- **Priorities.** Do the matrix, the options scores and the phases put the same things first? Count what the text says is left out.
- **Completeness.** Is the strongest challenger among the options (the proposal without its costliest or riskiest part)? Does the sensitivity test cost overrun, delay and all misses together? Do the risks cover regulator, labour, delivery and reputation where they apply? Is a gap between the size of a cause and the size of its fix explained?

## 3. What the slide does not say

- Read the `notes` of every slide. Method and delivery cues belong there. A caveat, a condition or a definition that would change the decision belongs on the slide: "break-even excludes central costs", "only if the safety case is signed".
- Ask of every plan: what has to be true, and does a slide show it?

## 4. Several audiences

- List the slides, risks, failed tests, conditions and numbers per path, side by side.
- A material risk, a failed test or a condition that one audience sees must not be missing for another. It may be shorter there, not absent.
- The ask, the dates and the amounts agree across paths. Every path tells a complete story on its own.

## 5. Storyline and titles

- Only the titles, in order: do they tell the whole story, answer first? Which one is a topic, a repeat, or out of place?
- In a board deck the slide after the cover is the executive summary, and the last one is a decision or the next steps.
- Titles take at most two lines, with no single word on the last one.

## 6. Evidence and charts

- Every slide with a chart, a table or a figure has a `source`. Invented data is labelled as illustrative, an invented quote in its attribution.
- The kind fits the message, and the highlighted mark is the one in the title. Units are shown and the order means something. A title about pace has a chart of the change per period, not of the level.
- Color does not call good news bad: a decrease in cost or churn is not drawn as a loss.
- A target or a break-even is a `reference_lines` entry, not a series that repeats one number.
- Every chart has its "so what" beside or below it, unless the slide is a keynote slide whose title says it all.

## 7. Layout and fit

Open **at full size** every slide with a chart, a table or a diagram, and every slide with a snapshot warning. Thumbnails hide the defects that matter.

- `overflowPx` 0 and `fitScale` 1 on every slide. `fillRatio` as described in [validation.md](validation.md#verso-snapshot---json).
- One-line bullets separated by more than twice their own height: the list is too short for its space. Add a block that earns its place, or choose another layout.
- Columns that end at different heights, cells with different line counts, labels that touch or overlap.
- Orphans in table cells, column labels and chart labels: one short word alone on the last line, or a unit cut off from its number. No tool reports them.
- No layout three times running, none on more than about a third of the deck.
- Risks stand in a table, not in four boxes. A plan with lists per phase is a `roadmap`.

## 8. Text and consistency

- Parallel bullets, at most five, that do not repeat the title. Bold on the key phrase only.
- `header` values: list them in order. The same words stand on all slides of one part, three to five parts in all, not counting the summary ("Recommendation") and the decision. A kicker that changes on every slide tracks nothing.
- One term for one thing, one number format, one use of cards, icons and tones.
- No typos, no em-dashes, no sample text, no leftover `{{braces}}`.

## 9. Promises made on the user's behalf

List every date, guarantee, name, threshold and commitment that the source material does not contain: "no jobs are cut", "live by 1 April". They may stand in the draft, but the final message has to name each one under **Confirm before presenting**.

## Severity

| Level | Meaning |
| --- | --- |
| **Must fix** | Wrong, misleading or cut off. A number that does not add up, a title its slide does not prove, a gate below break-even or one that cannot fail, a baseline that changes between slides, an effect counted twice, dates that contradict each other, a total commitment left out of the ask, a decisive condition only in `notes`, `overflowPx` above 0. |
| **Should fix** | Weakens the argument or looks careless. No strong challenger among the options, a sensitivity without cost overrun or delay, a missing "so what", a weak layout, `fitScale` below 1, kickers that track nothing. |
| **Nice to have** | Polish. |

A draft is done when no "must fix" and no "should fix" is left.
