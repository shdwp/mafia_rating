namespace MafiaRating.Data {
  export class GameCalculationConfig {
    civilianWinPoints = 3;
    mafiaWinPoints = 3;
    killerWinPoints = 5;
    killerMafiaDrawPoints = 1.5;
    mafiaAliveWinBonusPoints = 1;
    compensationParticipationPoints = 1;
    compensationFullMatchPoints = 2;
    compensationPartialMatchPoints = 1;
    sheriffMafiaCheckPoints = 1;
    sheriffKillerAfterMafiaTargetedPoints = 1;
    doctorHealPoints = 1;
    doctorSheriffHealPoints = 2;
    killerNonCivilianTargetPoints = 1;
    priestImportantRoleBlockPoints = 1;
    donSheriffTargetPoints = 1;
  }
}
