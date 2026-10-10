# Suggested plots for the balancing dataset

These visualizations are implemented on the generated **Balancing plots** sheet. They use the current DATA export and balancing analysis; no spreadsheet results were loaded for this document. Scoring overrides and bonus previews are outside scope.

## Recommended starting set

Start with these five views, in this order:

| Plot | Main question |
| --- | --- |
| Team outcome distribution | Which factions win in each format? |
| Role points distribution | Does drawing Civilian usually mean earning fewer points? |
| Civilian zero-point rate | How often does a Civilian game produce no reward? |
| Active-role versus Civilian paired points gap | How much more do active teammates earn in the same games? |
| Role-by-composition points heatmap | Which reward gaps depend on available roles or player count? |

The outcome plot covers game balance; the other four explain the Civilian reward experience. Keeping both visible avoids interpreting a scoring advantage as a higher chance of winning.

## Grouping and denominators

Use the existing three report scopes:

- **All games:** overall overview, with the composition mix disclosed.
- **R groups:** presence of non-Civilian roles, including ordinary Mafia; ignore player count and role quantities.
- **C groups:** exact counts of every role, including Civilians.

Offer player count as an additional breakdown within R groups. An R group can contain several game sizes and different numbers of Mafia; it does not isolate a single rules change.

Use accepted player appearances for reward distributions. Use classified games for outcomes, counting each game once. Unknown outcomes can remain in unconditional points plots, but must be excluded from win/draw/loss comparisons. Display games and appearances separately where both matter. Use the same validation and duplicate-link handling as the report.

## 1. Team outcome distribution

**Form:** horizontal 100% stacked bars, one per C or R group; show the all-games bar separately above them.

- Horizontal axis: percentage of classified games, 0–100%.
- Segments: Civilian win, Mafia win, Killer win, Mafia/Killer draw.
- Label each bar with classified game count; list unknown outcome count beside it.
- Treat a draw as its own outcome, so the four segments sum to 100%.

This shows whether the civilian team loses ground when a role set or player count changes. It also makes Killer's impact on the observed outcome mix visible.

Do not stack faction **success** rates: a Mafia/Killer draw gives success to both factions, so those rates can sum above 100%. In this plot, Killer-win share uses all classified games in the displayed group, including games without Killer. That is the share of all outcomes, not Killer's win probability when present.

**Companion view:** a point-and-interval plot of civilian-team outright-win rate by group, using the existing Wilson 95% intervals. It shows whether apparent differences are precise enough to investigate. A 50% line is a reference for two-faction games, not an automatic target for every format.

## 2. Role points distribution

**Form:** one small frequency chart per role, using the same axes and score buckets across roles. For a simpler first implementation, use one role-by-score heatmap.

- Horizontal axis: recorded Pts.
- Vertical axis: percentage of appearances for that role, not raw counts.
- Show the mean, median, and number of appearances beside each role.
- Keep plain Civilian first, followed by Sheriff, Doctor, Mafia, Don, Priest, Killer.

For a small number of distinct scores, use exact score values. Otherwise use fixed, explicitly labeled bins shared across all roles; preserve fractional scores such as 1.5. Never round scores to integers before counting. If historical scores exceed 7, include them rather than clipping the chart to the current cap.

This reveals differences a mean hides: frequent zeroes, a concentration at win points, and a minority of high-scoring appearances. Normalize by role appearances because Civilians occupy more seats than singleton roles.

**Alternative:** box plots with individual points and a mean marker, where the rendering environment supports them. A box plot alone can hide sample size and the shape of the distribution, so the frequency view is preferable for a small, discrete score range. [From Data to Viz](https://www.data-to-viz.com/)

## 3. Civilian zero-point rate

**Form:** horizontal bars by composition, with a second series for active civilian-team roles combined.

- Metric: appearances with Pts exactly zero divided by accepted appearances in the selected role/group.
- Compare plain Civilian with Sheriff/Doctor; optionally provide all seven roles as a detail view.
- Show the numerator and denominator, for example `zero appearances / all appearances`, beside each bar.

This directly describes the frequency of unrewarded games. Add a second panel restricted to classified losses to distinguish “Civilians lose more often” from “Civilians receive little reward when their team loses.” In the loss panel, divide by losing appearances only.

Do not label zero points as dissatisfaction: the dataset does not contain player sentiment. It is a measurable reward outcome that may help explain it.

## 4. Active-role versus Civilian paired points gap

**Form:** horizontal dot plot with uncertainty intervals and a vertical zero line.

Calculate per game:

`gap = mean(active civilian-team role points) − mean(plain Civilian points)`

Then average those game-level gaps with equal game weight. Show Sheriff, Doctor, and their combined group as separate series or panels. Only include games containing both the compared role/group and plain Civilians.

- Positive values: active teammates earn more.
- Negative values: plain Civilians earn more.
- Interval: existing whole-game bootstrap interval.
- Label: number of paired games.

Teammates share the game outcome, making this a more focused comparison than comparing unrelated role averages. It still does not control player skill or role assignment. Few paired games, or repeated participants across games, limit how strongly the interval can be interpreted.

## 5. Role-by-composition reward heatmap

**Form:** matrix with roles in columns and compositions in rows.

Two separate versions are useful:

1. Mean points per appearance: a single sequential color scale.
2. Role mean minus plain Civilian mean within the row's group: a diverging scale centered at zero.

Print the value in each cell; use a note or adjacent count matrix for appearances. Gray cells mean the role is absent or the comparison is unavailable. A genuine zero should retain the zero color and numeric label.

Use the same color limits across comparable panels. Pair the R-group matrix with a C-group detail matrix to expose differences hidden when game sizes are pooled. Do not rank compositions as definitively better based only on cell color and small samples.

## 6. Mean points on wins, draws, and losses

**Form:** grouped horizontal bars by role, with separate series for outright wins, draws, and losses.

Each value is mean Pts among that role's appearances in the corresponding outcome category. Show each category's appearance count. Missing categories are N/A, not zero-height bars.

Civilian-team appearances in Mafia/Killer draws count as losses; Mafia and Killer appearances count as draws. Unknown outcomes are excluded.

This helps determine whether Civilian's disadvantage comes mainly from losing games or persists even when teammates win together. Three series remain readable; avoid combining all compositions into the same chart. Use a selected group or repeated small panels instead.

## 7. Team point share versus seat share

**Form:** paired horizontal bars for each faction: share of seats and share of awarded points.

Both quantities are pooled over the same accepted games. An optional dot plot can show `point share / seat share`, with a reference at 1.

This distinguishes a team earning more points because it has more members from its members earning more per appearance. A value of 1 means parity with the overall mean points per appearance; it does not establish the desired balance target.

At the all-games level, this reflects the observed format mix. If total points are zero, point share and the ratio are undefined. Include unknown-outcome games because these are unconditional score metrics.

## 8. Civilian reward versus civilian-team win rate

**Form:** scatter plot with one labeled point per composition.

- Horizontal axis: civilian-team outright-win percentage.
- Vertical axis: mean plain Civilian Pts.
- Marker size is fixed; the adjacent key shows the classified game count for each C group.
- Marker color is shared; the adjacent key identifies each C group.

For this plot, compute both axes from the same classified games; unlike the unconditional reward tables, omit unknown-outcome games from the points mean too. Omit compositions without Civilians.

This separates formats where Civilians both win and score poorly from formats where wins are reasonable but rewards still lag. It is descriptive: win points mechanically connect the axes, and the association is not evidence that increasing point awards would increase wins.

## 9. Score component and compensation views

**Form:** separate aligned panels for mean Night Pts, Comp Pts, and Comp Guess Pts by role.

Use all accepted appearances, including zero components. Add compensation participation frequency as a separate percentage chart if useful.

These plots show which roles have additional scoring opportunities. Do not stack the components as a decomposition of total Pts: the components are uncapped, while Pts is capped. Do not infer action counts from points, because different actions can have different rewards.

A separate bar chart of the fraction scoring exactly 7 can show concentration at the current cap. Label it “exactly 7 points,” not “points lost to the cap”; the export cannot determine how much was clipped or which historical cap applied.

## 10. Player count within each role-presence group

**Form:** small panels per R group, with observed player counts on the horizontal axis.

Show two aligned panels: civilian-team outright-win rate, and plain Civilian mean points. Include game counts and keep the metric scales consistent across R groups. Prefer dots or bars over smoothed curves; only observed sizes have evidence.

This answers the specific question of how the same available roles perform with more or fewer players. Because R groups also ignore non-Civilian role quantities, label the included exact compositions. If Mafia count changes too, do not describe the result as the effect of adding Civilians alone.

## Laptop layout

- Add a dedicated plots sheet with one chart per row block, approximately 1,050–1,250 pixels wide. Leave room for labels inside the existing report width.
- Keep the first screen focused on the outcome chart; place reward distribution and Civilian gaps next. Avoid a wall of every chart repeated for every composition.
- For a first version, use all-games overviews and cross-composition comparison charts. Add detailed charts for a selected C/R group later if needed.
- Use horizontal labels and short composition identifiers, with a nearby role-count/presence legend.
- Keep faction colors consistent: blue for civilian team, orange for mafia team, purple for Killer, gray for draws. Use labels as well as color.
- Put sample sizes, metric definitions, and the selected scope in chart titles or captions. Keep diagnostic descriptions outside the plotting area.
- Keep underlying chart values numeric; the current report formats rates and intervals as strings. Chart data should retain numeric rates and separate lower/upper bounds.
- Bar charts start at zero. Reward plots share score scales; rate plots share percentage scales; points-gap charts visibly mark zero. Do not use dual axes for points and win rates.

Google Sheets documents bar, stacked bar, scatter, and histogram charts, making those practical starting choices. Heatmaps can be represented as formatted cell matrices. Treat custom interval plots and box plots as implementation choices to verify separately, rather than assuming the standalone Google Charts library has identical support in embedded Sheets charts. [Google Sheets chart types](https://support.google.com/docs/answer/190718?hl=en)

## What to leave out for now

- **Win-rate charts per teammate role as independent effects:** Civilian, Sheriff, and Doctor share a team outcome. Their pooled rates can differ because they appear in different games, not because they separately win those games.
- **Survival curves or first-night death plots:** no reliable elimination round or explicit survival flag in the current analysis.
- **Chronological trends:** add only after game dates or a documented source-date convention are available; tab ordering is not chronology.
- **Alternative-config score curves:** DATA lacks the complete uncapped scoring inputs needed for general recalculation.
- **Satisfaction charts:** require player feedback rather than inference from scores.
- **Per-player ranking charts:** the immediate objective is role and format balance; player rankings also mix skill, attendance, and role exposure.

The plots can be evaluated against the existing [balancing research](BALANCING_RESEARCH.md). This document describes their intended interpretation; the sheet is generated by the balancing menu action.
