namespace MafiaRating.Gateway {
  export class GoogleSheetsReader {
    read(source: MafiaRating.Data.GameSource): unknown[][] {
      DebugLogger.info(`Reading game source tab=${source.tabName} table=${source.tableNumber}`);

      const spreadsheet = SpreadsheetApp.openByUrl(source.spreadsheetUrl);
      const sheet = spreadsheet.getSheetByName(source.tabName);

      if (!sheet) {
        throw new Error(`Sheet tab "${source.tabName}" was not found.`);
      }

      const values = sheet.getDataRange().getValues();

      DebugLogger.info(`Read ${values.length} rows from ${source.tabName}`);
      return values;
    }
  }
}
