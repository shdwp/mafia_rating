namespace MafiaRating.Presentation {
  export class BalancingPlayerDaysWriter {
    write(analysis: BalancingAnalysisResult, reportNumber: number): { name: string; url: string } {
      const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
      const baseName = `Balancing players (${reportNumber})`;
      let name = baseName;
      let suffix = 2;
      while (spreadsheet.getSheetByName(name)) name = `${baseName} ${suffix++}`;
      const sheet = spreadsheet.insertSheet(name);
      sheet.addDeveloperMetadata("mafiaRatingBalancingPlayers", "1");

      const games = BalancingAnalysis.gamesInFrequentCompositions(analysis.games);
      const datedGames = games.filter((game) => game.day !== null);
      const days = Array.from(new Set(datedGames.map((game) => game.day!))).sort();
      const names = Array.from(new Set(datedGames.flatMap((game) => game.players.map((player) => player.nickname))))
        .sort((a, b) => a.localeCompare(b));
      const totals = new Map<string, { sum: number; count: number }>();
      datedGames.forEach((game) => game.players.forEach((player) => {
        const key = `${game.day}\u0000${player.nickname}`;
        const total = totals.get(key) || { sum: 0, count: 0 };
        total.sum += player.points;
        total.count++;
        totals.set(key, total);
      }));
      const width = days.length + 1;
      const height = names.length + 3;
      if (sheet.getMaxColumns() < width) sheet.insertColumnsAfter(sheet.getMaxColumns(), width - sheet.getMaxColumns());
      if (sheet.getMaxRows() < height) sheet.insertRowsAfter(sheet.getMaxRows(), height - sheet.getMaxRows());

      const values: (string | number)[][] = [
        ["Player points by game day", ...Array(days.length).fill("")],
        [`Average calculated points per game • compositions with at least 3 games • ${games.length - datedGames.length} games have no dated DATA tab`, ...Array(days.length).fill("")],
        ["Player", ...days.map((day) => `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}`)],
      ];
      names.forEach((nickname) => {
        const safeName = /^[=+@-]/.test(nickname) ? `'${nickname}` : nickname;
        values.push([safeName, ...days.map((day) => {
          const total = totals.get(`${day}\u0000${nickname}`);
          return total ? Math.round(total.sum / total.count * 100) / 100 : "-";
        })]);
      });
      sheet.getRange(1, 1, height, width).setValues(values)
        .setFontFamily("Arial").setFontSize(10).setVerticalAlignment("middle")
        .setNumberFormat("0.##");
      sheet.getRange(1, 1, 1, width).merge().setBackground("#0f172a")
        .setFontColor("#ffffff").setFontWeight("bold").setFontSize(15);
      sheet.getRange(2, 1, 1, width).merge().setBackground("#f1f5f9").setFontColor("#475569");
      sheet.getRange(3, 1, 1, width).setBackground("#dbeafe").setFontWeight("bold");
      sheet.setColumnWidth(1, 230);
      if (days.length) sheet.setColumnWidths(2, days.length, 105);
      sheet.setFrozenRows(3);
      sheet.setFrozenColumns(1);
      sheet.setHiddenGridlines(true);
      return { name: sheet.getName(), url: `${spreadsheet.getUrl()}#gid=${sheet.getSheetId()}` };
    }
  }
}
