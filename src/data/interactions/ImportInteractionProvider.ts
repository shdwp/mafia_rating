namespace MafiaRating.Data {
  export class ImportInteractionProvider {
    getGameResultInteraction(): ImportInteraction[] {
      return [
        {
          type: "game-result",
          options: [
            GameResult.CiviliansWon,
            GameResult.MafiaWon,
            GameResult.KillerWon,
            GameResult.KillerMafiaDraw,
          ],
        },
      ];
    }

    getInteractions(game: Game): ImportInteraction[] {
      return [
        {
          type: "import-result",
          summary: {
            gameResult: game.gameResult,
            playersCount: game.players.length,
            alivePlayersCount: game.players.filter((player) => player.alive).length,
            rolesInTheGame: game.rolesInTheGame,
            nightActionsCount: game.nightActions.length,
            penaltiesCount: game.players.reduce((total, player) => total + player.penalties, 0),
          },
          options: ["import", "close"],
        },
      ];
    }
  }
}
