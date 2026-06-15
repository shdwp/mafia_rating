namespace MafiaRating.Presentation {
  export class SeasonScoresHandler {
    handleOpen(): void {
      const html = HtmlService.createTemplateFromFile("presentation/SeasonScoresDialog")
        .evaluate()
        .setWidth(420)
        .setHeight(520);

      SpreadsheetApp.getUi().showModalDialog(html, "Calculate season scores");
    }

    handleCalculate(
      spreadsheetUrl: string,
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
        `Season scores calculation minGames=${minimumGames} minAvgGames=${minimumGamesForAverageScore} minRoleGames=${minimumGamesPerRole} auxLimit=${auxiliaryTableLimit} aux=${calculateAuxiliaryTables}`,
      );

      const sourceSpreadsheet = this.openSourceSpreadsheet(spreadsheetUrl);
      const dataSheets = sourceSpreadsheet
        .getSheets()
        .filter((sheet) => sheet.getName().indexOf("DATA") === 0);

      if (dataSheets.length === 0) {
        throw new Error("No DATA sheets found.");
      }
      MafiaRating.Gateway.DebugLogger.info(`Season DATA sheets=${dataSheets.length}`);

      const targetSheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
      const report = new ScoresSummaryCalculator().calculate(
        dataSheets.map((sheet) => sheet.getDataRange().getValues()),
        minimumGames,
        minimumGamesForAverageScore,
        minimumGamesPerRole,
        auxiliaryTableLimit,
        calculateAuxiliaryTables,
        new MafiaRating.Gateway.NicknamesSheet().getSkippedNicknames(),
      );

      targetSheet.clearContents();
      new ScoresReportWriter().write(targetSheet, report);
      MafiaRating.Gateway.DebugLogger.info("Season scores calculation finished");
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
