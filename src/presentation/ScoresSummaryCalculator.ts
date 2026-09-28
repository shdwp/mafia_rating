namespace MafiaRating.Presentation {
  export class ScoresSummaryCalculator {
    calculate(
      valuesSets: unknown[][][],
      minimumGamesByAuxiliaryTable: number[],
      auxiliaryTableLimit: number,
      calculateAuxiliaryTables: boolean,
      skippedNicknames: string[] = [],
      ratingByAuxiliaryTable: ScoresRatingParameters[] = [{ k: 0, b: 0 }],
      includeDays = false,
    ): ScoresSeasonReport {
      const entries = new Map<string, ScoresSummaryEntry>();

      MafiaRating.Gateway.DebugLogger.info(
        `Score summary input sets=${valuesSets.length} rows=${valuesSets.reduce((total, values) => total + values.length, 0)} skippedNicknames=${skippedNicknames.length}`,
      );
      valuesSets.forEach((values) => this.addValues(entries, values, skippedNicknames));
      MafiaRating.Gateway.DebugLogger.info(`Score summary aggregated players=${entries.size}`);
      const minimumGames = (tableIndex: number) =>
        this.getMinimumGamesByAuxiliaryTable(minimumGamesByAuxiliaryTable, tableIndex);

      const ratingParameters = (tableIndex: number) =>
        ratingByAuxiliaryTable[Math.min(tableIndex, ratingByAuxiliaryTable.length - 1)];

      const report = {
        mainTable: this.createMainTable(entries, includeDays),
        sideTables: calculateAuxiliaryTables ? [
          this.createRankedTable(entries, minimumGames(0), "С.бал", (entry) =>
            this.average(entry.points, entry.games),
            undefined,
            auxiliaryTableLimit,
            undefined,
            undefined,
            true,
            1,
          ),
          this.createRoleScoreTable(
            entries,
            minimumGames(1),
            auxiliaryTableLimit,
            [
              MafiaRating.Data.GameRole.Civilian,
              MafiaRating.Data.GameRole.Doctor,
              MafiaRating.Data.GameRole.Sheriff,
            ],
            "С.бал",
            2,
          ),
          this.createRoleScoreTable(
            entries,
            minimumGames(2),
            auxiliaryTableLimit,
            [MafiaRating.Data.GameRole.Mafia, MafiaRating.Data.GameRole.Don, MafiaRating.Data.GameRole.Priest],
            "С.бал",
            3,
          ),
          this.createRankedTable(
            entries,
            minimumGames(3),
            "%перемог",
            (entry) => this.percentage(entry.wins, entry.games),
            undefined,
            auxiliaryTableLimit,
            undefined,
            undefined,
            false,
            4,
          ),
          this.createRankedTable(
            entries,
            minimumGames(4),
            "%виголосувано",
            (entry) => this.percentage(entry.votedOut, entry.games),
            (entry) => entry.votedOut > 0,
            auxiliaryTableLimit,
            undefined,
            undefined,
            false,
            5,
          ),
          this.createRankedTable(
            entries,
            minimumGames(5),
            "%вбито",
            (entry) => this.percentage(entry.killedByNight, entry.games),
            (entry) => entry.killedByNight > 0,
            auxiliaryTableLimit,
            undefined,
            undefined,
            false,
            6,
          ),
          this.createRankedTable(
            entries,
            minimumGames(6),
            "%вбито 1ніч",
            (entry) => this.percentage(entry.killedInFirstNight, entry.nonMafiaGames),
            (entry) => entry.killedInFirstNight > 0,
            auxiliaryTableLimit,
            undefined,
            (entry) => entry.nonMafiaGames,
            false,
            7,
          ),
          this.createRoleNightActionTable(
            entries,
            minimumGames(7),
            auxiliaryTableLimit,
            MafiaRating.Data.GameRole.Don,
            "Рейтинг",
            8,
            ratingParameters(0),
          ),
          this.createRoleNightActionTable(
            entries,
            minimumGames(8),
            auxiliaryTableLimit,
            MafiaRating.Data.GameRole.Priest,
            "Рейтинг",
            9,
            ratingParameters(1),
          ),
          this.createRoleNightActionTable(
            entries,
            minimumGames(9),
            auxiliaryTableLimit,
            MafiaRating.Data.GameRole.Killer,
            "Рейтинг",
            10,
            ratingParameters(2),
          ),
          this.createRoleNightActionTable(
            entries,
            minimumGames(10),
            auxiliaryTableLimit,
            MafiaRating.Data.GameRole.Sheriff,
            "Рейтинг",
            11,
            ratingParameters(3),
          ),
          this.createRoleNightActionTable(
            entries,
            minimumGames(11),
            auxiliaryTableLimit,
            MafiaRating.Data.GameRole.Doctor,
            "Рейтинг",
            12,
            ratingParameters(4),
          ),
        ] : [],
      };

      MafiaRating.Gateway.DebugLogger.info(
        `Score summary report mainRows=${report.mainTable.length} auxTables=${report.sideTables.length}`,
      );
      return report;
    }

    private createMainTable(
      entries: Map<string, ScoresSummaryEntry>,
      includeDays: boolean,
    ): (string | number)[][] {
      const rows = Array.from(entries.entries())
        .sort((left, right) =>
          right[1].points - left[1].points ||
          right[1].games - left[1].games ||
          left[0].localeCompare(right[0])
        );
      const pointMedals = this.createMedalLookup(rows.map(([, entry]) => entry.points));
      const headers = [
        "Нікнейм",
        ...(includeDays ? ["Дні"] : []),
        "Ігри",
        "Бали",
        "Перемоги",
        "Середній бал",
      ];
      const values = rows.map(([nickname, entry], index) => {
        const row: (string | number)[] = [
          `${pointMedals.get(entry.points) || ""}${nickname}`,
          ...(includeDays ? [entry.days] : []),
          entry.games,
          entry.points,
          entry.wins,
          this.average(entry.points, entry.games),
        ];

        return [index + 1, ...row];
      });

      return [
        ["№", ...headers],
        ...values,
      ];
    }

    private addValues(
      entries: Map<string, ScoresSummaryEntry>,
      values: unknown[][],
      skippedNicknames: string[],
    ): void {
      const attendedNicknames = new Set<string>();

      values.slice(1).forEach((row) => {
        const nickname = this.readCell(row, 2);

        if (!nickname || skippedNicknames.includes(nickname)) {
          return;
        }

        const entry = entries.get(nickname) || {
          games: 0,
          days: 0,
          nonMafiaGames: 0,
          wins: 0,
          points: 0,
          killedInFirstNight: 0,
          killedByNight: 0,
          votedOut: 0,
          roleGames: {},
          rolePoints: {},
          roleNightActionPoints: {},
        };
        const role = this.readCell(row, 5);
        const points = this.readNumber(row, 6);
        const nightActionPoints = this.readNumber(row, 7);
        const compensationPoints = this.readNumber(row, 8);
        const death = this.readCell(row, 12);
        const hasGame = this.readCell(row, 6) !== "";
        const hasNonMafiaGame = hasGame &&
          !MafiaRating.Data.GameRoleHelpers.isMafia(role as MafiaRating.Data.GameRole);

        entry.games += hasGame ? 1 : 0;
        if (hasGame && !attendedNicknames.has(nickname)) {
          entry.days += 1;
          attendedNicknames.add(nickname);
        }
        entry.nonMafiaGames += hasNonMafiaGame ? 1 : 0;
        entry.wins += this.readCell(row, 10).toLowerCase() === "true" ? 1 : 0;
        entry.points += points;
        entry.killedInFirstNight += hasNonMafiaGame && compensationPoints > 0 ? 1 : 0;
        entry.killedByNight += ["Mafia", "Killer"].includes(death) ? 1 : 0;
        entry.votedOut += death === "Vote" ? 1 : 0;

        if (role && hasGame) {
          entry.roleGames[role] = (entry.roleGames[role] || 0) + 1;
          entry.rolePoints[role] = (entry.rolePoints[role] || 0) + points;
          entry.roleNightActionPoints[role] =
            (entry.roleNightActionPoints[role] || 0) + nightActionPoints;
        }

        entries.set(nickname, entry);
      });
    }

    private createRoleScoreTable(
      entries: Map<string, ScoresSummaryEntry>,
      minimumGamesPerRole: number,
      auxiliaryTableLimit: number,
      roles: MafiaRating.Data.GameRole[],
      scoreColumnName: string,
      auxiliaryTableIndex: number,
    ): ScoresRankedTable {
      return this.createRankedTable(
        entries,
        0,
        scoreColumnName,
        (entry) => {
          const roleGames = this.sumRoleValues(entry.roleGames, roles);

          return this.average(this.sumRoleValues(entry.rolePoints, roles), roleGames);
        },
        (entry) => this.sumRoleValues(entry.roleGames, roles) >= minimumGamesPerRole,
        auxiliaryTableLimit,
        undefined,
        (entry) => this.sumRoleValues(entry.roleGames, roles),
        false,
        auxiliaryTableIndex,
      );
    }

    private createRoleNightActionTable(
      entries: Map<string, ScoresSummaryEntry>,
      minimumGamesPerRole: number,
      auxiliaryTableLimit: number,
      role: MafiaRating.Data.GameRole,
      scoreColumnName: string,
      auxiliaryTableIndex: number,
      ratingParameters: ScoresRatingParameters,
    ): ScoresRankedTable {
      return this.createRankedTable(
        entries,
        0,
        scoreColumnName,
        (entry) => this.average(
          (entry.roleNightActionPoints[role] || 0) + ratingParameters.k * ratingParameters.b,
          (entry.roleGames[role] || 0) + ratingParameters.k,
        ),
        (entry) => {
          const roleGames = entry.roleGames[role] || 0;

          return roleGames > 0 && roleGames >= minimumGamesPerRole;
        },
        auxiliaryTableLimit,
        undefined,
        (entry) => entry.roleGames[role] || 0,
        false,
        auxiliaryTableIndex,
        "С.бал / ігри",
        (entry, games) => `${this.average(entry.roleNightActionPoints[role] || 0, games).toFixed(2)} / ${games}`,
      );
    }

    private createRankedTable(
      entries: Map<string, ScoresSummaryEntry>,
      minimumGames: number,
      scoreColumnName: string,
      score: (entry: ScoresSummaryEntry) => number,
      include: ((entry: ScoresSummaryEntry) => boolean) | undefined,
      limit: number,
      formatScore: (score: number) => string | number = (score) => score,
      rankGames: (entry: ScoresSummaryEntry) => number = (entry) => entry.games,
      showFirstPlaceMedal = false,
      auxiliaryTableIndex = 0,
      gamesColumnName = "Ігри",
      formatGames: (entry: ScoresSummaryEntry, games: number) => string | number = (_entry, games) => games,
    ): ScoresRankedTable {
      const shouldInclude = include || (() => true);
      const rowsWithScores = Array.from(entries.entries())
        .filter(([, entry]) => shouldInclude(entry))
        .map(([nickname, entry]) => ({
          nickname,
          score: score(entry),
          games: rankGames(entry),
          formattedGames: formatGames(entry, rankGames(entry)),
        }));

      rowsWithScores
        .filter((row) => row.games > 0)
        .forEach((row) =>
          MafiaRating.Gateway.DebugLogger.info(
            `Aux table #${auxiliaryTableIndex} participant="${row.nickname}" games=${row.games} minimumGames=${minimumGames} score=${formatScore(row.score)}`,
          ),
        );

      const rows = rowsWithScores
        .filter((row) => row.games >= minimumGames)
        .filter((row) => row.score !== 0)
        .sort((left, right) =>
          right.score - left.score ||
          right.games - left.games ||
          left.nickname.localeCompare(right.nickname)
        )
        .slice(0, limit);
      const scoreMedals = showFirstPlaceMedal
        ? this.createFirstPlaceMedalLookup(rows.map((row) => row.score))
        : new Map<number, string>();

      return {
        rows: [
          ["№", "Нікнейм", gamesColumnName, scoreColumnName],
          ...this.padRows(
            rows.map((row, index) => [
              index + 1,
              `${scoreMedals.get(row.score) || ""}${row.nickname}`,
              row.formattedGames,
              formatScore(row.score),
            ]),
            limit,
          ),
        ],
      };
    }

    private padRows(rows: (string | number)[][], length: number): (string | number)[][] {
      const result = rows.slice();

      while (result.length < length) {
        result.push(["", "", "", ""]);
      }

      return result;
    }

    private sumRoleValues(values: { [role: string]: number }, roles: MafiaRating.Data.GameRole[]): number {
      return roles.reduce((sum, role) => sum + (values[role] || 0), 0);
    }

    private getMinimumGamesByAuxiliaryTable(values: number[], tableIndex: number): number {
      return values[Math.min(tableIndex, values.length - 1)];
    }

    private average(points: number, games: number): number {
      return games === 0 ? 0 : points / games;
    }

    private percentage(count: number, games: number): number {
      return games === 0 ? 0 : count / games;
    }

    private createMedalLookup(scores: number[]): Map<number, string> {
      const medals = ["\uD83E\uDD47", "\uD83E\uDD48", "\uD83E\uDD49"];
      const uniqueScores = scores
        .filter((score, index, values) => values.indexOf(score) === index)
        .sort((left, right) => right - left)
        .slice(0, medals.length);

      return new Map(uniqueScores.map((score, index) => [score, medals[index]]));
    }

    private createFirstPlaceMedalLookup(scores: number[]): Map<number, string> {
      if (scores.length === 0) {
        return new Map();
      }

      return new Map([[Math.max(...scores), "\uD83E\uDD47"]]);
    }

    private readNumber(row: unknown[], column: number): number {
      const value = this.readCell(row, column);

      return value === "" ? 0 : Number(value);
    }

    private readCell(row: unknown[], column: number): string {
      const value = row[column - 1];

      return value === undefined || value === null ? "" : String(value).trim();
    }
  }

  export class ScoresReportLayout {
    static readonly auxiliaryTableCount = 12;
    static readonly auxiliaryTableStartRow = 5;
    static readonly auxiliaryTableStartColumn = 10;
    static readonly auxiliaryTableWidth = 4;
    static readonly auxiliaryTablesPerRow = 3;
    static readonly auxiliaryTableGap = 1;
    static readonly auxiliaryTableVerticalGap = 2;
    static readonly defaultAuxiliaryTableHeight = 6;

    static getAuxiliaryTablePosition(index: number, tableHeight: number): { row: number; column: number } {
      return {
        row: this.auxiliaryTableStartRow +
          Math.floor(index / this.auxiliaryTablesPerRow) * (tableHeight + this.auxiliaryTableVerticalGap),
        column: this.auxiliaryTableStartColumn +
          (index % this.auxiliaryTablesPerRow) * (this.auxiliaryTableWidth + this.auxiliaryTableGap),
      };
    }

    static getAuxiliaryMinimumGamesPosition(index: number): { row: number; column: number } {
      const tablePosition = this.getAuxiliaryTablePosition(index, this.defaultAuxiliaryTableHeight);

      return {
        row: tablePosition.row - 1,
        column: tablePosition.column + 2,
      };
    }
  }

  export class ScoresReportWriter {
    write(sheet: GoogleAppsScript.Spreadsheet.Sheet, report: ScoresSeasonReport): void {
      MafiaRating.Gateway.DebugLogger.info(
        `Writing score report sheet=${sheet.getName()} mainRows=${report.mainTable.length} auxTables=${report.sideTables.length}`,
      );
      const tableHeight = report.sideTables.reduce(
        (height, table) => Math.max(height, table.rows.length),
        1,
      );
      const startRow = 2;
      const startColumn = 2;

      sheet
        .getRange(startRow, startColumn, report.mainTable.length, report.mainTable[0].length)
        .setValues(report.mainTable);

      report.sideTables.forEach((table, index) => {
        const position = ScoresReportLayout.getAuxiliaryTablePosition(index, tableHeight);

        sheet
          .getRange(
            position.row,
            position.column,
            table.rows.length,
            ScoresReportLayout.auxiliaryTableWidth,
          )
          .setValues(table.rows);
      });
      MafiaRating.Gateway.DebugLogger.info(`Score report written sheet=${sheet.getName()}`);
    }

    erase(sheet: GoogleAppsScript.Spreadsheet.Sheet, report?: ScoresSeasonReport): void {
      const lastRow = Math.max(sheet.getLastRow(), 2);
      const mainStartRow = 2;
      const mainStartColumn = 2;
      const mainWidth = Math.max(
        report ? report.mainTable[0].length : 6,
        sheet.getRange(mainStartRow, mainStartColumn + 2).getDisplayValue() === "Дні" ||
        sheet.getRange(mainStartRow, mainStartColumn + 6).getDisplayValue() === "Дні" ? 7 : 6,
      );
      const sideStartRow = ScoresReportLayout.auxiliaryTableStartRow;
      const sideTableWidth = ScoresReportLayout.auxiliaryTableWidth;
      const sideTableStartColumns = Array.from(
        { length: ScoresReportLayout.auxiliaryTablesPerRow },
        (_, index) => ScoresReportLayout.getAuxiliaryTablePosition(index, 1).column,
      );
      const previousSideTableWidth = 3;
      const previousSideTableStartColumns = [10, 14, 18];

      sheet
        .getRange(mainStartRow, mainStartColumn, lastRow - mainStartRow + 1, mainWidth)
        .clearContent();

      if (lastRow < sideStartRow) {
        MafiaRating.Gateway.DebugLogger.info(`Score tables erased sheet=${sheet.getName()}`);
        return;
      }

      if (report && report.sideTables.length > 0) {
        const tableHeight = report.sideTables.reduce(
          (height, table) => Math.max(height, table.rows.length),
          1,
        );
        report.sideTables.forEach((table, index) => {
          const position = ScoresReportLayout.getAuxiliaryTablePosition(index, tableHeight);

          sheet
            .getRange(position.row, position.column, table.rows.length, sideTableWidth)
            .clearContent();
        });
        MafiaRating.Gateway.DebugLogger.info(`Score tables erased sheet=${sheet.getName()}`);
        return;
      }

      sideTableStartColumns.forEach((column) => {
        sheet
          .getRange(sideStartRow, column, lastRow - sideStartRow + 1, sideTableWidth)
          .clearContent();
      });
      previousSideTableStartColumns.forEach((column) => {
        sheet
          .getRange(sideStartRow, column, lastRow - sideStartRow + 1, previousSideTableWidth)
          .clearContent();
      });
      MafiaRating.Gateway.DebugLogger.info(`Score tables erased sheet=${sheet.getName()}`);
    }
  }

  export interface ScoresRatingParameters {
    k: number;
    b: number;
  }

  export class ScoresRatingConfiguration {
    static parse(value: string): ScoresRatingParameters[] {
      return value.split(";").map((item) => {
        const values = item.split(",").map((part) => part.trim());
        const k = Number(values[0]);
        const b = Number(values[1]);

        if (
          values.length !== 2 ||
          values.some((part) => part === "") ||
          !Number.isFinite(k) || k < 0 ||
          !Number.isFinite(b)
        ) {
          throw new Error("Auxiliary table ratings must be semicolon-separated k,b pairs: k must be a non-negative number and b a number.");
        }

        return { k, b };
      });
    }
  }

  export interface ScoresSeasonReport {
    mainTable: (string | number)[][];
    sideTables: ScoresRankedTable[];
  }

  export interface ScoresRankedTable {
    rows: (string | number)[][];
  }

  interface ScoresSummaryEntry {
    games: number;
    days: number;
    nonMafiaGames: number;
    wins: number;
    points: number;
    killedInFirstNight: number;
    killedByNight: number;
    votedOut: number;
    roleGames: { [role: string]: number };
    rolePoints: { [role: string]: number };
    roleNightActionPoints: { [role: string]: number };
  }
}
