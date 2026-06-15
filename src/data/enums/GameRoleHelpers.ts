namespace MafiaRating.Data {
  export class GameRoleHelpers {
    static isCivilian(role: GameRole): boolean {
      return [GameRole.Civilian, GameRole.Sheriff, GameRole.Doctor].includes(role);
    }

    static isMafia(role: GameRole): boolean {
      return [GameRole.Don, GameRole.Priest, GameRole.Mafia].includes(role);
    }
  }
}
