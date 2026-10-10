# Balancing information: research and proposed report

Research date: 2026-09-29. This is a report design, not an implementation or an analysis of actual game results. No source spreadsheets were supplied for this research. Recommendations below combine the current repository's data model with the cited research; numerical examples are hypothetical.

## 1. What the report should answer

The primary question is: **does drawing a plain Civilian give a player a reasonable chance to win, earn points, and enjoy the game, across the compositions actually played?**

Track three objectives separately:

1. **Outcome balance:** civilian team, mafia team, and Killer success rates by composition.
2. **Reward balance:** expected points per appearance for each team and role, especially plain Civilian versus Sheriff/Doctor and versus opponents.
3. **Civilian experience:** frequency of zero-point games, rewards when losing, and willingness to play Civilian again.

Plain Civilian and the civilian team are different entities. Under the current rules, Civilian, Sheriff, and Doctor share the same game outcome. Improving civilian-team win rate improves all three roles' outcomes. A Civilian-specific reward can close the role's points gap independently. Historical role win-rate differences within the same team can reflect different composition exposure or weighting; they do not establish that one teammate role independently wins more.

Do not collapse these objectives into one balance score. A points increase can fix a scoring disadvantage without changing actual wins. Nor should a scoring-only replay be presented as a forecast of future win rates.

Riot's published balance framework provides a useful precedent for separating player populations and treating measured power and frustration as related but distinct questions. Its numerical thresholds and champion-selection metrics are not directly transferable to randomly assigned Mafia roles. [Riot balance framework](https://www.leagueoflegends.com/en-us/news/dev/dev-champion-balance-framework/)

## 2. What the existing DATA contains

The current writer exports one row per player appearance:

| Columns | Use |
| --- | --- |
| Seat, Nick, Tbl, Game | Reconstruct games and participants within each source tab |
| Role | Infer team, game size, and full role composition |
| Pts | Actual awarded total, capped at 7 by the current writer |
| Night Pts | Combined active-role action points |
| Comp Pts, Comp Guess Pts | Compensation participation and prediction rewards |
| Win | Boolean participant success; includes Mafia/Killer draw success |
| Pens | Recorded penalties; the current writer does not subtract these from Pts |
| Death | Vote, Mafia, Killer, or blank; no death timing |

Current team mapping:

- Civilian team: Мирний (plain Civilian), Шериф (Sheriff), Лікар (Doctor).
- Mafia team: Мафія (Mafia), Дон (Don), Священик (Priest).
- Independent: Кіллер (Killer).

Current scoring creates identifiable structural differences: civilian-team and mafia outright wins award 3; Killer wins award 5; Mafia/Killer draws award 1.5 to both participating factions. Surviving mafia winners get another 1. Active roles can earn night-action points; plain Civilians cannot. Compensation and compensation-guess points are also available under the implemented rules.

These are facts about the **current code**, not proof that every historical spreadsheet used those rules. Rule versions are not exported. The report must distinguish recorded scores from reconstructed scores.

Code references: [DATA writer](src/gateway/GoogleSheetsWriter.ts), [scoring configuration](src/data/calculation/GameCalculationConfig.ts), [calculator](src/data/calculation/GameCalculator.ts), [team mapping](src/data/enums/GameRoleHelpers.ts), [dataset loader](src/gateway/BalancingDataLoader.ts).

## 3. Reconstruct compositions from the data

Use a game identity of `(spreadsheet ID, sheet ID, Tbl, Game)`. Retain source links for audit. The current loader returns URL, sheet name, and values; stable spreadsheet/sheet IDs would be a useful follow-up addition.

For each game:

1. Validate player rows and group by game identity.
2. Count distinct valid seats to infer observed player count.
3. Count each role and each team.
4. Build a stable composition key from the complete role-count vector, including zero counts for known roles.

Group primarily by **exact composition**, with player-count summaries above it. Derive counts from actual rows; do not encode “10 means these roles,” “12 means these roles,” or “14 means Killer.” A same-size game with two Mafias differs from one with one Mafia, even if the set of role names is identical. The user's typical 10/12/14-player formats should emerge as observed groups.

Compare both player count and role availability, but distinguish association from cause. If Doctor/Priest only appear in 12-player games, the data cannot isolate their effects from game size. If Killer only appears at 14, a 12-versus-14 comparison measures the whole format change. Report that limitation explicitly; estimate an isolated role-presence effect only where comparable compositions exist.

Quality rules for a future implementation:

- Deduplicate repeated URLs by spreadsheet ID, including different `gid` links to the same spreadsheet: each URL already loads all DATA tabs.
- Flag probable copied games across different files; do not silently merge genuinely separate games with similar participants/results.
- Validate headers, roles, numeric points, explicit booleans, and unique seats/participants. Blank scores are missing, not zero; blank Win is not false.
- Reject conflicting duplicate rows and inconsistent teammate outcomes from the affected calculations, showing exclusion counts and source locations.
- Keep all valid participants when reconstructing composition, even if a nickname is excluded from an individual leaderboard.
- Treat inferred player count as observed roster size. Missing players cannot always be detected from DATA alone; contiguous seats are not proof of completeness. Future expected-player-count metadata would resolve this.
- Parse dates only through a documented tab naming convention. Otherwise label periods by source, without guessing dates.

## 4. Recommended output tables

### A. Coverage and composition overview

One row per composition: player count, counts of all roles, team sizes, accepted games, player appearances, distinct players, source tabs/periods, and excluded or uncertain games.

This table makes the actual dataset visible before presenting conclusions. A role absent from a composition is **N/A**, not zero-point or zero-win.

### B. Team outcomes by composition

Show mutually exclusive outcome counts and percentages:

| Outcome | Inference from complete, consistent Win flags under current rules |
| --- | --- |
| Civilian win | All civilian-team members true; other teams false |
| Mafia win | All mafia-team members true; other teams false |
| Killer win | Killer true; both other teams false |
| Mafia/Killer draw | Mafia and Killer true; civilian team false |
| Unknown/inconsistent | Any other pattern, missing evidence, or incompatible historical rules |

Use **games**, not participant rows, as the denominator. A civilian-team victory counts once, regardless of how many Civilians were seated. Unknown outcomes have their own count and are excluded from classified-outcome denominators.

Show outright-win rate and draw rate separately. An additional success rate may include draws, matching current Win semantics, but label it explicitly: faction success rates can sum above 100%. Do not silently count a draw as either a full outright win or half a win.

For two-team games, 50/50 is a reasonable reference, with the desired civilian-team target left configurable. Deliberately pushing civilian wins above 50% trades away opponent wins. With Killer, neither automatic 50/50 nor automatic one-third targets follow from the data. Agree on faction targets and draw treatment for those compositions before labeling them balanced.

### C. Team rewards by composition

For each team show:

- Mean and median Pts per player appearance, plus lower/upper quartiles.
- Mean Pts on outright wins, draws, and losses, with counts for each.
- Mean team-total points per game and mean team points per seat per game.
- Share of awarded points alongside share of occupied seats.

Per-appearance points are the main fairness comparison. Equal total team points would disadvantage individual members of the larger team. Point share divided by seat share gives a useful descriptive index: 1 means equal points per appearance to the entire included population, not automatically the correct design target.

### D. Role rewards by composition

Rows: every observed role in each composition. Columns:

| Metric | Why it matters |
| --- | --- |
| Appearances, distinct games, distinct players | Exposure and uncertainty |
| Mean, median, quartiles of Pts | Typical reward and its spread |
| Zero-point rate | Frequency of unrewarded appearances |
| Mean points on wins/draws/losses | Dependence on team outcome |
| Mean Night/Comp/Comp Guess Pts | Available sources of reward |
| Fraction at the 7-point cap | Whether extra rewards may be clipped |
| Mean gap versus plain Civilian | Direct size of role reward advantage |

Define each comparison's denominator. Use appearance-weighted averages for “a random role appearance”; an optional equal-player-weighted view answers a different question and should be labeled separately.

Show components as recorded, but do not present them as a clean additive breakdown of Pts. Night and compensation components are stored before the final total cap. Consequently `Pts - Night Pts - Comp Pts - Comp Guess Pts` is not a reliable estimate of win/survival points, especially at the cap.

### E. Civilian focus

Within every composition report:

1. Civilian-team outright-win rate and uncertainty.
2. Plain Civilian points, loss points, and zero-point rate.
3. Sheriff-minus-Civilian and Doctor-minus-Civilian mean points gaps.
4. Mafia-team and Killer mean points gaps versus Civilian.
5. Compensation frequency and mean compensation reward.
6. Scenario changes to these numbers, alongside effects on other roles.

The within-game gap `mean(Pts for active civilian-team roles) - mean(Pts for plain Civilians)` is particularly useful: teammates share the outcome and composition. Average those paired gaps over games; also show Sheriff and Doctor separately. This helps separate reward opportunities from team success, although role assignment and player skill can still confound it.

Death categories can be descriptive supplements. Blank Death is not reliable survival evidence because the calculator also returns blank when it cannot identify a cause. Comp Pts is compensation evidence, not a guaranteed timestamp for a first-night death. Do not claim survival rates or time spent alive from these fields alone.

### F. Composition and period comparisons

Provide compact matrices for civilian-team win rate, Civilian mean points, Civilian zero-point rate, and active-role points gaps, indexed by player count and composition.

For pooled comparisons over time, show both raw and composition-standardized figures. For example, use fixed weights over compositions present in both periods: `standardized mean = sum(weight[c] * mean[c])`. Disclose weights and common coverage; do not impute absent formats as zero. This prevents a shift toward a different format from masquerading as an improvement within formats.

## 5. Uncertainty and player effects

Put sample counts next to every rate or mean. For team outcome rates, use 95% Wilson intervals rather than the simple normal approximation, particularly for small samples or near-zero rates. These are marginal intervals for individual outcome categories, not a simultaneous confidence region. NIST documents Wilson intervals and their advantages over the basic Wald approach. [NIST proportion intervals](https://www.itl.nist.gov/div898/software/dataplot/refman1/auxillar/propconf.htm)

For points gaps, resample whole games for bootstrap intervals so teammates stay together. Repeated players across games create further dependence; where adequate session metadata exists, use session-level resampling as a sensitivity check. Advanced analysis can model or bootstrap player and game clustering jointly. This recommendation applies clustered-inference principles to this dataset. [MacKinnon, Nielsen and Webb, multiway bootstrap](https://arxiv.org/abs/1703.03043)

Do not use “30 games” as a universal enough-data threshold. Label wide intervals as inconclusive and display a practical target band chosen before interpreting results. Flag a clear imbalance when the uncertainty interval lies outside that band; an interval overlapping the target is not proof of balance.

For larger datasets, consider partial pooling across compositions and a player-adjusted points model with role, composition, role-by-composition effects, player effects, and period/rule version. Report it alongside raw figures. Sparse groups benefit from regularization, but pooling should not erase real composition differences. [Gelman, Hill and Yajima, multilevel comparisons](https://arxiv.org/abs/0907.2478)

A player's observed points are themselves affected by role/scoring advantages, so current total score is not a clean skill control. Same-player comparisons across roles can help when there is sufficient overlap, but are still observational. Never train a skill estimate on the same game's outcome and then use it to explain that outcome.

## 6. Scoring scenarios worth evaluating

Start with changes specific to **plain Civilian**, rather than increasing `civilianWinPoints`, which currently applies to Sheriff and Doctor too.

| Candidate | Intended effect | Tradeoff to inspect |
| --- | --- | --- |
| Flat Civilian bonus per appearance | Raises average rewards and reduces zero-point games | Rewards participation regardless of contribution |
| Additional Civilian win bonus | Rewards collective victory while closing role gap | Leaves losing Civilian games unrewarded |
| Small base bonus plus win bonus | Helps losses while retaining victory incentive | Requires choosing two parameters |
| Civilian-only minimum score | Targets the worst reward outcomes | May flatten differences among low-scoring performances |
| Contribution rewards | Recognizes discussion/voting skill | Current DATA lacks the required evidence; incentives may encourage point farming |

For each candidate, show before/after Civilian mean, median, zero-point rate, gap to each role, total points per game, and cap-hit rate, separately by composition. Also show changes in team point shares and, if later relevant, season rankings under the actual ranking formula.

For a non-negative additive bonus `b` under an unchanged 7-point cap, `newPts = min(7, recordedPts + b)` supports an exact mechanical replay if recorded scores used that cap. A win-only bonus applies only to qualifying plain Civilian wins. These replays hold actions and outcomes fixed.

As a rough uncapped starting value, choose a declared target mean `T` and estimate `b = max(0, T - civilianMean)`. For a win-only bonus, divide the desired mean increase by Civilian win frequency; it is undefined at zero wins. Recompute capped row-level outcomes before accepting either estimate. The target might be parity with active civilian-team roles, or a deliberately chosen Civilian premium; neither is a fact discoverable from historical scores.

General rescaling of night-action coefficients, reducing existing components, changing the cap, or reconstructing historical survival bonuses cannot reliably be replayed from the current export alone. Combined components, missing events, and clipping lose information. Such scenarios require raw game actions or richer exported components and known scoring versions.

A general configuration override is therefore not supported by the current balancing report. DATA contains the final capped `Pts`, combined `Night Pts`, compensation totals, role, and `Win`, but it does not contain the underlying action events or a complete uncapped component breakdown. In particular, a score already capped at 7 cannot reveal how many points were clipped; `Night Pts` does not distinguish the different rewarded actions; and a blank Death value is not reliable proof that a mafia player survived. Limited hypothetical adjustments could be estimated, but they would not be a faithful recalculation of the same games.

## 7. How to pursue more civilian wins

Use this report to locate compositions with poor civilian-team outcomes, then trial gameplay changes within those compositions. The output can identify which formats warrant attention; observational DATA cannot establish which new rule will improve wins or by how much.

Compare one declared gameplay change at a time, keeping composition comparable and role assignment procedures consistent. Where practical, alternate or randomize rule versions at the whole-game or session level, never separately for players sharing a game. Record rule version and session. Evaluate changes within composition before pooling, and watch mafia/Killer outcomes as well as civilian outcomes.

Evaluate scoring changes separately or explicitly record their combination with gameplay changes. Extra points might alter future behavior, but a historical replay cannot measure that behavioral response.

To test the actual dissatisfaction problem, add a brief optional post-game measure: “I would be happy to receive this role again,” plus perceived influence and reward fairness. Link responses to role/composition and report response counts. Research on game engagement emphasizes competence, autonomy, and relatedness; applying that research here suggests that more points alone may not resolve lack of perceived agency. This is a design hypothesis, not evidence about this club's players. [Przybylski, Rigby and Ryan, A Motivational Model of Video Game Engagement](https://selfdeterminationtheory.org/SDT/documents/2010_PrzybylskiRigbyRyan_ROGP.pdf)

## 8. Recommended first release and later additions

**First release:** coverage/quality summary; composition-derived groups; team outcome table with draws and intervals; team and role point distributions; and Civilian-focused paired gaps. Keep all targets explicit and show N/A for unavailable metrics.

**Later:** composition-standardized period comparisons, player-adjusted models, controlled rule-change comparisons, and role satisfaction responses.

Useful future export fields: stable game ID, game date/session, expected player count, explicit GameResult, scoring/rule version, explicit survival and elimination round, uncapped total, separate win/survival/action components, and role assignment method. These are recommendations only; no export or scoring changes are included in this research.

The first implementation should answer **where Civilians are disadvantaged, how large the disadvantage is, and which scoring adjustments address it across the observed compositions**. Choosing target win rates, target point gaps, and actual rule changes remains a design decision informed by those results.
