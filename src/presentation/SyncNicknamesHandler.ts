namespace MafiaRating.Presentation {
  export interface SyncNicknamesRequest extends NicknameDuplicateResolutionRequest {}

  export class SyncNicknamesHandler {
    handleOpen(): void {
      const html = HtmlService.createTemplateFromFile("presentation/SyncNicknamesDialog")
        .evaluate()
        .setWidth(420)
        .setHeight(440);

      SpreadsheetApp.getUi().showModalDialog(html, "Sync manual input nicknames");
    }

    handleRun(request: SyncNicknamesRequest): MafiaRating.Data.ImportInteraction[] {
      const nicknames = this.getManualDataNicknames();
      const nicknamesSheet = new MafiaRating.Gateway.NicknamesSheet();
      const existingNicknames = nicknamesSheet.getNicknames();
      const duplicateInteractions = new NicknameDuplicateResolver().getNicknameDuplicateInteractions(
        nicknames,
        existingNicknames,
        request,
      );

      MafiaRating.Gateway.DebugLogger.info(
        `Manual nickname sync nicknames=${nicknames.length} duplicateInteractions=${duplicateInteractions.length}`,
      );

      if (duplicateInteractions.length > 0) {
        return duplicateInteractions;
      }

      const nicknamesToAdd = this.resolveNicknames(nicknames, request);
      const addedCount = nicknamesSheet.addNicknames(nicknamesToAdd);

      this.getDataSheets().forEach((sheet) => nicknamesSheet.applyDropdownToDataSheet(sheet));

      return [
        {
          type: "nickname-sync-result",
          addedCount,
          scannedCount: nicknames.length,
        },
      ];
    }

    private getManualDataNicknames(): string[] {
      const nicknames: string[] = [];

      this.getDataSheets().forEach((sheet) => {
        const lastRow = sheet.getLastRow();

        if (lastRow < 2) {
          return;
        }

        sheet
          .getRange(2, 2, lastRow - 1, 1)
          .getValues()
          .map((row) => this.readCell(row, 0))
          .filter((nickname) => nickname !== "")
          .forEach((nickname) => {
            if (!nicknames.includes(nickname)) {
              nicknames.push(nickname);
            }
          });
      });

      return nicknames;
    }

    private getDataSheets(): GoogleAppsScript.Spreadsheet.Sheet[] {
      return SpreadsheetApp.getActiveSpreadsheet()
        .getSheets()
        .filter((sheet) => sheet.getName().indexOf("DATA ") === 0);
    }

    private resolveNicknames(nicknames: string[], request: SyncNicknamesRequest): string[] {
      const overrides = request.nicknameOverrides || {};

      return nicknames
        .map((nickname) => overrides[nickname] || nickname)
        .filter((nickname) => !Object.keys(overrides).some((override) => overrides[override] === nickname))
        .filter((nickname, index, values) => values.indexOf(nickname) === index);
    }

    private readCell(row: unknown[], column: number): string {
      const value = row[column];

      return value === undefined || value === null ? "" : String(value).trim();
    }
  }
}
