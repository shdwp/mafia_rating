namespace MafiaRating.Presentation {
  export interface InvocationRequest {
    gameNumber: "1" | "2" | "3" | "4";
    gameResultOverride?: MafiaRating.Data.GameResult;
    nicknameDuplicateSkips?: string[];
    nicknameOverrides?: { [nickname: string]: string };
    sourceSheetName: string;
    tableNumber: "first" | "second";
    spreadsheetUrl: string;
  }

  export class ExtensionHandler {
    handleOpen(): void {
      new ImportScoresHandler().handleOpen();
    }

    handleOpenSyncNicknames(): void {
      new SyncNicknamesHandler().handleOpen();
    }

    getImportSheetNames(spreadsheetUrl: string): string[] {
      return new ImportScoresHandler().getSheetNames(spreadsheetUrl);
    }

    handleOpenDayScores(): void {
      new DayScoresHandler().handleOpen();
    }

    getDataSheetNames(spreadsheetUrl: string): string[] {
      return new DayScoresHandler().getDataSheetNames(spreadsheetUrl);
    }

    handleCalculateDayScores(
      spreadsheetUrl: string,
      sheetName: string,
      minimumGames: number,
      minimumGamesForAverageScore: number,
      minimumGamesPerRole: number,
      auxiliaryTableLimit: number,
      calculateAuxiliaryTables: boolean,
    ): void {
      new DayScoresHandler().handleCalculate(
        spreadsheetUrl,
        sheetName,
        minimumGames,
        minimumGamesForAverageScore,
        minimumGamesPerRole,
        auxiliaryTableLimit,
        calculateAuxiliaryTables,
      );
    }

    handleOpenSeasonScores(): void {
      new SeasonScoresHandler().handleOpen();
    }

    handleCalculateSeasonScores(
      spreadsheetUrl: string,
      minimumGames: number,
      minimumGamesForAverageScore: number,
      minimumGamesPerRole: number,
      auxiliaryTableLimit: number,
      calculateAuxiliaryTables: boolean,
    ): void {
      new SeasonScoresHandler().handleCalculate(
        spreadsheetUrl,
        minimumGames,
        minimumGamesForAverageScore,
        minimumGamesPerRole,
        auxiliaryTableLimit,
        calculateAuxiliaryTables,
      );
    }

    handleEraseScoreTables(): void {
      new ScoresReportWriter().erase(SpreadsheetApp.getActiveSpreadsheet().getActiveSheet());
    }

    handleRun(request: InvocationRequest): MafiaRating.Data.ImportInteraction[] {
      return new ImportScoresHandler().handleRun(request);
    }

    handleImport(request: InvocationRequest): void {
      new ImportScoresHandler().handleImport(request);
    }

    handleSyncNicknames(request: SyncNicknamesRequest): MafiaRating.Data.ImportInteraction[] {
      return new SyncNicknamesHandler().handleRun(request);
    }
  }
}
