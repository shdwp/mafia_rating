namespace MafiaRating.Presentation {
  export class RenamePlayerHandler {
    handleOpen(): void {
      const html = HtmlService.createTemplateFromFile("presentation/RenamePlayerDialog")
        .evaluate()
        .setWidth(420)
        .setHeight(300);

      SpreadsheetApp.getUi().showModalDialog(html, "Rename player");
    }

    handleRun(nickname: string, targetNickname: string, confirmed: boolean): boolean {
      return new MafiaRating.Gateway.NicknamesSheet().renamePlayer(nickname, targetNickname, confirmed);
    }
  }
}
