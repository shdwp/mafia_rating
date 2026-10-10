namespace MafiaRating.Presentation {
  export interface BalancingMultipliers {
    pointsCap: number;
    civilianWin: number;
    mafiaWin: number;
    killerWin: number;
    mafiaSurvival: number;
    civilianNight: number;
    sheriffNight: number;
    doctorNight: number;
    mafiaNight: number;
    donNight: number;
    priestNight: number;
    killerNight: number;
    compensation: number;
    guesses: number;
  }

  export interface BalancingPlayer {
    seat: number;
    nickname: string;
    role: MafiaRating.Data.GameRole;
    team: string;
    points: number;
    night: number;
    compensation: number;
    guesses: number;
    won: boolean;
  }

  export interface BalancingGame {
    id: string;
    day: string | null;
    source: string;
    location: string;
    players: BalancingPlayer[];
    composition: string;
    outcome: string;
  }

  export interface BalancingIssue {
    location: string;
    source: string;
    message: string;
  }

  export interface BalancingAnalysisResult {
    games: BalancingGame[];
    issues: BalancingIssue[];
    excludedGames: number;
    excludedSheets: number;
    dataSets: MafiaRating.Gateway.BalancingDataSet[];
    multipliers: BalancingMultipliers;
  }

  export class BalancingAnalysis {
    static readonly roles = [
      MafiaRating.Data.GameRole.Civilian,
      MafiaRating.Data.GameRole.Sheriff,
      MafiaRating.Data.GameRole.Doctor,
      MafiaRating.Data.GameRole.Mafia,
      MafiaRating.Data.GameRole.Don,
      MafiaRating.Data.GameRole.Priest,
      MafiaRating.Data.GameRole.Killer,
    ];
    static readonly teams = ["Civilian team", "Mafia team", "Killer"];
    static readonly outcomes = ["Civilian win", "Mafia win", "Killer win", "Mafia/Killer draw"];

    static compositionName(key: string, presenceOnly = false): string {
      const counts = key.split("/").map(Number);
      const parts = [
        ["D", counts[4]], ["P", counts[5]], ["M", counts[3]],
        ["S", counts[1]], ["H", counts[2]], ["C", counts[0]], ["K", counts[6]],
      ] as [string, number][];
      let previousTeam = "";
      return parts.map(([letter, count], index) => {
        if (!count || (presenceOnly && letter === "C")) return "";
        const team = index < 3 ? "mafia" : index < 6 ? "civilian" : "killer";
        const symbol = team !== previousTeam ? letter : letter.toLowerCase();
        previousTeam = team;
        return letter === "C" && !presenceOnly ? `${count}${symbol}`
          : presenceOnly ? symbol : symbol + letter.toLowerCase().repeat(count - 1);
      }).join("");
    }

    static rolePresenceName(key: string): string {
      const flags = key.split("/").map(Number);
      return this.compositionName([0, ...flags].join("/"), true);
    }

    static gamesInFrequentCompositions(games: BalancingGame[]): BalancingGame[] {
      const counts = new Map<string, number>();
      games.forEach((game) => counts.set(game.composition, (counts.get(game.composition) || 0) + 1));
      return games.filter((game) => counts.get(game.composition)! >= 3);
    }

    analyze(dataSets: MafiaRating.Gateway.BalancingDataSet[], multipliers: BalancingMultipliers): BalancingAnalysisResult {
      const result: BalancingAnalysisResult = {
        games: [], issues: [], excludedGames: 0, excludedSheets: 0, dataSets, multipliers,
      };
      const fingerprints = new Map<string, BalancingGame>();
      dataSets.forEach((dataSet) => this.readDataSet(dataSet, result, fingerprints));
      return result;
    }

    static team(role: MafiaRating.Data.GameRole): string {
      return MafiaRating.Data.GameRoleHelpers.isCivilian(role)
        ? this.teams[0]
        : MafiaRating.Data.GameRoleHelpers.isMafia(role) ? this.teams[1] : this.teams[2];
    }

    static mean(values: number[]): number | null {
      return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
    }

    static quantile(values: number[], fraction: number): number | null {
      if (!values.length) return null;
      const sorted = values.slice().sort((a, b) => a - b);
      const position = (sorted.length - 1) * fraction;
      const low = Math.floor(position);
      return sorted[low] + (sorted[Math.ceil(position)] - sorted[low]) * (position - low);
    }

    static percent(numerator: number, denominator: number): string {
      return denominator ? `${(100 * numerator / denominator).toFixed(1)}%` : "N/A";
    }

    static number(value: number | null): number | string {
      return value === null ? "N/A" : Math.round(value * 100) / 100;
    }

    static wilson(wins: number, games: number): string {
      if (!games) return "N/A";
      const z = 1.959963984540054;
      const p = wins / games;
      const denominator = 1 + z * z / games;
      const center = (p + z * z / (2 * games)) / denominator;
      const margin = z * Math.sqrt(p * (1 - p) / games + z * z / (4 * games * games)) / denominator;
      return `${(100 * (center - margin)).toFixed(1)}–${(100 * (center + margin)).toFixed(1)}%`;
    }

    // Resample complete per-game paired gaps, never individual teammates.
    static pairedInterval(gaps: number[]): string {
      const bounds = this.pairedBounds(gaps);
      return bounds ? `${bounds.low.toFixed(2)}–${bounds.high.toFixed(2)}` : "N/A";
    }

    static pairedBounds(gaps: number[]): { low: number; high: number } | null {
      if (gaps.length < 2) return null;
      let seed = 20260929;
      const means: number[] = [];
      for (let sample = 0; sample < 1000; sample++) {
        let sum = 0;
        for (let index = 0; index < gaps.length; index++) {
          seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
          sum += gaps[Math.floor(seed / 4294967296 * gaps.length)];
        }
        means.push(sum / gaps.length);
      }
      return { low: this.quantile(means, 0.025)!, high: this.quantile(means, 0.975)! };
    }

    private readDataSet(
      dataSet: MafiaRating.Gateway.BalancingDataSet,
      result: BalancingAnalysisResult,
      fingerprints: Map<string, BalancingGame>,
    ): void {
      const headers = (dataSet.values[0] || []).map((value) => String(value).trim());
      const required = ["Seat", "Nick", "Tbl", "Game", "Role", "Night Pts", "Comp Pts", "Comp Guess Pts", "Win", "Death"];
      const issue = (location: string, message: string) => result.issues.push({
        location: `${dataSet.sheetName}: ${location}`, source: dataSet.spreadsheetUrl, message,
      });
      if (required.some((name) => headers.filter((header) => header === name).length !== 1)) {
        issue("header", "Sheet excluded: missing or duplicate required DATA headers.");
        result.excludedSheets++;
        return;
      }
      const groups = new Map<string, { rows: { values: unknown[]; row: number }[] }>();
      let missingIdentity = false;
      dataSet.values.slice(1).forEach((values, index) => {
        if (values.every((value) => this.blank(value))) return;
        const table = this.positiveInteger(values[headers.indexOf("Tbl")]);
        const game = this.positiveInteger(values[headers.indexOf("Game")]);
        if (table === null || game === null) {
          issue(`row ${index + 2}`, "Sheet excluded: a nonempty row has no valid table/game identity; its incomplete roster cannot be located safely.");
          missingIdentity = true;
          return;
        }
        const key = `${table}/${game}`;
        const group = groups.get(key) || { rows: [] };
        group.rows.push({ values, row: index + 2 });
        groups.set(key, group);
      });
      if (missingIdentity) {
        result.excludedSheets++;
        return;
      }

      groups.forEach((group, key) => {
        const players: BalancingPlayer[] = [];
        let invalid = false;
        const seats = new Set<number>();
        const names = new Set<string>();
        group.rows.forEach(({ values, row }) => {
          const cell = (name: string) => values[headers.indexOf(name)];
          const seat = this.positiveInteger(cell("Seat"));
          const nickname = this.blank(cell("Nick")) ? "" : String(cell("Nick")).trim();
          const role = String(cell("Role")).trim() as MafiaRating.Data.GameRole;
          const night = this.nonnegative(cell("Night Pts"));
          const compensation = this.nonnegative(cell("Comp Pts"));
          const guesses = this.nonnegative(cell("Comp Guess Pts"));
          const won = this.boolean(cell("Win"));
          if (seat === null || !nickname || !BalancingAnalysis.roles.includes(role) ||
            night === null || compensation === null || guesses === null || won === null) {
            issue(`row ${row}`, `Game ${key} excluded: invalid seat, nickname, role, points component, or Win flag (blanks are not zero/false).`);
            invalid = true;
            return;
          }
          if (seats.has(seat) || names.has(nickname)) {
            issue(`row ${row}`, `Game ${key} excluded: duplicate seat or participant.`);
            invalid = true;
          }
          seats.add(seat);
          names.add(nickname);
          players.push({ seat, nickname, role, team: BalancingAnalysis.team(role), points: 0,
            night: night * this.nightMultiplier(role, result.multipliers),
            compensation: compensation * result.multipliers.compensation,
            guesses: guesses * result.multipliers.guesses, won });
        });
        if (invalid) {
          result.excludedGames++;
          return;
        }
        const outcome = this.outcome(players);
        if (outcome === "Unknown") {
          issue(`table/game ${key}`, "Game excluded: Win flags do not identify one consistent winner or Mafia/Killer draw.");
          result.excludedGames++;
          return;
        }
        const config = new MafiaRating.Data.GameCalculationConfig();
        group.rows.forEach(({ values }, index) => {
          const player = players[index];
          const winPoints = !player.won ? 0 : outcome === "Mafia/Killer draw"
            ? config.killerMafiaDrawPoints : outcome === "Killer win"
              ? config.killerWinPoints : player.team === BalancingAnalysis.teams[0]
                ? config.civilianWinPoints : config.mafiaWinPoints;
          const survived = this.blank(values[headers.indexOf("Death")]);
          const survivalPoints = outcome === "Mafia win" && player.team === BalancingAnalysis.teams[1] && survived
            ? config.mafiaAliveWinBonusPoints : 0;
          const winMultiplier = player.team === BalancingAnalysis.teams[0] ? result.multipliers.civilianWin
            : player.team === BalancingAnalysis.teams[1] ? result.multipliers.mafiaWin : result.multipliers.killerWin;
          player.points = Math.min(result.multipliers.pointsCap, winPoints * winMultiplier +
            survivalPoints * result.multipliers.mafiaSurvival + player.night + player.compensation + player.guesses);
        });
        const composition = BalancingAnalysis.roles.map((role) => players.filter((player) => player.role === role).length).join("/");
        const game: BalancingGame = {
          id: `${dataSet.spreadsheetId}/${dataSet.sheetId}/${key}`,
          day: BalancingAnalysis.dayFromSheetName(dataSet.sheetName),
          source: dataSet.spreadsheetUrl,
          location: `${dataSet.sheetName}: table/game ${key}`,
          players, composition, outcome,
        };
        if (Math.max(...players.map((player) => player.seat)) !== players.length) {
          issue(`table/game ${key}`, "Non-contiguous seats: roster may be incomplete. Retained using observed player count.");
        }
        const fingerprint = JSON.stringify(players.slice().sort((a, b) => a.seat - b.seat));
        const previous = fingerprints.get(fingerprint);
        if (previous) {
          issue(`table/game ${key}`, `Possible copied game matching ${previous.location} (${previous.source}). Both retained; review source selection.`);
        } else {
          fingerprints.set(fingerprint, game);
        }
        result.games.push(game);
      });
    }

    static dayFromSheetName(sheetName: string): string | null {
      const match = /^DATA\s+(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/.exec(sheetName.trim());
      if (!match) return null;
      const day = Number(match[1]);
      const month = Number(match[2]);
      const year = Number(match[3].length === 2 ? `20${match[3]}` : match[3]);
      const date = new Date(Date.UTC(year, month - 1, day));
      if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
      return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }

    private nightMultiplier(role: MafiaRating.Data.GameRole, multipliers: BalancingMultipliers): number {
      const R = MafiaRating.Data.GameRole;
      switch (role) {
        case R.Civilian: return multipliers.civilianNight;
        case R.Sheriff: return multipliers.sheriffNight;
        case R.Doctor: return multipliers.doctorNight;
        case R.Mafia: return multipliers.mafiaNight;
        case R.Don: return multipliers.donNight;
        case R.Priest: return multipliers.priestNight;
        case R.Killer: return multipliers.killerNight;
      }
      throw new Error(`Unsupported role: ${role}`);
    }

    private outcome(players: BalancingPlayer[]): string {
      const teams = BalancingAnalysis.teams.map((team) => players.filter((player) => player.team === team));
      if (!teams[0].length || !teams[1].length || teams.some((members) =>
        members.some((member) => member.won !== members[0].won))) return "Unknown";
      const won = teams.map((members) => members.length > 0 && members[0].won);
      if (won[0] && !won[1] && !won[2]) return "Civilian win";
      if (!won[0] && won[1] && !won[2]) return "Mafia win";
      if (!won[0] && !won[1] && won[2]) return "Killer win";
      if (!won[0] && won[1] && won[2]) return "Mafia/Killer draw";
      return "Unknown";
    }

    private blank(value: unknown): boolean {
      return value === undefined || value === null || String(value).trim() === "";
    }

    private nonnegative(value: unknown): number | null {
      if (this.blank(value) || (typeof value !== "number" && typeof value !== "string")) return null;
      const number = Number(value);
      return Number.isFinite(number) && number >= 0 ? number : null;
    }

    private positiveInteger(value: unknown): number | null {
      const number = this.nonnegative(value);
      return number !== null && Number.isInteger(number) && number > 0 ? number : null;
    }

    private boolean(value: unknown): boolean | null {
      if (value === true || value === false) return value;
      if (typeof value !== "string") return null;
      const text = value.trim().toLowerCase();
      return text === "true" ? true : text === "false" ? false : null;
    }
  }
}
