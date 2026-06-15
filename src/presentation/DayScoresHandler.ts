namespace MafiaRating.Presentation {
  export class DayScoresHandler {
    handleOpen(): void {
      const html = HtmlService.createTemplateFromFile("presentation/DayScoresDialog")
        .evaluate()
        .setWidth(420)
        .setHeight(520);

      SpreadsheetApp.getUi().showModalDialog(html, "Calculate day scores");
    }

    getDataSheetNames(spreadsheetUrl: string): string[] {
      const sheetNames = this.openSourceSpreadsheet(spreadsheetUrl)
        .getSheets()
        .map((sheet) => sheet.getName())
        .filter((name) => name.indexOf("DATA") === 0);

      MafiaRating.Gateway.DebugLogger.info(`Found DATA sheets=${sheetNames.length}`);
      return sheetNames;
    }

    handleCalculate(
      spreadsheetUrl: string,
      sheetName: string,
      minimumGames: number,
      minimumGamesForAverageScore: number,
      minimumGamesPerRole: number,
      auxiliaryTableLimit: number,
      calculateAuxiliaryTables: boolean,
    ): void {
      this.validateMinimumGames(minimumGames);
      this.validateMinimumGamesForAverageScore(minimumGamesForAverageScore);
      this.validateMinimumGamesPerRole(minimumGamesPerRole);
      this.validateAuxiliaryTableLimit(auxiliaryTableLimit);
      MafiaRating.Gateway.DebugLogger.info(
        `Day scores calculation sheet=${sheetName} minGames=${minimumGames} minAvgGames=${minimumGamesForAverageScore} minRoleGames=${minimumGamesPerRole} auxLimit=${auxiliaryTableLimit} aux=${calculateAuxiliaryTables}`,
      );

      const sourceSpreadsheet = this.openSourceSpreadsheet(spreadsheetUrl);
      const sourceSheet = sourceSpreadsheet.getSheetByName(sheetName);

      if (!sourceSheet || sheetName.indexOf("DATA") !== 0) {
        throw new Error(`Data sheet "${sheetName}" was not found.`);
      }

      const targetSheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
      const report = new ScoresSummaryCalculator().calculate(
        [sourceSheet.getDataRange().getValues()],
        minimumGames,
        minimumGamesForAverageScore,
        minimumGamesPerRole,
        auxiliaryTableLimit,
        calculateAuxiliaryTables,
        new MafiaRating.Gateway.NicknamesSheet().getSkippedNicknames(),
      );

      targetSheet.clearContents();
      new ScoresReportWriter().write(targetSheet, report);
      MafiaRating.Gateway.DebugLogger.info("Day scores calculation finished");
    }

    private validateMinimumGames(minimumGames: number): void {
      if (!Number.isInteger(minimumGames) || minimumGames < 0) {
        throw new Error("Minimum games must be a non-negative integer.");
      }
    }

    private validateMinimumGamesForAverageScore(minimumGamesForAverageScore: number): void {
      if (!Number.isInteger(minimumGamesForAverageScore) || minimumGamesForAverageScore < 0) {
        throw new Error("Minimum games for average score must be a non-negative integer.");
      }
    }

    private validateMinimumGamesPerRole(minimumGamesPerRole: number): void {
      if (!Number.isInteger(minimumGamesPerRole) || minimumGamesPerRole < 0) {
        throw new Error("Minimum games per role must be a non-negative integer.");
      }
    }

    private validateAuxiliaryTableLimit(auxiliaryTableLimit: number): void {
      if (!Number.isInteger(auxiliaryTableLimit) || auxiliaryTableLimit < 1) {
        throw new Error("Auxiliary table limit must be a positive integer.");
      }
    }

    private openSourceSpreadsheet(spreadsheetUrl: string): GoogleAppsScript.Spreadsheet.Spreadsheet {
      if (spreadsheetUrl.trim() === "") {
        return SpreadsheetApp.getActiveSpreadsheet();
      }

      if (!/^https:\/\/docs\.google\.com\/spreadsheets\/d\/[^/]+/.test(spreadsheetUrl)) {
        throw new Error("Sheet URL must be a valid Google Sheets link.");
      }

      return SpreadsheetApp.openByUrl(spreadsheetUrl);
    }
  }
}
