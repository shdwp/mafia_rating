namespace MafiaRating.Gateway {
  export class GoogleSheetsWriter {
    private static readonly maxTotalPoints = 7;

    write(
      result: MafiaRating.Data.GameCalculationResult,
      gameNumber: 1 | 2 | 3 | 4,
      tableNumber: 1 | 2,
    ): void {
      const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();

      if (sheet.getName().indexOf("DATA ") !== 0) {
        throw new Error(`Score import can only write to DATA sheets. Selected sheet: "${sheet.getName()}".`);
      }

      this.ensureHeaders(sheet);
      DebugLogger.info(
        `Writing score import entries=${result.entries.size} game=${gameNumber} table=${tableNumber}`,
      );

      const existingRows = this.getExistingResultRows(sheet);
      const rows = Array.from(result.entries.entries()).map(([nickname, entry]) => ({
        index: this.findExistingResultRow(existingRows, nickname, tableNumber, gameNumber),
        values: [
          entry.seatIndex,
          nickname,
          tableNumber,
          gameNumber,
          entry.role,
          this.total(entry),
          this.nightActionPoints(entry),
          entry.compensationPoints,
          entry.compensationGuessPoints,
          entry.hasWon,
          entry.penalties,
          entry.causeOfDeath,
        ],
      }));
      const firstAppendRow = Math.max(sheet.getLastRow(), 1) + 1;
      const appendValues: (string | number | boolean)[][] = [];
      let updatedRowsCount = 0;

      rows.forEach((row) => {
        if (row.index === null) {
          appendValues.push(row.values);
          return;
        }

        sheet.getRange(row.index, 1, 1, row.values.length).setValues([row.values]);
        updatedRowsCount += 1;
      });

      if (appendValues.length > 0) {
        sheet
          .getRange(firstAppendRow, 1, appendValues.length, appendValues[0].length)
          .setValues(appendValues);
      }

      new NicknamesSheet().addNicknames(Array.from(result.entries.keys()));
      new NicknamesSheet().applyDropdownToDataSheet(sheet);
      DebugLogger.info(`Score import write updated=${updatedRowsCount} appended=${appendValues.length}`);
    }

    private ensureHeaders(sheet: GoogleAppsScript.Spreadsheet.Sheet): void {
      const headers = [
        "Seat",
        "Nick",
        "Tbl",
        "Game",
        "Role",
        "Pts",
        "Night Pts",
        "Comp Pts",
        "Comp Guess Pts",
        "Win",
        "Pens",
        "Death",
      ];

      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    }

    private getExistingResultRows(sheet: GoogleAppsScript.Spreadsheet.Sheet): unknown[][] {
      const lastRow = Math.max(sheet.getLastRow(), 1);
      DebugLogger.info(`Existing score rows=${Math.max(lastRow - 1, 0)}`);

      return lastRow > 1
        ? sheet.getRange(2, 1, lastRow - 1, 4).getValues()
        : [];
    }

    private findExistingResultRow(
      rows: unknown[][],
      nickname: string,
      tableNumber: 1 | 2,
      gameNumber: 1 | 2 | 3 | 4,
    ): number | null {
      for (let index = 0; index < rows.length; index++) {
        if (
          String(rows[index][1]).trim() === nickname &&
          Number(rows[index][2]) === tableNumber &&
          Number(rows[index][3]) === gameNumber
        ) {
          return index + 2;
        }
      }

      return null;
    }

    private total(entry: MafiaRating.Data.GameCalculationResultEntry): number {
      const totalPoints =
        entry.winPoints +
        entry.aliveBonusPoints +
        entry.sheriffCheckPoints +
        entry.doctorSavePoints +
        entry.priestBlockPoints +
        entry.killerTargetPoints +
        entry.compensationPoints +
        entry.compensationGuessPoints +
        entry.donCheckPoints;

      return Math.min(totalPoints, GoogleSheetsWriter.maxTotalPoints);
    }

    private nightActionPoints(entry: MafiaRating.Data.GameCalculationResultEntry): number {
      return (
        entry.sheriffCheckPoints +
        entry.doctorSavePoints +
        entry.priestBlockPoints +
        entry.killerTargetPoints +
        entry.donCheckPoints
      );
    }
  }
}
