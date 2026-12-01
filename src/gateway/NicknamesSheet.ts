namespace MafiaRating.Gateway {
  export class NicknamesSheet {
    private static readonly sheetName = "NICKNAMES";
    private static readonly nicknameColumn = 2;
    private static readonly skipColumn = 3;
    private static readonly startRow = 2;

    getNicknames(): string[] {
      const sheet = this.getSheet();

      if (!sheet) {
        return [];
      }

      const lastRow = sheet.getLastRow();

      if (lastRow < NicknamesSheet.startRow) {
        return [];
      }

      return sheet
        .getRange(
          NicknamesSheet.startRow,
          NicknamesSheet.nicknameColumn,
          lastRow - NicknamesSheet.startRow + 1,
          1,
        )
        .getValues()
        .map((row) => this.readCell(row, 0))
        .filter((nickname) => nickname !== "")
        .filter((nickname, index, nicknames) => nicknames.indexOf(nickname) === index);
    }

    renamePlayer(nickname: string, targetNickname: string, confirmed: boolean): boolean {
      nickname = nickname.trim();
      targetNickname = targetNickname.trim();

      if (!nickname || !targetNickname) {
        throw new Error("Both nicknames are required.");
      }

      const nicknames = this.getNicknames();

      if (!nicknames.includes(nickname)) {
        throw new Error(`Nickname "${nickname}" was not found in NICKNAMES.`);
      }

      if (nickname === targetNickname) {
        return true;
      }

      const targetExists = nicknames.includes(targetNickname);

      if (targetExists && !confirmed) {
        return false;
      }

      const nicknameSheet = this.getSheet()!;
      const dataSheets = SpreadsheetApp.getActiveSpreadsheet()
        .getSheets()
        .filter((sheet) => sheet.getName().indexOf("DATA") === 0);

      [...dataSheets, nicknameSheet].forEach((sheet) => {
        const lastRow = sheet.getLastRow();

        if (lastRow < NicknamesSheet.startRow) {
          return;
        }

        const matchingRows = sheet
          .getRange(NicknamesSheet.startRow, NicknamesSheet.nicknameColumn, lastRow - 1, 1)
          .getValues()
          .map((row, index) => ({ nickname: this.readCell(row, 0), row: index + NicknamesSheet.startRow }))
          .filter((entry) => entry.nickname === nickname)
          .map((entry) => entry.row);

        if (matchingRows.length === 0) {
          return;
        }

        if (sheet === nicknameSheet && targetExists) {
          matchingRows.reverse().forEach((row) => sheet.deleteRow(row));
        } else {
          sheet.getRangeList(matchingRows.map((row) => `B${row}`)).setValue(targetNickname);
        }
      });

      return true;
    }

    getSkippedNicknames(
      spreadsheet: GoogleAppsScript.Spreadsheet.Spreadsheet = SpreadsheetApp.getActiveSpreadsheet(),
    ): string[] {
      const sheet = spreadsheet.getSheetByName(NicknamesSheet.sheetName);

      if (!sheet) {
        return [];
      }

      const lastRow = sheet.getLastRow();

      if (lastRow < NicknamesSheet.startRow) {
        return [];
      }

      return sheet
        .getRange(
          NicknamesSheet.startRow,
          NicknamesSheet.nicknameColumn,
          lastRow - NicknamesSheet.startRow + 1,
          2,
        )
        .getValues()
        .filter((row) => this.readCell(row, 0) !== "" && this.readCell(row, 1) !== "")
        .map((row) => this.readCell(row, 0));
    }

    addNicknames(nicknames: string[]): number {
      const existingNicknames = this.getNicknames();
      const nicknamesToAdd = nicknames
        .map((nickname) => nickname.trim())
        .filter((nickname) => nickname !== "")
        .filter((nickname, index, values) => values.indexOf(nickname) === index)
        .filter((nickname) => !existingNicknames.includes(nickname));

      if (nicknamesToAdd.length === 0) {
        return 0;
      }

      const sheet = this.ensureSheet();
      const firstAppendRow = Math.max(sheet.getLastRow(), NicknamesSheet.startRow - 1) + 1;

      sheet
        .getRange(firstAppendRow, NicknamesSheet.nicknameColumn, nicknamesToAdd.length, 1)
        .setValues(nicknamesToAdd.map((nickname) => [nickname]));

      return nicknamesToAdd.length;
    }

    applyDropdownToDataSheet(sheet: GoogleAppsScript.Spreadsheet.Sheet): void {
      const nicknamesSheet = this.getSheet();

      if (!nicknamesSheet) {
        return;
      }

      const lastNicknameRow = Math.max(nicknamesSheet.getLastRow(), NicknamesSheet.startRow);
      const nicknameRange = nicknamesSheet.getRange(
        NicknamesSheet.startRow,
        NicknamesSheet.nicknameColumn,
        lastNicknameRow - NicknamesSheet.startRow + 1,
        1,
      );
      const validation = SpreadsheetApp.newDataValidation()
        .requireValueInRange(nicknameRange, true)
        .setAllowInvalid(true)
        .build();
      const maxRows = Math.max(sheet.getMaxRows() - 1, 1);

      sheet.getRange(2, 2, maxRows, 1).setDataValidation(validation);
    }

    private getSheet(): GoogleAppsScript.Spreadsheet.Sheet | null {
      return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(NicknamesSheet.sheetName);
    }

    private ensureSheet(): GoogleAppsScript.Spreadsheet.Sheet {
      const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
      const sheet = spreadsheet.getSheetByName(NicknamesSheet.sheetName) ||
        spreadsheet.insertSheet(NicknamesSheet.sheetName);

      if (sheet.getLastRow() === 0) {
        sheet.getRange(1, NicknamesSheet.nicknameColumn, 1, 2).setValues([["Nickname", "Skip"]]);
      }

      return sheet;
    }

    private readCell(row: unknown[], column: number): string {
      const value = row[column];

      return value === undefined || value === null ? "" : String(value).trim();
    }
  }
}
