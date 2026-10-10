namespace MafiaRating.Presentation {
  export class BalancingInformationHandler {
    handleOpen(): void {
      const html = HtmlService.createTemplateFromFile("presentation/BalancingInformationDialog")
        .evaluate()
        .setWidth(520)
        .setHeight(700);

      SpreadsheetApp.getUi().showModalDialog(html, "Write balancing information");
    }

    handleLoad(spreadsheetUrls: string, multipliers: BalancingMultipliers): BalancingWriteResult {
      const labels: (keyof BalancingMultipliers)[] = [
        "civilianWin", "mafiaWin", "killerWin", "mafiaSurvival",
        "civilianNight", "sheriffNight", "doctorNight", "mafiaNight", "donNight", "priestNight", "killerNight",
        "compensation", "guesses", "pointsCap",
      ];
      labels.forEach((label) => {
        if (!multipliers || typeof multipliers[label] !== "number" ||
          !Number.isFinite(multipliers[label]) || multipliers[label] < 0) {
          throw new Error(`${label} multiplier must be a nonnegative number.`);
        }
      });
      const dataSets = new MafiaRating.Gateway.BalancingDataLoader().load(spreadsheetUrls);
      const analysis = new BalancingAnalysis().analyze(dataSets, multipliers);
      MafiaRating.Gateway.DebugLogger.info(`Balancing accepted games=${analysis.games.length} issues=${analysis.issues.length}`);
      const report = new BalancingReportWriter().write(analysis);
      const reportNumber = Number(report.sheetName.match(/\((\d+)\)$/)![1]);
      const plots = new BalancingPlotsWriter().write(analysis, reportNumber);
      report.plotsSheetName = plots.name;
      report.plotsSheetUrl = plots.url;
      report.plotsCount = plots.charts;
      const players = new BalancingPlayerDaysWriter().write(analysis, reportNumber);
      report.playersSheetName = players.name;
      report.playersSheetUrl = players.url;
      return report;
    }
  }
}
