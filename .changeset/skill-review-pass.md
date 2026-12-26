---
"@starside-io/verso-cli": minor
"@starside-io/verso-layouts": patch
---

Decks that hold up under questions, from the first live runs of the author and reviewer agents.

- `verso validate` warns about titles of one or two words (`title-not-sentence`), lists that are really data (`numbers-as-bullets`) and section labels that change on nearly every slide (`kicker-inconsistent`).
- The skill covers two registers, board deck and keynote, with worked slides for summaries, gates, risks and decisions, and a review checklist that starts with the numbers and the logic.
- The author agent reviews its deck before it reports, and lists commitments to confirm. The reviewer separates deck content, tool defects and skill gaps, and gives a score.
- `quad` no longer recommends itself for risks, and `timeline` and `roadmap` say more clearly which one fits a plan.
- `verso init --template blank` creates empty `slides/` and `assets/` folders.
