namespace MafiaRating.Presentation {
  type BalancingCell = string | number;
  interface BalancingReportRow {
    values: BalancingCell[];
    kind: "title" | "section" | "subheading" | "note" | "header" | "data";
  }

  export interface BalancingWriteResult {
    sheetName: string;
    sheetUrl: string;
    plotsSheetName?: string;
    plotsSheetUrl?: string;
    plotsCount?: number;
    playersSheetName?: string;
    playersSheetUrl?: string;
    games: number;
    issues: number;
  }

  export class BalancingReportWriter {
    private readonly width = 10;
    private rows: BalancingReportRow[] = [];
    private pointsCap = 7;

    write(analysis: BalancingAnalysisResult): BalancingWriteResult {
      this.rows = [];
      this.pointsCap = analysis.multipliers.pointsCap;
      this.build(analysis);
      const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
      const baseName = "Balancing information";
      const ownershipKey = "mafiaRatingBalancingReport";
      const usedNumbers = spreadsheet.getSheets().map((existing) => {
        const match = existing.getName().match(/^Balancing information \((\d+)\)$/);
        return match ? Number(match[1]) : 0;
      });
      const name = `${baseName} (${Math.max(0, ...usedNumbers) + 1})`;
      const sheet = spreadsheet.insertSheet(name);
      sheet.addDeveloperMetadata(ownershipKey, "1");
      const rowCount = this.rows.length;
      if (sheet.getMaxRows() < rowCount) sheet.insertRowsAfter(sheet.getMaxRows(), rowCount - sheet.getMaxRows());
      if (sheet.getMaxColumns() < this.width) sheet.insertColumnsAfter(sheet.getMaxColumns(), this.width - sheet.getMaxColumns());
      sheet.getRange(1, 1, Math.max(sheet.getLastRow(), rowCount), this.width).breakApart().clear().clearNote();
      const range = sheet.getRange(1, 1, rowCount, this.width);
      range.setValues(this.rows.map((row) => Array.from({ length: this.width }, (_, index) => {
        const value = row.values[index] === undefined ? "" : row.values[index];
        // Nicknames, tab names and issue descriptions are data, not formulas.
        return typeof value === "string" && /^[=+@-]/.test(value) ? `'${value}` : value;
      })));
      range.setNotes(this.rows.map((row) => {
        const notes = row.kind === "header"
          ? BalancingHeaderDescriptions.describe(row.values.map(String)) : [];
        return Array.from({ length: this.width }, (_, index) => notes[index] || "");
      }));
      range.setFontFamily("Arial").setFontSize(10).setVerticalAlignment("middle")
        .setWrap(true).setNumberFormat("0.##").setFontColor("#1f2937").setBackground("#ffffff");
      range.setBorder(true, true, true, true, true, true, "#cbd5e1", SpreadsheetApp.BorderStyle.SOLID);
      // Shared columns across stacked tables: A holds labels; D/E/I hold
      // confidence intervals or longer metrics; the remaining columns are mostly numeric.
      const columnWidths = [230, 125, 125, 145, 145, 115, 110, 110, 145, 118];
      columnWidths.forEach((width, index) => sheet!.setColumnWidth(index + 1, width));
      sheet.setRowHeights(1, rowCount, 34);
      const rowRanges = (kind: BalancingReportRow["kind"]) => this.rows
        .map((row, index) => row.kind === kind ? `A${index + 1}:J${index + 1}` : "")
        .filter((address) => address !== "");
      const sections = sheet.getRangeList(rowRanges("section"));
      sections.setBackground("#1e3a5f").setFontColor("#ffffff").setFontWeight("bold").setFontSize(11);
      sheet.getRangeList(rowRanges("title")).setBackground("#0f172a").setFontColor("#ffffff")
        .setFontWeight("bold").setFontSize(16);
      sheet.getRangeList(rowRanges("note")).setFontColor("#475569").setBackground("#f1f5f9");
      sheet.getRangeList(rowRanges("subheading")).setBackground("#316475").setFontColor("#ffffff")
        .setFontWeight("bold").setFontSize(12);
      sheet.getRangeList(rowRanges("header")).setBackground("#dbeafe").setFontWeight("bold");
      const shaded = this.rows.map((row, index) => row.kind === "data" && index % 2
        ? `A${index + 1}:J${index + 1}` : "").filter((address) => address !== "");
      if (shaded.length) sheet.getRangeList(shaded).setBackground("#f8fafc");
      this.rows.forEach((row, index) => {
        if (row.kind === "title" || row.kind === "section" || row.kind === "subheading" || row.kind === "note") {
          sheet!.getRange(index + 1, 1, 1, this.width).merge();
          if (row.kind === "note") {
            sheet!.setRowHeight(index + 1, Math.max(42, Math.ceil(String(row.values[0]).length / 125) * 17 + 12));
          } else {
            sheet!.setRowHeight(index + 1, 36);
          }
        } else if (row.kind === "header") {
          sheet!.setRowHeight(index + 1, 48);
        }
      });
      sheet.setFrozenRows(0);
      sheet.setHiddenGridlines(false);
      spreadsheet.setActiveSheet(sheet);
      return {
        sheetName: sheet.getName(),
        sheetUrl: `${spreadsheet.getUrl()}#gid=${sheet.getSheetId()}`,
        games: analysis.games.length,
        issues: analysis.issues.length,
      };
    }

    private build(analysis: BalancingAnalysisResult): void {
      const A = BalancingAnalysis;
      const observedGames = analysis.games;
      const games = BalancingAnalysis.gamesInFrequentCompositions(observedGames);
      this.add("title", ["Balancing information"]);
      this.note("Read top to bottom • A–J only • Statistics use compositions with at least 3 games • Team wins count games; reward averages count player appearances • Plain Civilian = Мирний; civilian team also includes Sheriff and Doctor.");
      const m = analysis.multipliers;
      this.note(`Calculated scores: Civilian win ×${m.civilianWin}, Mafia win ×${m.mafiaWin}, Mafia survival ×${m.mafiaSurvival}, Killer win ×${m.killerWin}; compensation ×${m.compensation}, guess ×${m.guesses}.`);
      this.note(`Night by role: Civilian ×${m.civilianNight}, Sheriff ×${m.sheriffNight}, Doctor ×${m.doctorNight}, Mafia ×${m.mafiaNight}, Don ×${m.donNight}, Priest ×${m.priestNight}, Killer ×${m.killerNight}. Total capped at ${m.pointsCap}; source Pts ignored.`);
      this.section("Coverage");
      this.table(
        ["DATA tabs", "Games kept", "Classified", "Unknown", "Appearances", "Players", "Games rejected", "Tabs rejected", "Issues", "Generated"],
        [[analysis.dataSets.length, observedGames.length, observedGames.filter((game) => game.outcome !== "Unknown").length,
          observedGames.filter((game) => game.outcome === "Unknown").length, observedGames.flatMap((game) => game.players).length,
          new Set(observedGames.flatMap((game) => game.players).map((player) => player.nickname)).size, analysis.excludedGames, analysis.excludedSheets,
          analysis.issues.length, new Date().toISOString().slice(0, 10)]],
      );
      this.note("Game rejections count identifiable groups in accepted tabs; rejected tabs may contain additional games. Roster completeness and historical rules cannot be verified from DATA alone. Possible copied games remain included and are listed below.");
      this.note("Outcomes use current team rules. Games with inconsistent Win flags are excluded. Draws are separate from outright wins. No automatic balance verdict: desired win rates and acceptable point gaps are design choices.");
      this.note("Wilson 95% intervals describe game-level rates, assuming independent games. Repeated players/sessions may widen uncertainty. Paired point gaps use 1,000 deterministic whole-game bootstrap resamples; intervals with very few games remain unreliable.");

      const observedCompositions = Array.from(new Set(observedGames.map((game) => game.composition)))
        .sort((a, b) => this.size(a) - this.size(b) || a.localeCompare(b));
      this.section("Observed compositions — counts come from DATA");
      this.table(["Composition", "Players", "Мирний", "Шериф", "Лікар", "Мафія", "Дон", "Священик", "Кіллер", "Games"],
        observedCompositions.map((key) => [A.compositionName(key), this.size(key), ...key.split("/").map(Number), observedGames.filter((game) => game.composition === key).length]));
      this.note(`${observedGames.length - games.length} games in compositions with fewer than 3 games are omitted from statistics and plots.`);
      const compositions = observedCompositions.filter((key) => games.some((game) => game.composition === key));
      this.section("By player count — pooled compositions, descriptive only");
      this.table(["Players", "Games", "Classified", "Civilian wins", "95% interval", "Civilian Pts", "Civ zero Pts", "Active civ Pts", "Gap vs Civ", "Compositions"],
        Array.from(new Set(games.map((game) => game.players.length))).sort((a, b) => a - b).map((count) => {
          const subset = games.filter((game) => game.players.length === count);
          const classified = subset.filter((game) => game.outcome !== "Unknown");
          const wins = classified.filter((game) => game.outcome === "Civilian win").length;
          const civilians = subset.flatMap((game) => game.players).filter((player) => player.role === MafiaRating.Data.GameRole.Civilian);
          const active = subset.flatMap((game) => game.players).filter((player) => player.team === A.teams[0] && player.role !== MafiaRating.Data.GameRole.Civilian);
          const civMean = A.mean(civilians.map((player) => player.points));
          const activeMean = A.mean(active.map((player) => player.points));
          return [count, subset.length, classified.length, A.percent(wins, classified.length), A.wilson(wins, classified.length),
            A.number(civMean), A.percent(civilians.filter((player) => player.points === 0).length, civilians.length),
            A.number(activeMean), A.number(civMean === null || activeMean === null ? null : activeMean - civMean),
            new Set(subset.map((game) => game.composition)).size];
        }));
      this.note("A size comparison measures the entire format change. When roles and size change together, their separate effects cannot be identified. Pooled averages also reflect composition mix and player exposure.");

      this.section(`All compositions • ${games.length} games`);
      this.note("All accepted games pooled together. Reward averages weight player appearances; paired gaps weight games equally. Faction outcome rates include games where that faction is present, so Killer may have a different denominator.");
      this.groupTables(games);

      const roleGroups = new Map<string, BalancingGame[]>();
      games.forEach((game) => {
        const key = A.roles.slice(1).map((role) => game.players.some((player) => player.role === role) ? "1" : "0").join("/");
        const group = roleGroups.get(key) || [];
        group.push(game);
        roleGroups.set(key, group);
      });
      const roleKeys = Array.from(roleGroups.keys()).sort();
      this.section("Role-presence compositions");
      this.note("Role-presence groups use presence/absence of every non-Civilian role, including ordinary Mafia. Player count and role quantities do not split these groups. Exact count-based compositions follow below.");
      this.table(["Role group", "Game sizes", "Шериф", "Лікар", "Мафія", "Дон", "Священик", "Кіллер", "Games", "Compositions"],
        roleKeys.map((key) => {
          const subset = roleGroups.get(key)!;
          return [A.rolePresenceName(key), Array.from(new Set(subset.map((game) => game.players.length))).sort((a, b) => a - b).join(", "),
            ...key.split("/").map((present) => present === "1" ? "Yes" : "No"), subset.length,
            new Set(subset.map((game) => game.composition)).size];
        }));
      roleKeys.forEach((key) => {
        const subset = roleGroups.get(key)!;
        const presentRoles = A.roles.slice(1).filter((_, roleIndex) => key.split("/")[roleIndex] === "1");
        this.section(`${A.rolePresenceName(key)} • role presence • ${subset.length} games`);
        this.note(`Non-Civilian roles present: ${presentRoles.join(", ") || "none"}. Pooled across player counts and role quantities; results reflect the observed mix of games.`);
        this.groupTables(subset);
      });

      compositions.forEach((key) => {
        const subset = games.filter((game) => game.composition === key);
        this.section(`${A.compositionName(key)} • ${this.size(key)} players • ${subset.length} games`);
        this.note(A.roles.map((role, roleIndex) => `${role}: ${key.split("/")[roleIndex]}`).join("  |  "));
        this.groupTables(subset);
      });

      this.section("Interpretation and next steps");
      this.note("A Civilian-team win also benefits Sheriff and Doctor. For two-team games 50% is a reference, not a configured target. Killer formats need separate target decisions.");
      this.note("DATA cannot establish player satisfaction, death timing, true survival, individual rule effects, or historical scoring versions. Collect role satisfaction and rule/session metadata before claiming those effects. No period standardization or player-adjusted causal model is inferred from tab names.");
      this.note(`Night/Comp/Guess are multiplied, uncapped components. Calculated totals also include inferred win and survival points, then apply the selected ${m.pointsCap}-point cap. Pens are recorded separately and are not subtracted. Historical scoring versions cannot be verified from DATA.`);
      this.section("Source tabs");
      analysis.dataSets.forEach((dataSet) => {
        this.note(`${dataSet.sheetName} • ${Math.max(0, dataSet.values.length - 1)} source rows • ${dataSet.spreadsheetUrl}`);
      });
      this.section(`Data quality — ${analysis.issues.length} issues`);
      if (!analysis.issues.length) this.note("No validation issues detected. This does not prove that source rosters are complete.");
      analysis.issues.forEach((issue) => this.note(`${issue.location} — ${issue.message}\n${issue.source}`));
    }

    private groupTables(games: BalancingGame[]): void {
      this.outcomes(games);
      this.rewards(games, false);
      this.rewards(games, true);
      this.civilianFocus(games);
    }

    private outcomes(games: BalancingGame[]): void {
      const A = BalancingAnalysis;
      const classified = games.filter((game) => game.outcome !== "Unknown");
      this.groupHeading(`Team outcomes • ${classified.length} accepted games. Success includes draws; success rates can sum above 100%.`);
      this.table(["Team", "Games", "Outright wins", "Win rate", "Win 95% CI", "Draws", "Draw rate", "Success rate", "Success 95% CI"],
        A.teams.map((team, index) => {
          const eligible = classified.filter((game) => game.players.some((player) => player.team === team));
          const wins = eligible.filter((game) => game.outcome === A.outcomes[index]).length;
          const draws = index === 0 ? 0 : eligible.filter((game) => game.outcome === A.outcomes[3]).length;
          return [team, eligible.length, eligible.length ? wins : "N/A", A.percent(wins, eligible.length),
            A.wilson(wins, eligible.length), eligible.length ? draws : "N/A", A.percent(draws, eligible.length),
            A.percent(wins + draws, eligible.length), A.wilson(wins + draws, eligible.length)];
        }));
    }

    private rewards(games: BalancingGame[], byRole: boolean): void {
      const A = BalancingAnalysis;
      const all = games.flatMap((game) => game.players);
      const labels: string[] = byRole ? A.roles : A.teams;
      const matches = (player: BalancingPlayer, label: string) => (byRole ? player.role : player.team) === label;
      const civMean = A.mean(all.filter((player) => player.role === MafiaRating.Data.GameRole.Civilian).map((player) => player.points));
      this.groupHeading(`${byRole ? "Role" : "Team"} rewards • points per player appearance. Positive gap means more points than plain Civilian. Absent groups show N/A.`);
      this.table([byRole ? "Role" : "Team", "Appearances", "Games", "Players", "Mean Pts", "Median", "Q1", "Q3", "Zero Pts", "Gap vs Civ"],
        labels.map((label) => {
          const members = all.filter((player) => matches(player, label));
          const values = members.map((player) => player.points);
          const mean = A.mean(values);
          return [label, members.length, games.filter((game) => game.players.some((player) => matches(player, label))).length,
            new Set(members.map((player) => player.nickname)).size, A.number(mean), A.number(A.quantile(values, 0.5)),
            A.number(A.quantile(values, 0.25)), A.number(A.quantile(values, 0.75)),
            A.percent(members.filter((player) => player.points === 0).length, members.length),
            A.number(mean === null || civMean === null ? null : mean - civMean)];
        }));
      this.table([byRole ? "Role" : "Team", "Win apps", "Win Pts", "Draw apps", "Draw Pts", "Loss apps", "Loss Pts", "Night Pts", "Comp Pts", "Guess Pts"],
        labels.map((label) => {
          const members = all.filter((player) => matches(player, label));
          const wins: number[] = [], draws: number[] = [], losses: number[] = [];
          games.filter((game) => game.outcome !== "Unknown").forEach((game) => {
            game.players.filter((player) => matches(player, label)).forEach((player) => {
              if (!player.won) losses.push(player.points);
              else if (game.outcome === A.outcomes[3]) draws.push(player.points);
              else wins.push(player.points);
            });
          });
          return [label, wins.length, A.number(A.mean(wins)), draws.length, A.number(A.mean(draws)),
            losses.length, A.number(A.mean(losses)), A.number(A.mean(members.map((player) => player.night))),
            A.number(A.mean(members.map((player) => player.compensation))), A.number(A.mean(members.map((player) => player.guesses)))];
        }));
      if (!byRole) {
        const totalPoints = all.reduce((sum, player) => sum + player.points, 0);
        this.table(["Team", "Total Pts/game", "Pts/seat/game", "Point share", "Seat share", "Share index", "At cap"], labels.map((label) => {
          const members = all.filter((player) => matches(player, label));
          const perGame = games.map((game) => game.players.filter((player) => matches(player, label))).filter((group) => group.length);
          const points = members.reduce((sum, player) => sum + player.points, 0);
          return [label, A.number(A.mean(perGame.map((group) => group.reduce((sum, player) => sum + player.points, 0)))),
            A.number(A.mean(perGame.map((group) => A.mean(group.map((player) => player.points))!))),
            members.length ? A.percent(points, totalPoints) : "N/A", A.percent(members.length, all.length),
            A.number(totalPoints && members.length ? (points / totalPoints) / (members.length / all.length) : null),
            A.percent(members.filter((player) => player.points === this.pointsCap).length, members.length)];
        }));
      } else {
        this.table(["Role", "At cap", "Comp frequency", "Comp + guess mean"], labels.map((label) => {
          const members = all.filter((player) => matches(player, label));
          return [label, A.percent(members.filter((player) => player.points === this.pointsCap).length, members.length),
            A.percent(members.filter((player) => player.compensation > 0).length, members.length),
            A.number(A.mean(members.map((player) => player.compensation + player.guesses)))];
        }));
      }
    }

    private civilianFocus(games: BalancingGame[]): void {
      const A = BalancingAnalysis;
      const role = MafiaRating.Data.GameRole;
      this.groupHeading("Civilian focus • paired gap = active teammate points minus mean plain Civilian points in the same game. Games receive equal weight. Positive values favor active roles; player skill is not controlled.");
      this.table(["Compared with Civ", "Paired games", "Mean gap", "95% bootstrap CI"], ["Active civ roles", role.Sheriff, role.Doctor].map((label) => {
        const gaps: number[] = [];
        games.forEach((game) => {
          const civ = game.players.filter((player) => player.role === role.Civilian);
          const active = game.players.filter((player) => label === "Active civ roles"
            ? player.team === A.teams[0] && player.role !== role.Civilian : player.role === label);
          if (civ.length && active.length) gaps.push(A.mean(active.map((player) => player.points))! - A.mean(civ.map((player) => player.points))!);
        });
        return [label, gaps.length, A.number(A.mean(gaps)), A.pairedInterval(gaps)];
      }));
    }

    private size(key: string): number {
      return key.split("/").reduce((sum, count) => sum + Number(count), 0);
    }

    private add(kind: BalancingReportRow["kind"], values: BalancingCell[]): void {
      this.rows.push({ kind, values });
    }

    private section(title: string): void { this.add("section", [title]); }
    private groupHeading(text: string): void {
      const separator = text.indexOf(" • ");
      this.add("subheading", [separator < 0 ? text : text.slice(0, separator)]);
      if (separator >= 0) this.note(text.slice(separator + 3));
    }
    private note(text: string): void { this.add("note", [text]); }
    private table(headers: string[], rows: BalancingCell[][]): void {
      this.add("header", headers);
      rows.forEach((row) => this.add("data", row));
      if (!rows.length) this.note("No accepted data available.");
    }
  }
}
