# Evidence weights and uncertainty from independent runs

These are two **separate** dimensions and the UI never combines them:

- **Evidence strength** = how well the references support the answer (a property of the science).
- **Consistency across runs** = how often independent AI runs agreed (a property of the AI's judgement).

## Evidence-weight rubric (`src/modules/evidence/rubric.ts`)

Reference weight (0–100) = **Quality** (0–50) + **Directness** (0–50).

| Quality (source type) | Points |
| --- | --- |
| Peer-reviewed primary research | 50 |
| First report / disease note | 40 |
| Review / book chapter / compendium (CABI, EPPO) | 30 |
| Official agency source / database (APHIS, NASS, EPA) | 30 |
| Grey literature (thesis, extension page, website) | 10 |

| Directness | Points |
| --- | --- |
| Direct: focal species, passage states the fact the answer depends on | 50 |
| Partial: focal species, partial support (one host or region, indirect) | 30 |
| Related organism: congener or related species only | 15 |
| Background only | 0 |

Bands: **Strong ≥ 75** (green), **Moderate 50–74** (yellow), **Weak < 50** (red).

Question evidence strength = mean of the best 3 supporting weights × quantity factor (1 ref 0.6, 2 refs 0.8, 3+ refs 1.0).
Consistency is shown as a separate "mixed" flag when any reference qualifies or contradicts the answer.
"We could find no evidence" answers are shown grey ("No evidence found"). OPEP accepts absence of evidence.
"Expert judgement suggested" is shown for weak, mixed or unsupported questions.

The four axes follow the project's evidence design: quality and directness per reference, quantity and consistency per question.
The analyst can exclude a reference ("does not support this question"), change its directness or stance, and comment. Scores update at once and every change is logged.

In v1, source type is classified from the citation text, and directness and stance from where the citation appears in the cleared evidence text.
These are heuristics shown as AI judgements that the analyst can correct. A live Evidence Extractor will assign them per passage.

## Independent runs (`src/modules/uncertainty/`)

- The agent answers each question `RUNS_PER_QUESTION` times (10) in independent runs.
- The UI shows the share of runs per uncertainty label (negl, low, mod, high, max) and per answer.
- **Consensus rule:** suggested answer = most frequent answer. Suggested label = most frequent label, with ties going to the more uncertain label.
  Alternates and explanation come from runs that gave the suggested answer.
- **Agreement:** Strong when ≥ 80% of runs share both answer and label. Weak when either share is < 60%. Moderate otherwise.

In v1 the runs are **simulated**: their spread is synthetic and widens with the analyst's recorded uncertainty in the cleared assessment.
They show the interface, not real AI behaviour.
