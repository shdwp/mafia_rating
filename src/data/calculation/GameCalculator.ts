namespace MafiaRating.Data {
  export class GameCalculator {
    private readonly config = new GameCalculationConfig();

    calculate(game: Game): GameCalculationResult {
      MafiaRating.Gateway.DebugLogger.info(
        `Calculating game result=${game.gameResult} players=${game.players.length}`,
      );
      const result = new GameCalculationResult();

      game.players.forEach((player) => {
        const entry = new GameCalculationResultEntry();
        entry.seatIndex = player.seatIndex;
        entry.role = player.role;
        entry.causeOfDeath = this.findCauseOfDeath(game, player);
        entry.hasWon = this.hasWon(game.gameResult, player.role);
        entry.winPoints = this.calculateWinPoints(game.gameResult, player.role);
        entry.aliveBonusPoints = this.calculateAliveBonusPoints(game.gameResult, player);
        entry.penalties = player.penalties;

        result.entries.set(player.name, entry);
      });

      this.applyCompensationPoints(game, result);
      this.applySheriffCheckPoints(game, result);
      this.applyDoctorHealPoints(game, result);
      this.applyKillerTargetPoints(game, result);
      this.applyPriestBlockPoints(game, result);
      this.applyDonBonusPoints(game, result);

      MafiaRating.Gateway.DebugLogger.info(`Calculated game entries=${result.entries.size}`);
      return result;
    }

    private findCauseOfDeath(game: Game, player: GamePlayer): string {
      if (player.alive) {
        return "";
      }

      if (game.dayActions.some((action) => action.target === player.seatIndex)) {
        return "Vote";
      }

      const nightAction = game.nightActions.find(
        (action) =>
          action.target === player.seatIndex &&
          (GameRoleHelpers.isMafia(action.role) || action.role === GameRole.Killer),
      );

      if (!nightAction) {
        return "";
      }

      return nightAction.role === GameRole.Killer ? "Killer" : "Mafia";
    }

    private hasWon(gameResult: GameResult, role: GameRole): boolean {
      if (gameResult === GameResult.CiviliansWon) {
        return GameRoleHelpers.isCivilian(role);
      }

      if (gameResult === GameResult.MafiaWon) {
        return GameRoleHelpers.isMafia(role);
      }

      if (gameResult === GameResult.KillerWon) {
        return role === GameRole.Killer;
      }

      if (gameResult === GameResult.KillerMafiaDraw) {
        return GameRoleHelpers.isMafia(role) || role === GameRole.Killer;
      }

      return false;
    }

    private calculateWinPoints(gameResult: GameResult, role: GameRole): number {
      if (gameResult === GameResult.CiviliansWon && GameRoleHelpers.isCivilian(role)) {
        return this.config.civilianWinPoints;
      }

      if (gameResult === GameResult.MafiaWon && GameRoleHelpers.isMafia(role)) {
        return this.config.mafiaWinPoints;
      }

      if (gameResult === GameResult.KillerWon && role === GameRole.Killer) {
        return this.config.killerWinPoints;
      }

      if (
        gameResult === GameResult.KillerMafiaDraw &&
        (GameRoleHelpers.isMafia(role) || role === GameRole.Killer)
      ) {
        return this.config.killerMafiaDrawPoints;
      }

      return 0;
    }

    private calculateAliveBonusPoints(gameResult: GameResult, player: GamePlayer): number {
      if (
        gameResult === GameResult.MafiaWon &&
        player.alive &&
        GameRoleHelpers.isMafia(player.role)
      ) {
        return this.config.mafiaAliveWinBonusPoints;
      }

      return 0;
    }

    private applyCompensationPoints(game: Game, result: GameCalculationResult): void {
      const mafiaSeatIndexes = game.players
        .filter((player) => GameRoleHelpers.isMafia(player.role))
        .map((player) => player.seatIndex);

      game.predictions.forEach((prediction) => {
        const player = game.players.find(
          (candidate) => candidate.seatIndex === prediction.compensatedPlayerSeatIndex,
        );

        if (!player) {
          throw new Error(
            `Compensation player #${prediction.compensatedPlayerSeatIndex} was not found.`,
          );
        }

        const entry = result.entries.get(player.name);

        if (!entry) {
          throw new Error(`Calculation result entry for "${player.name}" was not found.`);
        }

        entry.compensationPoints += this.config.compensationParticipationPoints;
        if (GameRoleHelpers.isMafia(player.role)) {
          return;
        }

        entry.compensationGuessPoints += this.calculateCompensationMatchPoints(
          mafiaSeatIndexes,
          prediction.predictedSeatIndexes,
        );
      });
    }

    private calculateCompensationMatchPoints(
      mafiaSeatIndexes: number[],
      predictedSeatIndexes: number[],
    ): number {
      if (mafiaSeatIndexes.length === 0) {
        return 0;
      }

      const correctlyPredictedMafiaCount = mafiaSeatIndexes.filter((seatIndex) =>
        predictedSeatIndexes.includes(seatIndex),
      ).length;
      const matchRatio = correctlyPredictedMafiaCount / mafiaSeatIndexes.length;

      if (matchRatio === 1) {
        return this.config.compensationFullMatchPoints;
      }

      if (matchRatio >= 0.5) {
        return this.config.compensationPartialMatchPoints;
      }

      return 0;
    }

    private applySheriffCheckPoints(game: Game, result: GameCalculationResult): void {
      const sheriff = game.players.find((player) => player.role === GameRole.Sheriff);

      if (!sheriff) {
        return;
      }

      const checkedMafiaSeatIndexes = this.unique(
        game.nightActions
          .filter((action) => action.role === GameRole.Sheriff)
          .filter((action) => this.isMafiaSeatIndex(game, action.target))
          .map((action) => action.target),
      );
      const entry = result.entries.get(sheriff.name);

      if (!entry) {
        throw new Error(`Calculation result entry for "${sheriff.name}" was not found.`);
      }

      entry.sheriffCheckPoints +=
        checkedMafiaSeatIndexes.length * this.config.sheriffMafiaCheckPoints;
      entry.sheriffCheckPoints +=
        this.countSheriffKillerChecksAfterMafiaTargeted(game) *
        this.config.sheriffKillerAfterMafiaTargetedPoints;
    }

    private countSheriffKillerChecksAfterMafiaTargeted(game: Game): number {
      return game.nightActions
        .filter((action) => action.role === GameRole.Sheriff)
        .filter((action) => this.isKillerSeatIndex(game, action.target))
        .filter((action) =>
          this.wereAllMafiaMembersSuccessfullyTargetedBefore(game, action.nightIndex),
        ).length;
    }

    private wereAllMafiaMembersSuccessfullyTargetedBefore(game: Game, nightIndex: number): boolean {
      const mafiaSeatIndexes = game.players
        .filter((player) => GameRoleHelpers.isMafia(player.role))
        .map((player) => player.seatIndex);

      if (mafiaSeatIndexes.length === 0) {
        return false;
      }

      const targetedMafiaSeatIndexes = this.unique([
        ...this.getDayTargetedMafiaSeatIndexesBefore(game, nightIndex),
        ...this.getNightTargetedMafiaSeatIndexesBefore(game, nightIndex),
      ]);

      return mafiaSeatIndexes.every((seatIndex) => targetedMafiaSeatIndexes.includes(seatIndex));
    }

    private getDayTargetedMafiaSeatIndexesBefore(game: Game, nightIndex: number): number[] {
      return game.dayActions
        .filter((action) => action.dayIndex <= nightIndex)
        .filter((action) => this.isMafiaSeatIndex(game, action.target))
        .map((action) => action.target);
    }

    private getNightTargetedMafiaSeatIndexesBefore(game: Game, nightIndex: number): number[] {
      return game.nightActions
        .filter((action) => action.nightIndex < nightIndex)
        .filter((action) => this.isSuccessfulMafiaTarget(game, action))
        .map((action) => action.target);
    }

    private isSuccessfulMafiaTarget(game: Game, action: GameNightAction): boolean {
      if (!this.isMafiaSeatIndex(game, action.target)) {
        return false;
      }

      if (action.role === GameRole.Killer) {
        return true;
      }

      return (
        GameRoleHelpers.isMafia(action.role) &&
        !game.nightActions.some(
          (candidate) =>
            candidate.role === GameRole.Doctor &&
            candidate.nightIndex === action.nightIndex &&
            candidate.target === action.target,
        )
      );
    }

    private applyDoctorHealPoints(game: Game, result: GameCalculationResult): void {
      const doctor = game.players.find((player) => player.role === GameRole.Doctor);

      if (!doctor) {
        return;
      }

      const healedTargets = game.nightActions
        .filter((action) => action.role === GameRole.Doctor)
        .filter((doctorAction) => this.isSuccessfulDoctorHeal(game, doctorAction))
        .filter((doctorAction) => this.isDoctorPointTarget(game, doctorAction.target));
      const entry = result.entries.get(doctor.name);

      if (!entry) {
        throw new Error(`Calculation result entry for "${doctor.name}" was not found.`);
      }

      entry.doctorSavePoints += healedTargets.reduce(
        (points, action) => points + this.getDoctorHealPoints(game, action.target),
        0,
      );
    }

    private applyKillerTargetPoints(game: Game, result: GameCalculationResult): void {
      const killer = game.players.find((player) => player.role === GameRole.Killer);

      if (!killer) {
        return;
      }

      const successfulActiveRoleTargets = game.nightActions
        .filter((action) => action.role === GameRole.Killer)
        .filter((action) => this.isKillerPointTarget(game, action.target))
        .filter((action) => !this.isDoctorSavedTarget(game, action));
      const entry = result.entries.get(killer.name);

      if (!entry) {
        throw new Error(`Calculation result entry for "${killer.name}" was not found.`);
      }

      entry.killerTargetPoints +=
        successfulActiveRoleTargets.length * this.config.killerNonCivilianTargetPoints;
    }

    private applyPriestBlockPoints(game: Game, result: GameCalculationResult): void {
      const priest = game.players.find((player) => player.role === GameRole.Priest);

      if (!priest) {
        return;
      }

      const importantRoleBlocks = game.nightActions
        .filter((action) => action.role === GameRole.Priest)
        .filter((action) => this.isImportantRoleSeatIndex(game, action.target));
      const entry = result.entries.get(priest.name);

      if (!entry) {
        throw new Error(`Calculation result entry for "${priest.name}" was not found.`);
      }

      entry.priestBlockPoints +=
        importantRoleBlocks.length * this.config.priestImportantRoleBlockPoints;
    }

    private applyDonBonusPoints(game: Game, result: GameCalculationResult): void {
      const don = game.players.find((player) => player.role === GameRole.Don);

      if (!don) {
        return;
      }

      const targetedSheriffSeatIndexes = this.unique(
        game.nightActions
          .filter((action) => action.role === GameRole.Don)
          .filter((action) => this.isSheriffSeatIndex(game, action.target))
          .map((action) => action.target),
      );
      const entry = result.entries.get(don.name);

      if (!entry) {
        throw new Error(`Calculation result entry for "${don.name}" was not found.`);
      }

      entry.donCheckPoints += targetedSheriffSeatIndexes.length * this.config.donSheriffTargetPoints;
    }

    private isMafiaSeatIndex(game: Game, seatIndex: number): boolean {
      const player = game.players.find((candidate) => candidate.seatIndex === seatIndex);

      return player ? GameRoleHelpers.isMafia(player.role) : false;
    }

    private isKillerPointTarget(game: Game, seatIndex: number): boolean {
      const player = game.players.find((candidate) => candidate.seatIndex === seatIndex);

      return player
        ? [
          GameRole.Priest,
          GameRole.Don,
          GameRole.Mafia,
          GameRole.Sheriff,
          GameRole.Doctor,
        ].includes(player.role)
        : false;
    }

    private isDoctorSavedTarget(game: Game, action: GameNightAction): boolean {
      return game.nightActions.some(
        (candidate) =>
          candidate.role === GameRole.Doctor &&
          candidate.nightIndex === action.nightIndex &&
          candidate.target === action.target,
      );
    }

    private isSuccessfulDoctorHeal(game: Game, doctorAction: GameNightAction): boolean {
      return game.nightActions.some(
        (action) =>
          action.nightIndex === doctorAction.nightIndex &&
          action.target === doctorAction.target &&
          (action.role === GameRole.Mafia || action.role === GameRole.Killer),
      );
    }

    private isDoctorPointTarget(game: Game, seatIndex: number): boolean {
      const player = game.players.find((candidate) => candidate.seatIndex === seatIndex);

      return player
        ? [GameRole.Civilian, GameRole.Doctor, GameRole.Sheriff].includes(player.role)
        : false;
    }

    private getDoctorHealPoints(game: Game, seatIndex: number): number {
      const player = game.players.find((candidate) => candidate.seatIndex === seatIndex);

      return player && player.role === GameRole.Sheriff
        ? this.config.doctorSheriffHealPoints
        : this.config.doctorHealPoints;
    }

    private isImportantRoleSeatIndex(game: Game, seatIndex: number): boolean {
      const player = game.players.find((candidate) => candidate.seatIndex === seatIndex);

      return player
        ? [GameRole.Sheriff, GameRole.Doctor, GameRole.Killer].includes(player.role)
        : false;
    }

    private isSheriffSeatIndex(game: Game, seatIndex: number): boolean {
      const player = game.players.find((candidate) => candidate.seatIndex === seatIndex);

      return player ? player.role === GameRole.Sheriff : false;
    }

    private isKillerSeatIndex(game: Game, seatIndex: number): boolean {
      const player = game.players.find((candidate) => candidate.seatIndex === seatIndex);

      return player ? player.role === GameRole.Killer : false;
    }

    private unique(values: number[]): number[] {
      const result: number[] = [];

      values.forEach((value) => {
        if (!result.includes(value)) {
          result.push(value);
        }
      });

      return result;
    }
  }
}
