namespace MafiaRating.Gateway {
  export class DebugLogger {
    private static entries: string[] = [];

    static clear(): void {
      this.entries = [];
    }

    static info(message: string): void {
      this.log(`INFO ${message}`);
    }

    static log(message: string): void {
      this.entries.push(message);
    }

    static error(context: string, error: unknown): void {
      if (error instanceof Error) {
        this.log(`ERROR ${context}: ${error.name}: ${error.message}`);

        if (error.stack) {
          this.log(error.stack);
        }

        return;
      }

      this.log(`ERROR ${context}: ${String(error)}`);
    }

    static dump(): void {
      const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
      const sheet = spreadsheet.getSheetByName("_DEBUG");

      if (!sheet || this.entries.length === 0) {
        return;
      }

      const firstAppendRow = Math.max(sheet.getLastRow(), 1) + 1;

      sheet
        .getRange(firstAppendRow, 1, this.entries.length, 1)
        .setValues(this.entries.map((entry) => [entry]));
    }
  }
}
