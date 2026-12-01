namespace MafiaRating.Presentation {
  export class SeasonScoresHandler {
    handleOpen(): void {
      const template = HtmlService.createTemplateFromFile("presentation/SeasonScoresDialog");
      template.minimumGamesByAuxiliaryTable = this.getMinimumGamesByAuxiliaryTableText();
      const html = template.evaluate()
        .setWidth(420)
        .setHeight(680);

      SpreadsheetApp.getUi().showModalDialog(html, "Calculate season scores");
    }

    handleCalculate(
      spreadsheetUrl: string,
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
        `Season scores calculation auxMinGames=${minimumGamesByAuxiliaryTable.join(",")} auxLimit=${auxiliaryTableLimit} aux=${calculateAuxiliaryTables}`,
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
        minimumGamesByAuxiliaryTable,
        auxiliaryTableLimit,
        calculateAuxiliaryTables,
        new MafiaRating.Gateway.NicknamesSheet().getSkippedNicknames(sourceSpreadsheet),
        ratingByAuxiliaryTable,
        true,
      );

      const reportWriter = new ScoresReportWriter();
      reportWriter.erase(targetSheet, report);
      reportWriter.write(targetSheet, report);
      MafiaRating.Gateway.DebugLogger.info("Season scores calculation finished");
    }

    private getMinimumGamesByAuxiliaryTableText(): string {
      const defaultValue = "8, 6, 4, 8, 8, 8, 8, 1";
      const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
      const minimumGames = Array.from(
        { length: ScoresReportLayout.auxiliaryTableCount },
        (_, index) => {
          const position = ScoresReportLayout.getAuxiliaryMinimumGamesPosition(index);

          return sheet.getRange(position.row, position.column).getDisplayValue().trim();
        },
      );

      return minimumGames.some((value) => value !== "") ? minimumGames.join(", ") : defaultValue;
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
