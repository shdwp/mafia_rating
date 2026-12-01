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

    handleOpenRenamePlayer(): void {
      new RenamePlayerHandler().handleOpen();
    }

    handleRenamePlayer(nickname: string, targetNickname: string, confirmed: boolean): boolean {
      return new RenamePlayerHandler().handleRun(nickname, targetNickname, confirmed);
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
      minimumGamesByAuxiliaryTable: string,
      auxiliaryTableLimit: number,
      calculateAuxiliaryTables: boolean,
      ratingByAuxiliaryTable = "0,0",
    ): void {
      new DayScoresHandler().handleCalculate(
        spreadsheetUrl,
        sheetName,
        minimumGamesByAuxiliaryTable,
        auxiliaryTableLimit,
        calculateAuxiliaryTables,
        ratingByAuxiliaryTable,
      );
    }

    handleOpenSeasonScores(): void {
      new SeasonScoresHandler().handleOpen();
    }

    handleOpenBalancingInformation(): void {
      new BalancingInformationHandler().handleOpen();
    }

    handleLoadBalancingInformation(spreadsheetUrls: string, multipliers: BalancingMultipliers): BalancingWriteResult {
      return new BalancingInformationHandler().handleLoad(spreadsheetUrls, multipliers);
    }

    handleCalculateSeasonScores(
      spreadsheetUrl: string,
      minimumGamesByAuxiliaryTable: string,
      auxiliaryTableLimit: number,
      calculateAuxiliaryTables: boolean,
      ratingByAuxiliaryTable = "0,0",
    ): void {
      new SeasonScoresHandler().handleCalculate(
        spreadsheetUrl,
        minimumGamesByAuxiliaryTable,
        auxiliaryTableLimit,
        calculateAuxiliaryTables,
        ratingByAuxiliaryTable,
      );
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
