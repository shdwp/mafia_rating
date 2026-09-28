namespace MafiaRating.Presentation {
  export class NicknameDuplicateResolver {
    private static readonly defaultDistanceThreshold = 2;
    private static readonly shortNicknameDistanceThreshold = 1;
    private static readonly shortNicknameMaxLength = 3;

    getNicknameDuplicateInteractions(
      nicknames: string[],
      existingNicknames: string[],
      request: NicknameDuplicateResolutionRequest,
    ): MafiaRating.Data.ImportNicknameDuplicateInteraction[] {
      const skips = request.nicknameDuplicateSkips || [];
      const overrides = request.nicknameOverrides || {};
      const overrideValues = Object.keys(overrides).map((nickname) => overrides[nickname]);
      const checkedNicknames: string[] = [];

      return nicknames
        .filter((nickname) => {
          if (checkedNicknames.includes(nickname)) {
            return false;
          }

          checkedNicknames.push(nickname);
          return (
            !existingNicknames.includes(nickname) &&
            !skips.includes(nickname) &&
            !overrides[nickname] &&
            !overrideValues.includes(nickname)
          );
        })
        .map((nickname) => ({
          type: "nickname-duplicate" as const,
          nickname,
          candidates: existingNicknames.filter((existingNickname) =>
            existingNickname !== nickname &&
            this.areSimilarNicknames(existingNickname, nickname),
          ),
        }))
        .filter((interaction) => interaction.candidates.length > 0);
    }

    private areSimilarNicknames(existingNickname: string, nickname: string): boolean {
      const normalizedExisting = this.normalizeOriginalNickname(existingNickname);
      const normalizedNickname = this.normalizeOriginalNickname(nickname);

      if (!normalizedExisting || !normalizedNickname) {
        return false;
      }

      const transliteratedExisting = this.transliterateNickname(normalizedExisting);
      const transliteratedNickname = this.transliterateNickname(normalizedNickname);

      return (
        this.areSimilarRepresentations(normalizedExisting, normalizedNickname) ||
        this.areSimilarRepresentations(transliteratedExisting, transliteratedNickname)
      );
    }

    private areSimilarRepresentations(existingNickname: string, nickname: string): boolean {
      if (!existingNickname || !nickname) {
        return false;
      }

      return (
        this.distance(existingNickname, nickname) <=
        this.getDistanceThreshold(existingNickname, nickname)
      );
    }

    private getDistanceThreshold(existingNickname: string, nickname: string): number {
      return Math.min(existingNickname.length, nickname.length) <=
        NicknameDuplicateResolver.shortNicknameMaxLength
        ? NicknameDuplicateResolver.shortNicknameDistanceThreshold
        : NicknameDuplicateResolver.defaultDistanceThreshold;
    }

    private normalizeOriginalNickname(value: string): string {
      return value.toLowerCase().replace(/[^\p{L}]+/gu, "");
    }

    private transliterateNickname(value: string): string {
      return value
        .split("")
        .map((character) => this.transliterate(character))
        .join("");
    }

    private transliterate(character: string): string {
      const map: { [character: string]: string } = {
        "\u0430": "a",
        "\u0431": "b",
        "\u0432": "v",
        "\u0433": "h",
        "\u0491": "g",
        "\u0434": "d",
        "\u0435": "e",
        "\u0454": "ye",
        "\u0436": "zh",
        "\u0437": "z",
        "\u0438": "y",
        "\u0456": "i",
        "\u0457": "yi",
        "\u0439": "y",
        "\u043a": "k",
        "\u043b": "l",
        "\u043c": "m",
        "\u043d": "n",
        "\u043e": "o",
        "\u043f": "p",
        "\u0440": "r",
        "\u0441": "s",
        "\u0442": "t",
        "\u0443": "u",
        "\u0444": "f",
        "\u0445": "kh",
        "\u0446": "ts",
        "\u0447": "ch",
        "\u0448": "sh",
        "\u0449": "shch",
        "\u044c": "",
        "\u044e": "yu",
        "\u044f": "ya",
        "\u0451": "yo",
        "\u044b": "y",
        "\u044d": "e",
        "\u044a": "",
      };

      return map[character] === undefined ? character : map[character];
    }

    private distance(left: string, right: string): number {
      const previous = Array.from({ length: right.length + 1 }, (_, index) => index);

      for (let leftIndex = 0; leftIndex < left.length; leftIndex++) {
        const current = [leftIndex + 1];

        for (let rightIndex = 0; rightIndex < right.length; rightIndex++) {
          current[rightIndex + 1] = Math.min(
            current[rightIndex] + 1,
            previous[rightIndex + 1] + 1,
            previous[rightIndex] + (left[leftIndex] === right[rightIndex] ? 0 : 1),
          );
        }

        previous.splice(0, previous.length, ...current);
      }

      return previous[right.length];
    }
  }

  export interface NicknameDuplicateResolutionRequest {
    nicknameDuplicateSkips?: string[];
    nicknameOverrides?: { [nickname: string]: string };
  }
}
