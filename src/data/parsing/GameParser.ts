namespace MafiaRating.Data {
  export class GameParser {
    parse(values: unknown[][], gameResultOverride?: GameResult): Game {
      MafiaRating.Gateway.DebugLogger.info(
        `Parsing game values rows=${values.length} resultOverride=${gameResultOverride ? "yes" : "no"}`,
      );
      const gameResult = gameResultOverride || this.parseGameResult(values);
      const players = this.parsePlayers(values);
      const nightActions = this.parseNightActions(values);
      const dayActions = this.parseDayActions(values);
      const predictions = this.parsePredictions(values);
      MafiaRating.Gateway.DebugLogger.info(
        `Parsed game result=${gameResult} players=${players.length} nightActions=${nightActions.length} dayActions=${dayActions.length} predictions=${predictions.length}`,
      );

      return {
        gameResult,
        players,
        rolesInTheGame: this.getRolesInTheGame(players),
        nightActions,
        dayActions,
        predictions,
      };
    }

    private parseGameResult(values: unknown[][]): GameResult {
      const resultValues = [
        this.readCell(values, 21, 3),
        this.readCell(values, 22, 3),
        this.readCell(values, 23, 3),
        this.readCell(values, 24, 3),
      ].filter((value) => value !== "");

      if (resultValues.length !== 1) {
        throw new Error("Expected exactly one game result in C21:C24.");
      }

      return this.parseEnum(GameResult, resultValues[0], "game result");
    }

    private parsePlayers(values: unknown[][]): GamePlayer[] {
      const players: GamePlayer[] = [];

      for (let row = 3; row <= 18; row++) {
        const roleText = this.readCell(values, row, 4);

        if (roleText === "Empty") {
          continue;
        }

        players.push({
          seatIndex: this.parseInteger(this.readCell(values, row, 1), `seat index at A${row}`),
          alive: this.parseAlive(this.readCell(values, row, 2)),
          name: this.readCell(values, row, 3) || "Unnamed",
          role: this.parseEnum(GameRole, roleText, `role at D${row}`),
          penalties: this.parseInteger(this.readCell(values, row, 5) || "0", `penalties at E${row}`),
        });
      }

      return players;
    }

    private parseNightActions(values: unknown[][]): GameNightAction[] {
      const actions: GameNightAction[] = [];
      let nightIndex = 1;

      for (let column = 10; column <= 65; column += 5) {
        for (let row = 19; row <= 25; row++) {
          const actionValue = this.readCell(values, row, column);

          if (actionValue === "" || actionValue === "-") {
            continue;
          }

          actions.push({
            role: this.parseEnum(GameRole, this.readCell(values, row, 4), `night action role at D${row}`),
            nightIndex,
            target: this.parseInteger(actionValue, `night action target at ${this.columnName(column)}${row}`),
          });
        }

        nightIndex += 1;
      }

      return actions;
    }

    private parseDayActions(values: unknown[][]): GameDayAction[] {
      const actions: GameDayAction[] = [];
      let dayIndex = 1;

      for (let column = 6; column <= 61; column += 5) {
        for (let row = 29; row <= 30; row++) {
          const actionValue = this.readCell(values, row, column);

          if (actionValue === "" || actionValue === "-") {
            continue;
          }

          actions.push({
            dayIndex,
            target: this.parseInteger(actionValue, `day action target at ${this.columnName(column)}${row}`),
          });
        }

        dayIndex += 1;
      }

      return actions;
    }

    private getRolesInTheGame(players: GamePlayer[]): GameRole[] {
      const roles: GameRole[] = [];

      players.forEach((player) => {
        if (!roles.includes(player.role)) {
          roles.push(player.role);
        }
      });

      return roles;
    }

    private parsePredictions(values: unknown[][]): GameCompensationPrediction[] {
      const predictions: GameCompensationPrediction[] = [];

      [3, 4].forEach((column) => {
        const compensatedPlayerSeatIndex = this.parseCompensatedPlayerSeatIndex(
          this.readCell(values, 29, column),
        );

        if (compensatedPlayerSeatIndex === null) {
          return;
        }

        predictions.push({
          compensatedPlayerSeatIndex,
          predictedSeatIndexes: this.parsePredictedSeatIndexes(values, column),
        });
      });

      return predictions;
    }

    private parseCompensatedPlayerSeatIndex(value: string): number | null {
      const match = /#(\d{1,2})$/.exec(value);

      return match ? Number(match[1]) : null;
    }

    private parsePredictedSeatIndexes(values: unknown[][], column: number): number[] {
      const predictedSeatIndexes: number[] = [];

      for (let row = 30; row <= 33; row++) {
        const value = this.readCell(values, row, column);

        if (value === "" || value === "-") {
          continue;
        }

        predictedSeatIndexes.push(
          this.parseInteger(value, `compensation prediction at ${this.columnName(column)}${row}`),
        );
      }

      return predictedSeatIndexes;
    }

    private parseAlive(value: string): boolean {
      if (value === "") {
        return true;
      }

      return value.toLowerCase() === "false" || value === "0";
    }

    private parseInteger(value: string, fieldName: string): number {
      const parsed = Number(value);

      if (!Number.isInteger(parsed)) {
        throw new Error(`Expected integer for ${fieldName}.`);
      }

      return parsed;
    }

    private parseEnum<T extends string>(
      enumValues: { [key: string]: T },
      value: string,
      fieldName: string,
    ): T {
      const values = Object.keys(enumValues).map((key) => enumValues[key]);

      const normalizedValue = value.toLowerCase();
      const match = values.find((candidate) => candidate.toLowerCase() === normalizedValue);

      if (match) {
        return match;
      }

      throw new Error(`Unknown ${fieldName}: "${value}".`);
    }

    private readCell(values: unknown[][], row: number, column: number): string {
      const value = values[row - 1] && values[row - 1][column - 1];

      return value === undefined || value === null ? "" : String(value).trim();
    }

    private columnName(column: number): string {
      let name = "";
      let current = column;

      while (current > 0) {
        const remainder = (current - 1) % 26;
        name = String.fromCharCode(65 + remainder) + name;
        current = Math.floor((current - 1) / 26);
      }

      return name;
    }
  }
}
