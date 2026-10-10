namespace MafiaRating.Presentation {
  export class BalancingHeaderDescriptions {
    static describe(headers: string[]): string[] {
      const descriptions: { [header: string]: string } = {
        "DATA tabs": "Number of DATA tabs loaded from the supplied spreadsheets, including tabs subsequently rejected during validation. Repeated links to the same spreadsheet are loaded once.",
        "Games kept": "Number of accepted games, identified by source spreadsheet, tab, table number, and game number. Games with inconsistent Win flags are excluded.",
        "Classified": "Accepted games whose participant Win flags identify a consistent Civilian win, Mafia win, Killer win, or Mafia/Killer draw under the current team rules.",
        "Unknown": "Accepted games without a classified outcome. Games with inconsistent Win flags are excluded, so this should be zero.",
        "Appearances": "Number of accepted player-game records in this group. One person playing five games contributes five appearances. Reward averages give each appearance equal weight.",
        "Players": "Number of distinct nicknames in this group. A player appearing in multiple games is counted once; different spellings are treated as different players.",
        "Games rejected": "Identifiable game groups excluded because of invalid player fields or duplicate seats/participants. Does not count games inside tabs rejected as a whole.",
        "Tabs rejected": "DATA tabs excluded as a whole because required headers are missing/duplicated or a nonempty row has no valid table/game identity.",
        "Issues": "Number of data quality messages listed at the bottom of the report. Includes exclusions and warnings; multiple messages may refer to one game.",
        "Generated": "UTC calendar date when this report was generated. This is not the date on which the games were played.",
        "Composition": "Role-count slug for an exact composition. Uppercase marks a change of team; a number before c gives the plain Civilian count.",
        "Games": "Number of accepted games represented by this row. In reward tables, counts games containing at least one appearance of the specified role or team.",
        "Мирний": "Number of plain Civilian seats per game in this composition, inferred from accepted DATA rows. Does not include Sheriff or Doctor.",
        "Шериф": "Number of Sheriff seats per game in this composition. Sheriff belongs to the civilian team.",
        "Лікар": "Number of Doctor seats per game in this composition. Doctor belongs to the civilian team.",
        "Мафія": "Number of ordinary Mafia seats per game in this composition. Does not include Don or Priest.",
        "Дон": "Number of Don seats per game in this composition. Don belongs to the mafia team.",
        "Священик": "Number of Priest seats per game in this composition. Priest belongs to the mafia team.",
        "Кіллер": "Number of Killer seats per game in this composition. Killer is an independent faction, separate from the civilian and mafia teams.",
        "Civilian wins": "Percentage of classified games won outright by the civilian team: Civilian, Sheriff, and Doctor. Each game counts once, regardless of the number of civilian seats. Unknown outcomes are excluded.",
        "95% interval": "95% Wilson confidence interval for the civilian team's outright-win rate. Wider intervals indicate less precision. Assumes independent games; repeated players or sessions may add uncertainty.",
        "Civilian Pts": "Mean calculated, capped total points per plain Civilian appearance. Sheriff and Doctor are excluded.",
        "Civ zero Pts": "Percentage of plain Civilian appearances with exactly zero calculated total points. Sheriff and Doctor are excluded.",
        "Active civ Pts": "Mean calculated total points across Sheriff and Doctor appearances combined. Each appearance has equal weight; plain Civilians are excluded.",
        "Gap vs Civ": "This row's mean total points minus the mean for plain Civilian appearances in the same composition. Positive values favor this role/team; negative values favor Civilians. N/A if either group is absent.",
        "Compositions": "Number of distinct role-count combinations observed at this player count. Pooled results may change when the mix of these compositions changes.",
        "Team": "Faction being summarized. Civilian team = Civilian, Sheriff, Doctor; Mafia team = Mafia, Don, Priest; Killer = independent faction.",
        "Role": "Individual role being summarized. Plain Civilian is separate from Sheriff and Doctor even though they share the same team outcome.",
        "Outright wins": "Number of classified games won exclusively by this faction. Mafia/Killer draws are not counted as outright wins. N/A if no classified games contain this faction.",
        "Win rate": "Outright wins divided by classified games containing this faction. Draws remain in the denominator but not the numerator. Counts games, not player appearances.",
        "Win 95% CI": "95% Wilson confidence interval for this faction's outright-win rate. Describes estimation uncertainty, not a target balance range. Assumes independent games.",
        "Draws": "Number of classified Mafia/Killer draws involving this faction. Both Mafia and Killer receive a draw count; the civilian team receives zero.",
        "Draw rate": "Draws involving this faction divided by classified games containing it. A Mafia/Killer draw contributes to both factions' draw rates.",
        "Success rate": "Outright wins plus draws involving this faction, divided by classified games containing it. Matches the current meaning of Win=true. Rates across factions can sum above 100% because both Mafia and Killer succeed in a draw.",
        "Success 95% CI": "95% Wilson confidence interval for outright-win-or-draw success rate. Uses classified games containing this faction and assumes independent games.",
        "Mean Pts": "Mean calculated total points per appearance for this role/team. Win, survival, night, compensation, and guess points use the selected multipliers before the selected points cap. Source Pts is ignored.",
        "Median": "50th percentile of calculated total points per appearance: the middle of the score distribution. Computed by linear interpolation between neighboring sorted values when needed.",
        "Q1": "25th percentile of calculated total points per appearance, describing the lower end of typical rewards. Computed by linear interpolation between neighboring sorted values when needed.",
        "Q3": "75th percentile of calculated total points per appearance, describing the upper end of typical rewards. Computed by linear interpolation between neighboring sorted values when needed.",
        "Zero Pts": "Percentage of this role/team's accepted appearances with exactly zero calculated total points.",
        "Win apps": "Number of player appearances in which this role/team won outright. Counts each winning teammate separately. Draws and games with unknown outcomes are excluded.",
        "Win Pts": "Mean calculated total points across the outright-winning appearances counted in Win apps. N/A when there are no such appearances.",
        "Draw apps": "Number of appearances on the Mafia or Killer factions in classified Mafia/Killer draws. Civilian-team appearances in those games count as losses, not draws.",
        "Draw Pts": "Mean calculated total points across appearances counted in Draw apps. N/A when there are no such appearances.",
        "Loss apps": "Number of appearances with Win=false in classified games. Includes civilian-team losses during Mafia/Killer draws. Unknown outcomes are excluded.",
        "Loss Pts": "Mean calculated total points across appearances counted in Loss apps. N/A when there are no such appearances.",
        "Night Pts": "Mean multiplied Night Pts per accepted appearance, including zeros, before the final total-score cap.",
        "Comp Pts": "Mean multiplied compensation participation points per accepted appearance, including zeros, before the final total-score cap.",
        "Guess Pts": "Mean multiplied compensation prediction points per accepted appearance, including zeros, before the final total-score cap.",
        "Total Pts/game": "For each game containing this team, sum its members' calculated total points, then average those sums across games. Larger teams can earn more total points simply because they have more seats.",
        "Pts/seat/game": "For each game containing this team, calculate its mean points per member, then average those game means with equal weight. Removes the direct effect of team size on team-total rewards.",
        "Point share": "This team's sum of calculated total points divided by total points awarded to all factions in this composition. N/A if the team is absent or total awarded points are zero.",
        "Seat share": "This team's player appearances divided by all player appearances in this composition. Compare with Point share to account for different team sizes.",
        "Share index": "Point share divided by Seat share. A value of 1 means the team's points per appearance equal the overall average; above 1 means higher rewards per appearance. This is descriptive, not an automatic fairness target.",
        "At cap": "Percentage of this role/team's appearances at the selected points cap. This does not show how many points were clipped.",
        "Comp frequency": "Percentage of this role's accepted appearances with multiplied Comp Pts greater than zero. A zero compensation multiplier makes this zero regardless of recorded participation.",
        "Comp + guess mean": "Mean of multiplied Comp Pts plus Comp Guess Pts over all accepted appearances of this role, including zeros. Both components are shown before the total-score cap.",
        "Compared with Civ": "Active civilian-team role compared with plain Civilians in the same game. Active civ roles combines Sheriff and Doctor appearances within each game.",
        "Paired games": "Number of games containing both at least one plain Civilian and the compared active role/group. Each included game contributes one points gap, regardless of its number of players.",
        "Mean gap": "For each paired game, subtract mean plain Civilian points from mean points of the compared role/group, then average the gaps equally across games. Positive values favor active roles. Player skill is not controlled.",
        "95% bootstrap CI": "2.5th–97.5th percentiles of mean gaps from 1,000 deterministic bootstrap resamples of whole paired games. Teammates remain together. N/A with fewer than two games; very small samples and repeated players limit reliability.",
      };

      if (headers[0] === "Composition" || headers[0] === "Players") {
        descriptions["Players"] = "Observed number of player seats per game, inferred from accepted DATA rows. This is game size, not the number of distinct people across the dataset; an incomplete source roster may understate it.";
      }
      if (headers[0] === "Role group") {
        descriptions["Role group"] = "Slug for the non-Civilian roles present. Uppercase marks a change of team. Ignores player count and role quantities; exact role counts are shown separately.";
        descriptions["Game sizes"] = "Distinct observed player counts among accepted games in this role-presence group, listed in ascending order.";
        descriptions["Compositions"] = "Number of exact role-count compositions combined in this role-presence group.";
        BalancingAnalysis.roles.slice(1).forEach((role) => {
          descriptions[role] = `Whether ${role} is present in games in this group. Yes means at least one seat; No means absent. The number of seats does not affect this grouping.`;
        });
      }
      if (headers[0] === "Players") {
        descriptions["Gap vs Civ"] = "Mean points across Sheriff and Doctor appearances minus mean points across plain Civilian appearances at this player count. Positive values favor active roles. Pools all observed compositions at this size and does not pair players or games.";
      }
      if (headers.includes("Outright wins")) {
        descriptions["Games"] = "Number of classified games containing this faction. This is the denominator for its win, draw, and success rates; unknown outcomes are excluded.";
      }
      return headers.map((header) => (descriptions[header] || header)
        .replace(/in the same composition/g, "in the current report group")
        .replace(/in this composition/g, "in this report group"));
    }
  }
}
