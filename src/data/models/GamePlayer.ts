namespace MafiaRating.Data {
  export interface GamePlayer {
    seatIndex: number;
    name: string;
    role: GameRole;
    alive: boolean;
    penalties: number;
  }
}
