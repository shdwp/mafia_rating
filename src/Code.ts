function onOpen(): void {
  SpreadsheetApp.getUi()
    .createMenu("Mafia Rating")
    .addItem("Import from organizer sheet", "openMafiaRating")
    .addItem("Re-add nicknames from DATA sheets", "openMafiaRatingSyncNicknames")
    .addItem("Rename player", "openMafiaRatingRenamePlayer")
    .addItem("Write day scores sheet", "openMafiaRatingDayScores")
    .addItem("Write season scores sheet", "openMafiaRatingSeasonScores")
    .addItem("Output balancing sheet", "openMafiaRatingBalancingInformation")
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

function openMafiaRatingBalancingInformation(): void {
  new MafiaRating.Presentation.ExtensionHandler().handleOpenBalancingInformation();
}

function loadMafiaRatingBalancingInformation(
  spreadsheetUrls: string,
  multipliers: MafiaRating.Presentation.BalancingMultipliers,
): MafiaRating.Presentation.BalancingWriteResult {
  return runWithMafiaRatingDebugLog("loadMafiaRatingBalancingInformation", () =>
    new MafiaRating.Presentation.ExtensionHandler().handleLoadBalancingInformation(spreadsheetUrls, multipliers),
  );
}

function openMafiaRatingSyncNicknames(): void {
  new MafiaRating.Presentation.ExtensionHandler().handleOpenSyncNicknames();
}

function openMafiaRatingRenamePlayer(): void {
  new MafiaRating.Presentation.ExtensionHandler().handleOpenRenamePlayer();
}

function getMafiaRatingPlayerNicknames(): string[] {
  return new MafiaRating.Gateway.NicknamesSheet().getNicknames();
}

function renameMafiaRatingPlayer(
  nickname: string,
  targetNickname: string,
  confirmed = false,
): boolean {
  return new MafiaRating.Presentation.ExtensionHandler().handleRenamePlayer(nickname, targetNickname, confirmed);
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
  minimumGamesByAuxiliaryTable: string,
  auxiliaryTableLimit: number,
  calculateAuxiliaryTables: boolean,
  ratingByAuxiliaryTable = "0,0",
): void {
  runWithMafiaRatingDebugLog("calculateMafiaRatingDayScores", () =>
    new MafiaRating.Presentation.ExtensionHandler().handleCalculateDayScores(
      spreadsheetUrl,
      sheetName,
      minimumGamesByAuxiliaryTable,
      auxiliaryTableLimit,
      calculateAuxiliaryTables,
      ratingByAuxiliaryTable,
    ),
  );
}

function calculateMafiaRatingSeasonScores(
  spreadsheetUrl: string,
  minimumGamesByAuxiliaryTable: string,
  auxiliaryTableLimit: number,
  calculateAuxiliaryTables: boolean,
  ratingByAuxiliaryTable = "0,0",
): void {
  runWithMafiaRatingDebugLog("calculateMafiaRatingSeasonScores", () =>
    new MafiaRating.Presentation.ExtensionHandler().handleCalculateSeasonScores(
      spreadsheetUrl,
      minimumGamesByAuxiliaryTable,
      auxiliaryTableLimit,
      calculateAuxiliaryTables,
      ratingByAuxiliaryTable,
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
