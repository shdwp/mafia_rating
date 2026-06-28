namespace MafiaRating.Presentation {
  export class ScoresSummaryCalculator {
    calculate(
      valuesSets: unknown[][][],
      minimumGames: number,
      minimumGamesForAverageScore: number,
      minimumGamesPerRole: number,
      auxiliaryTableLimit: number,
      calculateAuxiliaryTables: boolean,
      skippedNicknames: string[] = [],
    ): ScoresSeasonReport {
      const entries = new Map<string, ScoresSummaryEntry>();

      MafiaRating.Gateway.DebugLogger.info(
        `Score summary input sets=${valuesSets.length} rows=${valuesSets.reduce((total, values) => total + values.length, 0)} skippedNicknames=${skippedNicknames.length}`,
      );
      valuesSets.forEach((values) => this.addValues(entries, values, skippedNicknames));
      MafiaRating.Gateway.DebugLogger.info(`Score summary aggregated players=${entries.size}`);

      const report = {
        mainTable: this.createMainTable(entries),
        sideTables: calculateAuxiliaryTables ? [
          this.createRankedTable(entries, minimumGamesForAverageScore, "Середній бал", (entry) =>
            this.average(entry.points, entry.games),
            undefined,
            auxiliaryTableLimit,
          ),
          this.createRoleScoreTable(
            entries,
            minimumGamesPerRole,
            auxiliaryTableLimit,
            [
              MafiaRating.Data.GameRole.Civilian,
              MafiaRating.Data.GameRole.Doctor,
              MafiaRating.Data.GameRole.Sheriff,
            ],
            "Середній бал за мирних",
          ),
          this.createRoleScoreTable(
            entries,
            minimumGamesPerRole,
            auxiliaryTableLimit,
            [MafiaRating.Data.GameRole.Mafia, MafiaRating.Data.GameRole.Don, MafiaRating.Data.GameRole.Priest],
            "Середній бал за мафію",
          ),
          this.createRankedTable(
            entries,
            minimumGames,
            "% перемог",
            (entry) => this.percentage(entry.wins, entry.games),
            undefined,
            auxiliaryTableLimit,
            (score) => `${score}%`,
          ),
          this.createRankedTable(
            entries,
            minimumGames,
            "% виголосувано",
            (entry) => this.percentage(entry.votedOut, entry.games),
            (entry) => entry.votedOut > 0,
            auxiliaryTableLimit,
            (score) => `${score}%`,
          ),
          this.createRankedTable(
            entries,
            minimumGames,
            "% вбито",
            (entry) => this.percentage(entry.killedByNight, entry.games),
            (entry) => entry.killedByNight > 0,
            auxiliaryTableLimit,
            (score) => `${score}%`,
          ),
          this.createRankedTable(
            entries,
            minimumGames,
            "Успішність компенсацій",
            (entry) => this.average(entry.compensationGuessPoints, entry.compensationPoints),
            (entry) => entry.compensationPoints > 0,
            auxiliaryTableLimit,
          ),
          this.createRoleNightActionTable(
            entries,
            minimumGamesPerRole,
            auxiliaryTableLimit,
            MafiaRating.Data.GameRole.Don,
            "Сер. нічні бали дона",
          ),
          this.createRoleNightActionTable(
            entries,
            minimumGamesPerRole,
            auxiliaryTableLimit,
            MafiaRating.Data.GameRole.Priest,
            "Сер. нічні бали священика",
          ),
          this.createRoleNightActionTable(
            entries,
            minimumGamesPerRole,
            auxiliaryTableLimit,
            MafiaRating.Data.GameRole.Killer,
            "Сер. нічні бали кілера",
          ),
          this.createRoleNightActionTable(
            entries,
            minimumGamesPerRole,
            auxiliaryTableLimit,
            MafiaRating.Data.GameRole.Sheriff,
            "Сер. нічні бали шерифа",
          ),
          this.createRoleNightActionTable(
            entries,
            minimumGamesPerRole,
            auxiliaryTableLimit,
            MafiaRating.Data.GameRole.Doctor,
            "Сер. нічні бали лікаря",
          ),
        ] : [],
      };

      MafiaRating.Gateway.DebugLogger.info(
        `Score summary report mainRows=${report.mainTable.length} auxTables=${report.sideTables.length}`,
      );
      return report;
    }

    private createMainTable(entries: Map<string, ScoresSummaryEntry>): (string | number)[][] {
      const rows = Array.from(entries.entries())
        .sort((left, right) => right[1].points - left[1].points || left[0].localeCompare(right[0]));
      const headers = [
        "Нікнейм",
        "Ігри",
        "Бали",
        "Перемоги",
        "Середній бал",
      ];
      const values = rows.map(([nickname, entry], index) => {
        const row: (string | number)[] = [
          nickname,
          entry.games,
          entry.points,
          entry.wins,
          this.average(entry.points, entry.games),
        ];

        return [index + 1, ...row];
      });

      return [
        ["Місце", ...headers],
        ...values,
      ];
    }

    private addValues(
      entries: Map<string, ScoresSummaryEntry>,
      values: unknown[][],
      skippedNicknames: string[],
    ): void {
      values.slice(1).forEach((row) => {
        const nickname = this.readCell(row, 2);

        if (!nickname || skippedNicknames.includes(nickname)) {
          return;
        }

        const entry = entries.get(nickname) || {
          games: 0,
          wins: 0,
          points: 0,
          compensationGuessPoints: 0,
          compensationPoints: 0,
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
        const compensationGuessPoints = this.readNumber(row, 9);
        const death = this.readCell(row, 12);
        const hasGame = this.readCell(row, 6) !== "";

        entry.games += hasGame ? 1 : 0;
        entry.wins += this.readCell(row, 10).toLowerCase() === "true" ? 1 : 0;
        entry.points += points;
        entry.compensationGuessPoints += compensationGuessPoints;
        entry.compensationPoints += compensationPoints;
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
      );
    }

    private createRoleNightActionTable(
      entries: Map<string, ScoresSummaryEntry>,
      minimumGamesPerRole: number,
      auxiliaryTableLimit: number,
      role: MafiaRating.Data.GameRole,
      scoreColumnName: string,
    ): ScoresRankedTable {
      return this.createRankedTable(
        entries,
        0,
        scoreColumnName,
        (entry) => this.average(entry.roleNightActionPoints[role] || 0, entry.roleGames[role] || 0),
        (entry) => {
          const roleGames = entry.roleGames[role] || 0;

          return roleGames > 0 && roleGames >= minimumGamesPerRole;
        },
        auxiliaryTableLimit,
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
    ): ScoresRankedTable {
      const shouldInclude = include || (() => true);
      const rows = this.eligibleEntries(entries, minimumGames)
        .filter(([, entry]) => shouldInclude(entry))
        .map(([nickname, entry]) => ({
          nickname,
          score: score(entry),
        }))
        .filter((row) => row.score !== 0)
        .sort((left, right) => right.score - left.score || left.nickname.localeCompare(right.nickname))
        .slice(0, limit);

      return {
        rows: [
          ["Місце", "Нікнейм", scoreColumnName],
          ...this.padRows(
            rows.map((row, index) => [index + 1, row.nickname, formatScore(row.score)]),
            limit,
          ),
        ],
      };
    }

    private padRows(rows: (string | number)[][], length: number): (string | number)[][] {
      const result = rows.slice();

      while (result.length < length) {
        result.push(["", "", ""]);
      }

      return result;
    }

    private sumRoleValues(values: { [role: string]: number }, roles: MafiaRating.Data.GameRole[]): number {
      return roles.reduce((sum, role) => sum + (values[role] || 0), 0);
    }

    private eligibleEntries(
      entries: Map<string, ScoresSummaryEntry>,
      minimumGames: number,
    ): [string, ScoresSummaryEntry][] {
      return Array.from(entries.entries()).filter(([, entry]) => entry.games >= minimumGames);
    }

    private average(points: number, games: number): number {
      return games === 0 ? 0 : Math.round((points / games) * 100) / 100;
    }

    private percentage(count: number, games: number): number {
      return games === 0 ? 0 : Math.round((count / games) * 100);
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

  export class ScoresReportWriter {
    write(sheet: GoogleAppsScript.Spreadsheet.Sheet, report: ScoresSeasonReport): void {
      MafiaRating.Gateway.DebugLogger.info(
        `Writing score report sheet=${sheet.getName()} mainRows=${report.mainTable.length} auxTables=${report.sideTables.length}`,
      );
      const tableWidth = 3;
      const tableHeight = report.sideTables.reduce(
        (height, table) => Math.max(height, table.rows.length),
        1,
      );
      const tablesPerRow = 3;
      const gap = 1;
      const verticalGap = 2;
      const startRow = 2;
      const sideTableStartRow = startRow + 2;
      const startColumn = 2;
      const sideTableStartColumn = startColumn + report.mainTable[0].length + gap + 1;

      sheet
        .getRange(startRow, startColumn, report.mainTable.length, report.mainTable[0].length)
        .setValues(report.mainTable);

      report.sideTables.forEach((table, index) => {
        const rowOffset = Math.floor(index / tablesPerRow) * (tableHeight + verticalGap);
        const columnOffset = (index % tablesPerRow) * (tableWidth + gap);

        sheet
          .getRange(sideTableStartRow + rowOffset, sideTableStartColumn + columnOffset, table.rows.length, tableWidth)
          .setValues(table.rows);
      });
      MafiaRating.Gateway.DebugLogger.info(`Score report written sheet=${sheet.getName()}`);
    }

    erase(sheet: GoogleAppsScript.Spreadsheet.Sheet): void {
      const lastRow = Math.max(sheet.getLastRow(), 2);
      const mainStartRow = 2;
      const mainStartColumn = 2;
      const mainWidth = 6;
      const sideStartRow = 4;
      const sideTableWidth = 3;
      const sideTableStartColumns = [10, 14, 18];

      sheet
        .getRange(mainStartRow, mainStartColumn, lastRow - mainStartRow + 1, mainWidth)
        .clearContent();

      if (lastRow < sideStartRow) {
        MafiaRating.Gateway.DebugLogger.info(`Score tables erased sheet=${sheet.getName()}`);
        return;
      }

      sideTableStartColumns.forEach((column) => {
        sheet
          .getRange(sideStartRow, column, lastRow - sideStartRow + 1, sideTableWidth)
          .clearContent();
      });
      MafiaRating.Gateway.DebugLogger.info(`Score tables erased sheet=${sheet.getName()}`);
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
    wins: number;
    points: number;
    compensationGuessPoints: number;
    compensationPoints: number;
    killedByNight: number;
    votedOut: number;
    roleGames: { [role: string]: number };
    rolePoints: { [role: string]: number };
    roleNightActionPoints: { [role: string]: number };
  }
}
