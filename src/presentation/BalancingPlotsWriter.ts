namespace MafiaRating.Presentation {
  type PlotCell = string | number;
  interface PlotChart {
    anchor: number;
    title: string;
    data: PlotCell[][];
    type: "bar" | "scatter";
    options: { [name: string]: unknown };
    height: number;
  }

  export class BalancingPlotsWriter {
    private sheet!: GoogleAppsScript.Spreadsheet.Sheet;
    private row = 1;
    private charts: PlotChart[] = [];
    private readonly width = 10;
    private readonly civilian = MafiaRating.Data.GameRole.Civilian;
    private readonly roles = BalancingAnalysis.roles;
    private readonly colors = ["#2563eb", "#ea580c", "#9333ea", "#64748b"];
    private pointsCap = 7;

    write(analysis: BalancingAnalysisResult, reportNumber: number): { name: string; url: string; charts: number } {
      const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
      const ownershipKey = "mafiaRatingBalancingPlots";
      const baseName = `Balancing plots (${reportNumber})`;
      let name = baseName;
      let suffix = 2;
      while (spreadsheet.getSheetByName(name)) name = `${baseName} ${suffix++}`;
      const sheet = spreadsheet.insertSheet(name);
      sheet.addDeveloperMetadata(ownershipKey, "1");
      this.sheet = sheet;
      this.row = 1;
      this.charts = [];
      this.pointsCap = analysis.multipliers.pointsCap;
      if (sheet.getMaxColumns() < this.width) sheet.insertColumnsAfter(sheet.getMaxColumns(), this.width - sheet.getMaxColumns());
      sheet.setColumnWidth(1, 230);
      sheet.setColumnWidths(2, 9, 126);
      sheet.setFrozenRows(0);
      sheet.setHiddenGridlines(true);

      const m = analysis.multipliers;
      this.banner("Balancing plots", `Calculated scores (cap ${m.pointsCap}) • Civilian win ×${m.civilianWin}, Mafia win ×${m.mafiaWin}, Mafia survival ×${m.mafiaSurvival}, Killer win ×${m.killerWin}, Comp ×${m.compensation}, Guess ×${m.guesses} • source Pts ignored`);
      this.note(`Night by role: Civilian ×${m.civilianNight}, Sheriff ×${m.sheriffNight}, Doctor ×${m.doctorNight}, Mafia ×${m.mafiaNight}, Don ×${m.donNight}, Priest ×${m.priestNight}, Killer ×${m.killerNight}.`);
      const games = BalancingAnalysis.gamesInFrequentCompositions(analysis.games);
      if (!games.length) {
        this.note("No accepted games were available. See the Balancing information sheet for data quality issues.");
      } else {
        const groups = this.groups(games);
        this.outcomes(groups);
        this.roleScoreDistribution(games);
        this.zeroRates(groups);
        this.pairedGaps(groups);
        this.roleHeatmaps(groups);
        this.outcomePoints(games);
        this.teamShares(games);
        this.winVsPoints(groups);
        this.components(games);
        this.playerCountWithinRoles(groups);
        this.chartSources();
      }
      return { name: sheet.getName(), url: `${spreadsheet.getUrl()}#gid=${sheet.getSheetId()}`, charts: this.charts.length };
    }

    private groups(games: BalancingGame[]): { label: string; games: BalancingGame[]; kind: "all" | "R" | "C"; roles: string }[] {
      const A = BalancingAnalysis;
      const roleMap = new Map<string, BalancingGame[]>();
      const exactMap = new Map<string, BalancingGame[]>();
      games.forEach((game) => {
        const roleKey = A.roles.slice(1).map((role) => game.players.some((player) => player.role === role) ? "1" : "0").join("/");
        roleMap.set(roleKey, [...(roleMap.get(roleKey) || []), game]);
        exactMap.set(game.composition, [...(exactMap.get(game.composition) || []), game]);
      });
      const roles = Array.from(roleMap.keys()).sort().map((key) => ({
        label: A.rolePresenceName(key), games: roleMap.get(key)!, kind: "R" as const,
        roles: A.roles.slice(1).filter((_, i) => key.split("/")[i] === "1").join(", ") || "none",
      }));
      const exact = Array.from(exactMap.keys()).sort((a, b) => {
        const size = (key: string) => key.split("/").reduce((sum, count) => sum + Number(count), 0);
        return size(a) - size(b) || a.localeCompare(b);
      }).map((key) => ({
        label: A.compositionName(key), games: exactMap.get(key)!, kind: "C" as const,
        roles: A.roles.map((role, i) => `${role} ${key.split("/")[i]}`).join("; "),
      }));
      return [{ label: "All", games, kind: "all", roles: "All accepted compositions" }, ...roles, ...exact];
    }

    private outcomes(groups: ReturnType<BalancingPlotsWriter["groups"]>): void {
      const A = BalancingAnalysis;
      this.section("1 · Team outcomes by composition");
      this.note("Each bar contains games from compositions played at least three times. Draws are separate outcomes. Role-presence groups pool games with the same active roles; exact groups use role counts.");
      const rows = groups.map((group) => {
        const valid = group.games.filter((game) => game.outcome !== "Unknown");
        return [`${group.label} (n=${valid.length})`, ...A.outcomes.map((outcome) =>
          valid.length ? valid.filter((game) => game.outcome === outcome).length / valid.length : "")];
      });
      if (groups.some((group) => group.games.some((game) => game.outcome !== "Unknown"))) {
        this.addChart("Outcomes: Civilian / Mafia / Killer / draw", ["Group", ...A.outcomes], rows, "bar", {
          isStacked: "percent", colors: this.colors, hAxis: { minValue: 0, maxValue: 1, format: "percent" },
        });
      } else this.note("No classified game outcomes are available for the outcome chart.");
      this.keyTable(["Group", "Games", "Classified", "Unknown", "Role description"], groups.map((group) => [
        group.label, group.games.length, group.games.filter((game) => game.outcome !== "Unknown").length,
        group.games.filter((game) => game.outcome === "Unknown").length, group.roles,
      ]));

      this.section("Civilian outright-win rate and Wilson interval");
      this.note("Intervals describe uncertainty in the observed game-level win rate; they are not a balance target. Killer formats need separately chosen targets.");
      const intervals = groups.map((group) => {
        const valid = group.games.filter((game) => game.outcome !== "Unknown");
        const wins = valid.filter((game) => game.outcome === "Civilian win").length;
        const bounds = this.wilsonBounds(wins, valid.length);
        return { label: group.label, n: valid.length, value: valid.length ? wins / valid.length : null, low: bounds?.low ?? null, high: bounds?.high ?? null };
      });
      this.intervalMatrix(intervals, 0, 1, true);
    }

    private roleScoreDistribution(games: BalancingGame[]): void {
      const A = BalancingAnalysis;
      this.section("2 · Calculated points distribution by role");
      this.note("Cell values are the share of that role's appearances at each calculated, capped score. Each role is normalized separately; gray means no appearances.");
      const players = games.flatMap((game) => game.players);
      const scores = Array.from(new Set(players.map((player) => player.points))).sort((a, b) => a - b);
      if (!scores.length) return;
      for (let first = 0; first < scores.length; first += 7) {
        const values = scores.slice(first, first + 7);
        const labels = Array.from({ length: 7 }, (_, index) => values[index] === undefined ? "" : String(values[index]));
        this.heatmap(["Role / score", ...labels, "Mean", "Apps"], this.roles.map((role) => {
          const members = players.filter((player) => player.role === role);
          return [role, ...Array.from({ length: 7 }, (_, index) => values[index] === undefined || !members.length
            ? null : members.filter((player) => player.points === values[index]).length / members.length),
            A.mean(members.map((player) => player.points)), members.length];
        }), 1, "sequential", 1, 7);
      }
    }

    private zeroRates(groups: ReturnType<BalancingPlotsWriter["groups"]>): void {
      this.section("3 · Zero-point appearances");
      this.note("Rate = zero-point appearances divided by appearances in that role group. The loss-only view uses classified losing appearances. Missing groups have no bar, not a zero rate.");
      const rows = groups.map((group) => {
        const players = group.games.flatMap((game) => game.players);
        const civ = players.filter((player) => player.role === this.civilian);
        const active = players.filter((player) => player.team === "Civilian team" && player.role !== this.civilian);
        return [group.label, this.zero(civ), this.zero(active)];
      });
      this.addChart("Zero points: Civilians versus active teammates", ["Group", "Plain Civilian", "Sheriff + Doctor"], rows, "bar", {
        colors: [this.colors[0], "#0d9488"], hAxis: { minValue: 0, maxValue: 1, format: "percent" },
      });
      const losses = groups.map((group) => {
        const players = group.games.filter((game) => game.outcome !== "Unknown").flatMap((game) => game.players.filter((player) => !player.won));
        return [group.label, this.zero(players.filter((player) => player.role === this.civilian)),
          this.zero(players.filter((player) => player.team === "Civilian team" && player.role !== this.civilian))];
      });
      if (losses.some((row) => typeof row[1] === "number" || typeof row[2] === "number")) {
        this.addChart("Zero points on classified losses", ["Group", "Plain Civilian", "Sheriff + Doctor"], losses, "bar", {
          colors: [this.colors[0], "#0d9488"], hAxis: { minValue: 0, maxValue: 1, format: "percent" },
        });
      } else this.note("No classified losing appearances are available for the loss-only chart.");
      this.keyTable(["Group", "Civilian zero / apps", "Active zero / apps", "Civilian loss zero / apps", "Active loss zero / apps"], groups.map((group) => {
        const players = group.games.flatMap((game) => game.players);
        const losses = group.games.filter((game) => game.outcome !== "Unknown")
          .flatMap((game) => game.players.filter((player) => !player.won));
        const fraction = (items: BalancingPlayer[]) => `${items.filter((player) => player.points === 0).length} / ${items.length}`;
        return [group.label, fraction(players.filter((player) => player.role === this.civilian)),
          fraction(players.filter((player) => player.team === "Civilian team" && player.role !== this.civilian)),
          fraction(losses.filter((player) => player.role === this.civilian)),
          fraction(losses.filter((player) => player.team === "Civilian team" && player.role !== this.civilian))];
      }));
    }

    private pairedGaps(groups: ReturnType<BalancingPlotsWriter["groups"]>): void {
      const A = BalancingAnalysis;
      this.section("4 · Active teammate points minus plain Civilian points");
      this.note("Each game contributes one paired gap. Blue interval spans the 2.5th–97.5th percentiles of whole-game bootstrap samples; the dot is the mean. Vertical reference is zero. Games with fewer than two pairs have no interval.");
      const rows: { label: string; n: number; value: number | null; low: number | null; high: number | null }[] = [];
      groups.forEach((group) => {
        ["Active roles", MafiaRating.Data.GameRole.Sheriff, MafiaRating.Data.GameRole.Doctor].forEach((label) => {
          const gaps: number[] = [];
          group.games.forEach((game) => {
            const civ = game.players.filter((player) => player.role === this.civilian);
            const active = game.players.filter((player) => label === "Active roles"
              ? player.team === "Civilian team" && player.role !== this.civilian : player.role === label);
            if (civ.length && active.length) gaps.push(A.mean(active.map((player) => player.points))! - A.mean(civ.map((player) => player.points))!);
          });
          const bounds = A.pairedBounds(gaps);
          rows.push({ label: `${group.label} · ${label}`, n: gaps.length, value: A.mean(gaps), low: bounds?.low ?? null, high: bounds?.high ?? null });
        });
      });
      const limits = rows.flatMap((row) => [row.value, row.low, row.high]).filter((value): value is number => value !== null);
      const extent = Math.max(1, ...limits.map(Math.abs));
      this.intervalMatrix(rows, -extent, extent, false);
    }

    private roleHeatmaps(groups: ReturnType<BalancingPlotsWriter["groups"]>): void {
      const A = BalancingAnalysis;
      this.section("5 · Role points across compositions");
      this.note("Rows include all games, role-presence groups, and exact compositions. Gray means absent. The difference matrix subtracts the plain Civilian mean within the same row; values above zero favor the named role.");
      const meanRows = groups.map((group) => {
        const players = group.games.flatMap((game) => game.players);
        return [group.label, ...this.roles.map((role) => A.mean(players.filter((player) => player.role === role).map((player) => player.points))), group.games.length, players.length];
      });
      const max = Math.max(this.pointsCap, ...meanRows.flatMap((row) => row.slice(1, 8)).filter((value): value is number => typeof value === "number"));
      this.subheading("Mean calculated points per appearance");
      this.heatmap(["Group", ...this.roles, "Games", "Apps"], meanRows, max, "sequential", 1, 7);
      const differenceRows = meanRows.map((row) => [row[0], ...row.slice(1, 8).map((value) =>
        typeof value === "number" && typeof row[1] === "number" ? value - row[1] : null), row[8], row[9]]);
      const maxAbs = Math.max(1, ...differenceRows.flatMap((row) => row.slice(1, 8)).filter((value): value is number => typeof value === "number").map(Math.abs));
      this.subheading("Mean points minus plain Civilian mean");
      this.heatmap(["Group", ...this.roles, "Games", "Apps"], differenceRows, maxAbs, "diverging", 1, 7);
    }

    private outcomePoints(games: BalancingGame[]): void {
      const A = BalancingAnalysis;
      this.section("6 · Role points on wins, draws, and losses");
      this.note("Each bar is mean calculated points among appearances with that outcome. Civilian-team appearances in Mafia/Killer draws are losses. Empty categories have no bar.");
      const rows = this.roles.map((role) => {
        const wins: number[] = [], draws: number[] = [], losses: number[] = [];
        games.filter((game) => game.outcome !== "Unknown").forEach((game) => {
          game.players.filter((player) => player.role === role).forEach((player) => {
            if (!player.won) losses.push(player.points);
            else if (game.outcome === "Mafia/Killer draw") draws.push(player.points);
            else wins.push(player.points);
          });
        });
        return [role, A.mean(wins) ?? "", A.mean(draws) ?? "", A.mean(losses) ?? ""];
      });
      this.addChart("Calculated points by outcome and role", ["Role", "Outright win", "Draw", "Loss"], rows, "bar", {
        colors: [this.colors[0], this.colors[3], this.colors[1]], hAxis: { minValue: 0 },
      });
      this.keyTable(["Role", "Win apps", "Draw apps", "Loss apps"], this.roles.map((role) => {
        const players = games.filter((game) => game.outcome !== "Unknown").flatMap((game) =>
          game.players.filter((player) => player.role === role).map((player) => ({ player, outcome: game.outcome })));
        return [role, players.filter((item) => item.player.won && item.outcome !== "Mafia/Killer draw").length,
          players.filter((item) => item.player.won && item.outcome === "Mafia/Killer draw").length,
          players.filter((item) => !item.player.won).length];
      }));
    }

    private teamShares(games: BalancingGame[]): void {
      this.section("7 · Team point share versus seat share");
      this.note("Pooled across all accepted games. Point share = faction points / all points; seat share = faction appearances / all appearances. A bigger point share than seat share indicates more points per appearance than the overall mean.");
      const players = games.flatMap((game) => game.players);
      const total = players.reduce((sum, player) => sum + player.points, 0);
      const rows = BalancingAnalysis.teams.map((team) => {
        const members = players.filter((player) => player.team === team);
        return [team, members.length ? members.length / players.length : "",
          members.length && total ? members.reduce((sum, player) => sum + player.points, 0) / total : ""];
      });
      this.addChart("Seats and awarded points by faction", ["Team", "Seat share", "Point share"], rows, "bar", {
        colors: ["#94a3b8", this.colors[0]], hAxis: { minValue: 0, maxValue: 1, format: "percent" },
      });
    }

    private winVsPoints(groups: ReturnType<BalancingPlotsWriter["groups"]>): void {
      const A = BalancingAnalysis;
      this.section("8 · Civilian points versus civilian-team win rate");
      this.note("Each dot is an exact composition. Both axes use the same classified games. Win points mechanically connect the metrics, so the pattern is descriptive. The key lists game counts.");
      const exact = groups.filter((group) => group.kind === "C");
      const points = exact.map((group) => {
        const valid = group.games.filter((game) => game.outcome !== "Unknown");
        const civ = valid.flatMap((game) => game.players.filter((player) => player.role === this.civilian));
        return { label: group.label, n: valid.length, x: valid.length ? valid.filter((game) => game.outcome === "Civilian win").length / valid.length : null,
          y: A.mean(civ.map((player) => player.points)) };
      }).filter((point) => point.x !== null && point.y !== null);
      if (points.length) {
        this.addChart("Civilian win rate → Civilian mean points", ["Civilian win rate", "Civilian mean Pts"],
          points.map((point) => [point.x!, point.y!]), "scatter", {
            colors: [this.colors[0]], pointSize: 8, hAxis: { minValue: 0, maxValue: 1, format: "percent" }, vAxis: { minValue: 0 },
          });
        this.keyTable(["Composition", "Classified games", "Civilian win rate", "Civilian mean Pts"], points.map((point) => [
          point.label, point.n, Math.round(point.x! * 1000) / 10 + "%", Math.round(point.y! * 100) / 100,
        ]));
      } else this.note("No exact composition has both a classified outcome and a plain Civilian appearance.");
    }

    private components(games: BalancingGame[]): void {
      const A = BalancingAnalysis;
      this.section("9 · Multiplied scoring components and capped scores");
      this.note(`Night, compensation, and guess components include the selected multipliers before the total-score cap. The calculated total also includes win and survival points. Exactly ${this.pointsCap} does not show how many points were clipped.`);
      const players = games.flatMap((game) => game.players);
      this.addChart("Mean component points by role", ["Role", "Night", "Comp", "Guess"], this.roles.map((role) => {
        const members = players.filter((player) => player.role === role);
        return [role, A.mean(members.map((player) => player.night)) ?? "", A.mean(members.map((player) => player.compensation)) ?? "",
          A.mean(members.map((player) => player.guesses)) ?? ""];
      }), "bar", { colors: ["#0d9488", "#f59e0b", "#64748b"], hAxis: { minValue: 0 } });
      this.addChart(`Share of appearances with exactly ${this.pointsCap} points`, ["Role", "At cap"], this.roles.map((role) => {
        const members = players.filter((player) => player.role === role);
        return [role, members.length ? members.filter((player) => player.points === this.pointsCap).length / members.length : ""];
      }), "bar", { colors: ["#0d9488"], hAxis: { minValue: 0, maxValue: 1, format: "percent" } });
    }

    private playerCountWithinRoles(groups: ReturnType<BalancingPlotsWriter["groups"]>): void {
      const A = BalancingAnalysis;
      this.section("10 · Player count within each role-presence group");
      this.note("Each role-presence group has separate charts for civilian-team outright-win rate and plain Civilian points. Only observed player counts appear. Different exact role quantities may still be pooled at the same size.");
      groups.filter((group) => group.kind === "R").forEach((group) => {
        const counts = Array.from(new Set(group.games.map((game) => game.players.length))).sort((a, b) => a - b);
        this.subheading(`${group.label} · ${group.roles}`);
        const rateRows = counts.map((count) => {
          const valid = group.games.filter((game) => game.players.length === count && game.outcome !== "Unknown");
          return [`${count} players (n=${valid.length})`, valid.length ? valid.filter((game) => game.outcome === "Civilian win").length / valid.length : ""];
        });
        if (rateRows.some((row) => typeof row[1] === "number")) {
          this.addChart(`${group.label}: civilian-team outright-win rate by player count`, ["Size", "Win rate"], rateRows, "bar", {
            colors: [this.colors[0]], hAxis: { minValue: 0, maxValue: 1, format: "percent" },
          });
        } else this.note("No classified outcomes are available for this role group's win-rate chart.");
        const pointRows = counts.map((count) => {
          const civ = group.games.filter((game) => game.players.length === count)
            .flatMap((game) => game.players.filter((player) => player.role === this.civilian));
          return [`${count} players (apps=${civ.length})`, A.mean(civ.map((player) => player.points)) ?? ""];
        });
        if (pointRows.some((row) => typeof row[1] === "number")) {
          this.addChart(`${group.label}: plain Civilian mean points by player count`, ["Size", "Mean Pts"], pointRows, "bar", {
            colors: ["#0d9488"], hAxis: { minValue: 0 },
          });
        } else this.note("No plain Civilian appearances are available for this role group's points chart.");
      });
    }

    private addChart(title: string, headers: string[], rows: PlotCell[][], type: PlotChart["type"], options: { [name: string]: unknown }): void {
      if (!rows.length) return;
      this.subheading(title);
      const height = Math.max(300, rows.length * 32 + 110);
      const anchor = this.row;
      const reservedRows = Math.ceil(height / 24) + 2;
      this.ensureRows(anchor + reservedRows);
      this.sheet.setRowHeights(anchor, reservedRows, 24);
      this.row += reservedRows + 1;
      this.charts.push({ anchor, title, data: [headers, ...rows], type, options, height });
    }

    private chartSources(): void {
      if (!this.charts.length) return;
      this.section("Numeric chart source tables");
      this.note("The charts above read these numeric tables. Values are proportions from 0 to 1 or calculated points; blanks mean unavailable. Keep this section visible so the charts remain editable and auditable.");
      this.charts.forEach((chart) => {
        this.subheading(chart.title);
        const start = this.row;
        const data = chart.data;
        const width = data[0].length;
        this.ensureRows(start + data.length);
        const values = data.map((row) => Array.from({ length: width }, (_, index) => row[index] === undefined ? "" : row[index]));
        const source = this.sheet.getRange(start, 1, data.length, width);
        source.setValues(values);
        source.setBorder(true, true, true, true, true, true, "#cbd5e1", SpreadsheetApp.BorderStyle.SOLID);
        source.setWrap(true);
        this.sheet.getRange(start, 1, 1, width).setBackground("#dbeafe").setFontWeight("bold");
        this.row += data.length + 2;
        let builder = this.sheet.newChart().addRange(source).setNumHeaders(1)
          .setPosition(chart.anchor, 1, 0, 0).setOption("title", chart.title)
          .setOption("width", 1220).setOption("height", chart.height)
          .setOption("legend", { position: "bottom" });
        builder = chart.type === "scatter" ? builder.asScatterChart() : builder.asBarChart();
        Object.keys(chart.options).forEach((key) => { builder = builder.setOption(key, chart.options[key]); });
        this.sheet.insertChart(builder.build());
      });
    }

    private intervalMatrix(
      rows: { label: string; n: number; value: number | null; low: number | null; high: number | null }[],
      min: number,
      max: number,
      percent: boolean,
    ): void {
      const start = this.row;
      this.keyTable(["Group", "95% interval / mean marker", "", "", "", "", "", "", "Mean", "Games"], rows.map((item) => {
        const plot = item.value === null ? "N/A" : this.intervalGlyph(item.value, item.low, item.high, min, max);
        const value = (number: number | null) => number === null ? "N/A" : percent
          ? `${(number * 100).toFixed(1)}%` : number.toFixed(2);
        return [item.label, plot, "", "", "", "", "", "", value(item.value), item.n];
      }), 1, 7);
      if (rows.length) {
        this.sheet.getRange(start + 1, 2, rows.length, 7).setFontFamily("Courier New").setFontSize(11);
        rows.forEach((item, index) => {
          const format = (value: number | null) => value === null ? "N/A" : percent ? `${(value * 100).toFixed(1)}%` : value.toFixed(2);
          this.sheet.getRange(start + 1 + index, 2).setNote(`Mean ${format(item.value)}; 95% interval ${format(item.low)} to ${format(item.high)}; paired/classified games ${item.n}.`);
        });
      }
    }

    private intervalGlyph(value: number, low: number | null, high: number | null, min: number, max: number): string {
      const length = 45;
      const position = (number: number) => Math.max(0, Math.min(length - 1, Math.round((number - min) / (max - min) * (length - 1))));
      const chars = Array.from({ length }, () => " ");
      if (min < 0 && max > 0) chars[position(0)] = "│";
      if (low !== null && high !== null) {
        for (let i = position(low); i <= position(high); i++) chars[i] = "─";
      }
      chars[position(value)] = "●";
      return chars.join("");
    }

    private heatmap(
      headers: string[], rows: (string | number | null)[][], extent: number,
      palette: "sequential" | "diverging", firstMetric: number, lastMetric: number,
    ): void {
      if (!rows.length) return;
      const start = this.row;
      this.keyTable(headers, rows.map((row) => row.map((value) => value === null ? "N/A" : value)));
      const colors = rows.map((row) => row.slice(firstMetric, lastMetric + 1).map((value) => {
        if (typeof value !== "number") return "#e5e7eb";
        const strength = Math.max(0, Math.min(1, Math.abs(value) / extent));
        const low = palette === "diverging" && value < 0 ? [255, 237, 213] : [219, 234, 254];
        const high = palette === "diverging" && value < 0 ? [234, 88, 12] : [37, 99, 235];
        const rgb = low.map((channel, i) => Math.round(channel + (high[i] - channel) * strength));
        return `#${rgb.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
      }));
      const metricRange = this.sheet.getRange(start + 1, firstMetric + 1, rows.length, lastMetric - firstMetric + 1);
      metricRange.setBackgrounds(colors);
      metricRange.setFontColors(rows.map((row) => row.slice(firstMetric, lastMetric + 1).map((value) =>
        typeof value === "number" && Math.abs(value) / extent > 0.55 ? "#ffffff" : "#1f2937")));
      if (headers[0] === "Role / score") metricRange.setNumberFormat("0.0%");
      else metricRange.setNumberFormat("0.00");
    }

    private keyTable(headers: string[], rows: (string | number | null)[][], mergedColumn?: number, mergedSpan?: number): void {
      const start = this.row;
      this.ensureRows(start + rows.length + 1);
      const data = [headers, ...rows.map((row) => row.map((value) => value === null ? "N/A" : value))];
      const range = this.sheet.getRange(start, 1, data.length, headers.length);
      range.setValues(data);
      range.setBorder(true, true, true, true, true, true, "#cbd5e1", SpreadsheetApp.BorderStyle.SOLID).setWrap(true);
      this.sheet.getRange(start, 1, 1, headers.length).setBackground("#dbeafe").setFontWeight("bold");
      this.sheet.setRowHeight(start, 42);
      rows.forEach((row, index) => {
        const longest = row.reduce<number>((length, value) => Math.max(length, String(value === null ? "N/A" : value).length), 0);
        if (longest > 55) this.sheet.setRowHeight(start + 1 + index, Math.min(160, Math.ceil(longest / 20) * 18 + 8));
      });
      if (mergedColumn && mergedSpan) {
        for (let i = 0; i < rows.length; i++) {
          this.sheet.getRange(start + 1 + i, mergedColumn + 1, 1, mergedSpan).merge();
        }
      }
      this.row += data.length + 2;
    }

    private banner(title: string, description: string): void {
      this.ensureRows(this.row + 1);
      const titleRange = this.sheet.getRange(this.row++, 1, 1, this.width).merge();
      titleRange.setValue(title).setBackground("#0f172a").setFontColor("#ffffff").setFontSize(16).setFontWeight("bold");
      this.sheet.setRowHeight(this.row - 1, 42);
      this.note(description);
    }

    private section(title: string): void {
      this.ensureRows(this.row);
      const range = this.sheet.getRange(this.row++, 1, 1, this.width).merge();
      range.setValue(title).setBackground("#1e3a5f").setFontColor("#ffffff").setFontWeight("bold").setFontSize(12);
      this.sheet.setRowHeight(this.row - 1, 36);
    }

    private subheading(title: string): void {
      this.ensureRows(this.row);
      const range = this.sheet.getRange(this.row++, 1, 1, this.width).merge();
      range.setValue(title).setBackground("#316475").setFontColor("#ffffff").setFontWeight("bold").setFontSize(11);
      this.sheet.setRowHeight(this.row - 1, 32);
    }

    private note(message: string): void {
      this.ensureRows(this.row);
      const range = this.sheet.getRange(this.row++, 1, 1, this.width).merge();
      range.setValue(message).setBackground("#f1f5f9").setFontColor("#475569").setWrap(true);
      this.sheet.setRowHeight(this.row - 1, Math.max(38, Math.ceil(message.length / 140) * 18 + 10));
    }

    private ensureRows(last: number): void {
      if (this.sheet.getMaxRows() < last) this.sheet.insertRowsAfter(this.sheet.getMaxRows(), last - this.sheet.getMaxRows());
    }

    private zero(players: BalancingPlayer[]): number | string {
      return players.length ? players.filter((player) => player.points === 0).length / players.length : "";
    }

    private wilsonBounds(wins: number, games: number): { low: number; high: number } | null {
      if (!games) return null;
      const z = 1.959963984540054;
      const p = wins / games;
      const denominator = 1 + z * z / games;
      const center = (p + z * z / (2 * games)) / denominator;
      const margin = z * Math.sqrt(p * (1 - p) / games + z * z / (4 * games * games)) / denominator;
      return { low: center - margin, high: center + margin };
    }
  }
}
