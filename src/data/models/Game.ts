namespace MafiaRating.Data {
  export interface Game {
    gameResult: GameResult;
    players: GamePlayer[];
    rolesInTheGame: GameRole[];
    nightActions: GameNightAction[];
    dayActions: GameDayAction[];
    predictions: GameCompensationPrediction[];
  }
}
