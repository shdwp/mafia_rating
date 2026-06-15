namespace MafiaRating.Data {
  export type ImportInteraction =
    ImportGameResultInteraction |
    ImportNicknameDuplicateInteraction |
    ImportNicknameSyncResultInteraction |
    ImportResultInteraction;

  export interface ImportGameResultInteraction {
    type: "game-result";
    options: GameResult[];
  }

  export interface ImportNicknameDuplicateInteraction {
    type: "nickname-duplicate";
    nickname: string;
    candidates: string[];
  }

  export interface ImportResultInteraction {
    type: "import-result";
    summary: ImportResultSummary;
    options: ImportResultResolution[];
  }

  export interface ImportNicknameSyncResultInteraction {
    type: "nickname-sync-result";
    addedCount: number;
    scannedCount: number;
  }

  export interface ImportResultSummary {
    gameResult: GameResult;
    playersCount: number;
    alivePlayersCount: number;
    rolesInTheGame: GameRole[];
    nightActionsCount: number;
    penaltiesCount: number;
  }

  export type ImportResultResolution = "import" | "close";
}
