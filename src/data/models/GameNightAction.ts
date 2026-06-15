namespace MafiaRating.Data {
  export interface GameNightAction {
    role: GameRole;
    nightIndex: number;
    target: number;
  }
}
