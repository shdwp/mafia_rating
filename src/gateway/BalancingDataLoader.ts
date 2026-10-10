namespace MafiaRating.Gateway {
  export interface BalancingDataSet {
    spreadsheetId: string;
    sheetId: number;
    spreadsheetUrl: string;
    sheetName: string;
    values: unknown[][];
  }

  export class BalancingDataLoader {
    load(spreadsheetUrls: string): BalancingDataSet[] {
      const sources = spreadsheetUrls.split(/\r\n|\n|\r/)
        .map((url, index) => ({ url: url.trim(), line: index + 1 }))
        .filter((source) => source.url !== "");

      if (sources.length === 0) {
        throw new Error("Enter at least one Google Sheets URL.");
      }

      sources.forEach((source) => {
        if (!/^https:\/\/docs\.google\.com\/spreadsheets\/d\/[a-zA-Z0-9_-]+(?:[/?#]|$)/.test(source.url)) {
          throw new Error(`Line ${source.line}: enter a valid Google Sheets URL.`);
        }
      });

      const dataSets: BalancingDataSet[] = [];
      const loadedIds = new Set<string>();
      sources.forEach((source) => {
        const spreadsheetId = source.url.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/)![1];
        if (loadedIds.has(spreadsheetId)) {
          return;
        }
        loadedIds.add(spreadsheetId);
        const spreadsheet = SpreadsheetApp.openById(spreadsheetId);
        const dataSheets = spreadsheet.getSheets()
          .filter((sheet) => sheet.getName().indexOf("DATA") === 0);

        if (dataSheets.length === 0) {
          throw new Error(`Line ${source.line}: no DATA sheets found in "${spreadsheet.getName()}".`);
        }

        dataSheets.forEach((sheet) => {
          dataSets.push({
            spreadsheetId,
            sheetId: sheet.getSheetId(),
            spreadsheetUrl: `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit#gid=${sheet.getSheetId()}`,
            sheetName: sheet.getName(),
            values: sheet.getDataRange().getValues(),
          });
        });
      });

      DebugLogger.info(`Balancing input spreadsheets=${loadedIds.size} DATA sheets=${dataSets.length}`);
      return dataSets;
    }
  }
}
