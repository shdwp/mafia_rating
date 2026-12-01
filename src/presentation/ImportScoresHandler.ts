namespace MafiaRating.Presentation {
  export class ImportScoresHandler {
    private readonly missingGameResultError = "Expected exactly one game result in C21:C24.";

    handleOpen(): void {
      const html = HtmlService.createTemplateFromFile("presentation/ImportDialog")
        .evaluate()
        .setWidth(420)
        .setHeight(440);

      SpreadsheetApp.getUi().showModalDialog(html, "Mafia Rating");
    }

    getSheetNames(spreadsheetUrl: string): string[] {
      if (!this.isGoogleSheetsUrl(spreadsheetUrl)) {
        throw new Error("Sheet URL must be a valid Google Sheets link.");
      }

      const sheetNames = SpreadsheetApp.openByUrl(spreadsheetUrl)
        .getSheets()
        .map((sheet) => sheet.getName());

      MafiaRating.Gateway.DebugLogger.info(`Found import source sheets=${sheetNames.length}`);
      return sheetNames;
    }

    handleRun(request: InvocationRequest): MafiaRating.Data.ImportInteraction[] {
      this.validateRequest(request);
      MafiaRating.Gateway.DebugLogger.info(
        `Import preview requested source=${request.sourceSheetName} game=${request.gameNumber} table=${request.tableNumber}`,
      );

      let game: MafiaRating.Data.Game;

      try {
        game = this.readGame(request);
      } catch (error) {
        if (
          !request.gameResultOverride &&
          error instanceof Error &&
          error.message === this.missingGameResultError
        ) {
          MafiaRating.Gateway.DebugLogger.info("Game result not found; requesting manual result");
          return new MafiaRating.Data.ImportInteractionProvider().getGameResultInteraction();
        }

        throw error;
      }
      const duplicateInteractions = this.getNicknameDuplicateInteractions(game, request);
      MafiaRating.Gateway.DebugLogger.info(
        `Nickname duplicate interactions=${duplicateInteractions.length}`,
      );

      if (duplicateInteractions.length > 0) {
        return duplicateInteractions;
      }

      return new MafiaRating.Data.ImportInteractionProvider().getInteractions(game);
    }

    handleImport(request: InvocationRequest): void {
      this.validateRequest(request);
      MafiaRating.Gateway.DebugLogger.info(
        `Import requested source=${request.sourceSheetName} game=${request.gameNumber} table=${request.tableNumber}`,
      );

      const game = this.readGame(request);
      const result = new MafiaRating.Data.GameCalculator().calculate(game);
      MafiaRating.Gateway.DebugLogger.info(`Calculated import entries=${result.entries.size}`);

      new MafiaRating.Gateway.GoogleSheetsWriter().write(
        result,
        Number(request.gameNumber) as 1 | 2 | 3 | 4,
        request.tableNumber === "first" ? 1 : 2,
      );
    }

    private readGame(request: InvocationRequest): MafiaRating.Data.Game {
      const source: MafiaRating.Data.GameSource = {
        spreadsheetUrl: request.spreadsheetUrl,
        tableNumber: request.tableNumber === "first" ? 1 : 2,
        tabName: request.sourceSheetName,
      };

      const values = new MafiaRating.Gateway.GoogleSheetsReader().read(source);
      const game = new MafiaRating.Data.GameParser().parse(values, request.gameResultOverride);
      MafiaRating.Gateway.DebugLogger.info(
        `Parsed game players=${game.players.length} nightActions=${game.nightActions.length} dayActions=${game.dayActions.length}`,
      );

      this.applyNicknameOverridesAndCapitalization(game, request.nicknameOverrides || {});

      return game;
    }

    private applyNicknameOverridesAndCapitalization(
      game: MafiaRating.Data.Game,
      nicknameOverrides: { [nickname: string]: string },
    ): void {
      const overridesCount = Object.keys(nicknameOverrides).length;

      if (overridesCount > 0) {
        MafiaRating.Gateway.DebugLogger.info(`Applying nickname overrides=${overridesCount}`);
      }

      game.players.forEach((player) => {
        const capitalizedName = this.capitalizeNickname(player.name);
        const override = nicknameOverrides[player.name] || nicknameOverrides[capitalizedName];

        if (override) {
          player.name = override;
          return;
        }

        player.name = capitalizedName;
      });
    }

    private capitalizeNickname(nickname: string): string {
      const trimmed = nickname.trim();

      return trimmed
        .split(" ")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");
    }

    private getNicknameDuplicateInteractions(
      game: MafiaRating.Data.Game,
      request: InvocationRequest,
    ): MafiaRating.Data.ImportInteraction[] {
      const existingNicknames = new MafiaRating.Gateway.NicknamesSheet().getNicknames();

      MafiaRating.Gateway.DebugLogger.info(`Existing nicknames for duplicate check=${existingNicknames.length}`);
      return new NicknameDuplicateResolver().getNicknameDuplicateInteractions(
        game.players.map((player) => player.name),
        existingNicknames,
        request,
      );
    }

    private validateRequest(request: InvocationRequest): void {
      if (!this.isGoogleSheetsUrl(request.spreadsheetUrl)) {
        throw new Error("Sheet URL must be a valid Google Sheets link.");
      }

      if (!request.sourceSheetName || request.sourceSheetName.trim() === "") {
        throw new Error("Source sheet must be selected.");
      }

      if (!["1", "2", "3", "4"].includes(request.gameNumber)) {
        throw new Error("Game number must be one of: 1, 2, 3, 4.");
      }

      if (!["first", "second"].includes(request.tableNumber)) {
        throw new Error("Table number must be First or Second.");
      }

      if (
        request.gameResultOverride &&
        !Object.keys(MafiaRating.Data.GameResult)
          .map((key) => MafiaRating.Data.GameResult[key as keyof typeof MafiaRating.Data.GameResult])
          .includes(request.gameResultOverride)
      ) {
        throw new Error("Game result must be a valid result.");
      }
    }

    private isGoogleSheetsUrl(value: string): boolean {
      return /^https:\/\/docs\.google\.com\/spreadsheets\/d\/[^/]+/.test(value);
    }
  }
}
