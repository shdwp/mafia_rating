namespace MafiaRating.Data {
  export class GameCalculationResult {
    entries = new Map<string, GameCalculationResultEntry>();
  }

  export class GameCalculationResultEntry {
    seatIndex = 0;
    role: GameRole = GameRole.Civilian;
    causeOfDeath = "";
    hasWon = false;
    winPoints = 0;
    aliveBonusPoints = 0;
    sheriffCheckPoints = 0;
    doctorSavePoints = 0;
    priestBlockPoints = 0;
    killerTargetPoints = 0;
    compensationPoints = 0;
    compensationGuessPoints = 0;
    donCheckPoints = 0;
    penalties = 0;
  }
}
