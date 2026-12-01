namespace MafiaRating.Presentation {
  export class DayScoresHandler {
    handleOpen(): void {
      const html = HtmlService.createTemplateFromFile("presentation/DayScoresDialog")
        .evaluate()
        .setWidth(420)
        .setHeight(680);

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
      minimumGamesByAuxiliaryTableText: string,
      auxiliaryTableLimit: number,
      calculateAuxiliaryTables: boolean,
      ratingByAuxiliaryTableText = "0,0",
    ): void {
      const minimumGamesByAuxiliaryTable = calculateAuxiliaryTables
        ? this.parseMinimumGamesByAuxiliaryTable(minimumGamesByAuxiliaryTableText)
        : [0];
      const ratingByAuxiliaryTable = calculateAuxiliaryTables
        ? ScoresRatingConfiguration.parse(ratingByAuxiliaryTableText)
        : [{ k: 0, b: 0 }];
      this.validateAuxiliaryTableLimit(auxiliaryTableLimit);
      MafiaRating.Gateway.DebugLogger.info(
        `Day scores calculation sheet=${sheetName} auxMinGames=${minimumGamesByAuxiliaryTable.join(",")} auxLimit=${auxiliaryTableLimit} aux=${calculateAuxiliaryTables}`,
      );

      const sourceSpreadsheet = this.openSourceSpreadsheet(spreadsheetUrl);
      const sourceSheet = sourceSpreadsheet.getSheetByName(sheetName);

      if (!sourceSheet || sheetName.indexOf("DATA") !== 0) {
        throw new Error(`Data sheet "${sheetName}" was not found.`);
      }

      const targetSheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
      const report = new ScoresSummaryCalculator().calculate(
        [sourceSheet.getDataRange().getValues()],
        minimumGamesByAuxiliaryTable,
        auxiliaryTableLimit,
        calculateAuxiliaryTables,
        new MafiaRating.Gateway.NicknamesSheet().getSkippedNicknames(sourceSpreadsheet),
        ratingByAuxiliaryTable,
      );

      const reportWriter = new ScoresReportWriter();
      reportWriter.erase(targetSheet, report);
      reportWriter.write(targetSheet, report);
      MafiaRating.Gateway.DebugLogger.info("Day scores calculation finished");
    }

    private parseMinimumGamesByAuxiliaryTable(value: string): number[] {
      const items = value.split(",").map((item) => item.trim());

      if (
        items.length === 0 ||
        items.some((item) => !/^\d+$/.test(item))
      ) {
        throw new Error("Auxiliary table minimum games must be comma-separated non-negative integers.");
      }

      return items.map((item) => Number(item));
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
