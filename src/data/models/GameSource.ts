namespace MafiaRating.Data {
  export interface GameSource {
    tableNumber: 1 | 2;
    spreadsheetUrl: string;
    tabName: string;
  }
}
