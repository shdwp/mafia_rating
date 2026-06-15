function onOpen(): void {
  SpreadsheetApp.getUi()
    .createMenu("Mafia Rating")
    .addItem("Import scores", "openMafiaRating")
    .addItem("Sync manual input nicknames", "openMafiaRatingSyncNicknames")
    .addItem("Calculate day scores", "openMafiaRatingDayScores")
    .addItem("Calculate season scores", "openMafiaRatingSeasonScores")
    .addItem("Erase score tables", "eraseMafiaRatingScoreTables")
    .addToUi();
}

function openMafiaRating(): void {
  new MafiaRating.Presentation.ExtensionHandler().handleOpen();
}

function openMafiaRatingDayScores(): void {
  new MafiaRating.Presentation.ExtensionHandler().handleOpenDayScores();
}

function openMafiaRatingSeasonScores(): void {
  new MafiaRating.Presentation.ExtensionHandler().handleOpenSeasonScores();
}

function openMafiaRatingSyncNicknames(): void {
  new MafiaRating.Presentation.ExtensionHandler().handleOpenSyncNicknames();
}

function eraseMafiaRatingScoreTables(): void {
  runWithMafiaRatingDebugLog("eraseMafiaRatingScoreTables", () =>
    new MafiaRating.Presentation.ExtensionHandler().handleEraseScoreTables(),
  );
}

function getMafiaRatingImportSheetNames(spreadsheetUrl: string): string[] {
  return runWithMafiaRatingDebugLog("getMafiaRatingImportSheetNames", () =>
    new MafiaRating.Presentation.ExtensionHandler().getImportSheetNames(spreadsheetUrl),
  );
}

function getMafiaRatingDataSheetNames(spreadsheetUrl: string): string[] {
  return runWithMafiaRatingDebugLog("getMafiaRatingDataSheetNames", () =>
    new MafiaRating.Presentation.ExtensionHandler().getDataSheetNames(spreadsheetUrl),
  );
}

function calculateMafiaRatingDayScores(
  spreadsheetUrl: string,
  sheetName: string,
  minimumGames: number,
  minimumGamesForAverageScore: number,
  minimumGamesPerRole: number,
  auxiliaryTableLimit: number,
  calculateAuxiliaryTables: boolean,
): void {
  runWithMafiaRatingDebugLog("calculateMafiaRatingDayScores", () =>
    new MafiaRating.Presentation.ExtensionHandler().handleCalculateDayScores(
      spreadsheetUrl,
      sheetName,
      minimumGames,
      minimumGamesForAverageScore,
      minimumGamesPerRole,
      auxiliaryTableLimit,
      calculateAuxiliaryTables,
    ),
  );
}

function calculateMafiaRatingSeasonScores(
  spreadsheetUrl: string,
  minimumGames: number,
  minimumGamesForAverageScore: number,
  minimumGamesPerRole: number,
  auxiliaryTableLimit: number,
  calculateAuxiliaryTables: boolean,
): void {
  runWithMafiaRatingDebugLog("calculateMafiaRatingSeasonScores", () =>
    new MafiaRating.Presentation.ExtensionHandler().handleCalculateSeasonScores(
      spreadsheetUrl,
      minimumGames,
      minimumGamesForAverageScore,
      minimumGamesPerRole,
      auxiliaryTableLimit,
      calculateAuxiliaryTables,
    ),
  );
}

function calculateMafiaRatingImport(
  request: MafiaRating.Presentation.InvocationRequest,
): MafiaRating.Data.ImportInteraction[] {
  return runWithMafiaRatingDebugLog("calculateMafiaRatingImport", () =>
    new MafiaRating.Presentation.ExtensionHandler().handleRun(request),
  );
}

function importMafiaRatingCalculation(request: MafiaRating.Presentation.InvocationRequest): void {
  runWithMafiaRatingDebugLog("importMafiaRatingCalculation", () =>
    new MafiaRating.Presentation.ExtensionHandler().handleImport(request),
  );
}

function calculateMafiaRatingManualNicknameSync(
  request: MafiaRating.Presentation.SyncNicknamesRequest,
): MafiaRating.Data.ImportInteraction[] {
  return runWithMafiaRatingDebugLog("calculateMafiaRatingManualNicknameSync", () =>
    new MafiaRating.Presentation.ExtensionHandler().handleSyncNicknames(request),
  );
}

function include(filename: string): string {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

function runWithMafiaRatingDebugLog<T>(context: string, callback: () => T): T {
  MafiaRating.Gateway.DebugLogger.clear();
  MafiaRating.Gateway.DebugLogger.info(`${context}: started`);

  try {
    const result = callback();

    MafiaRating.Gateway.DebugLogger.info(`${context}: completed`);
    return result;
  } catch (error) {
    MafiaRating.Gateway.DebugLogger.error(context, error);
    throw error;
  } finally {
    try {
      MafiaRating.Gateway.DebugLogger.dump();
    } catch (error) {
      console.error(error);
    }
  }
}
