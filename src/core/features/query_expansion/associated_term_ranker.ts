export interface AssociatedTermRankerConfiguration {
  readonly smoothing: number;
  readonly minCoOccurrenceCount: number;
  readonly minNpmiCoOccurrenceCount: number;
  readonly minLift: number;
  readonly tiebreakWeight: number;
  readonly poolSize: number;
}

export const DEFAULT_ASSOCIATED_TERM_RANKER_CONFIGURATION: AssociatedTermRankerConfiguration = {
  smoothing: 20,
  minCoOccurrenceCount: 3,
  minNpmiCoOccurrenceCount: 5,
  minLift: 3,
  tiebreakWeight: 0.01,
  poolSize: 60
};

export interface AssociatedTermRankerDependencies<Doc> {
  getTerms: (doc: Doc) => Iterable<string>;
  countDocsWithTerm: (term: string) => number;
}

interface CoOccurrence {
  readonly term: string;
  readonly count: number;
  readonly termCount: number;
  readonly lift: number;
}

interface ScoredTerm {
  readonly term: string;
  readonly coverageScore: number;
  readonly npmiScore: number;
}

export class AssociatedTermRanker<Doc> {
  constructor(
    private readonly configuration: AssociatedTermRankerConfiguration,
    private readonly dependencies: AssociatedTermRankerDependencies<Doc>
  ) { }

  public rank(matchedDocs: readonly Doc[], docCount: number, acceptsTerm: (term: string) => boolean): readonly string[] {
    const scoredTerms = this.score(matchedDocs, docCount, acceptsTerm);
    const coveragePositions = positionsBy(scoredTerms, scoredTerm => scoredTerm.coverageScore);
    const npmiPositions = positionsBy(scoredTerms, scoredTerm => scoredTerm.npmiScore);
    const blendedPositions = scoredTerms.map((_, index) => {
      const bestPosition = Math.min(coveragePositions[index], npmiPositions[index]);
      const tiebreak = this.configuration.tiebreakWeight * (coveragePositions[index] + npmiPositions[index]);
      return bestPosition + tiebreak;
    });
    return scoredTerms
      .map((_, index) => index)
      .sort((a, b) => blendedPositions[a] - blendedPositions[b])
      .slice(0, this.configuration.poolSize)
      .map(index => scoredTerms[index].term);
  }

  public canReachMinCoOccurrence(matchedCount: number): boolean {
    return matchedCount >= this.configuration.minCoOccurrenceCount;
  }

  public canReachMinLift(matchedCount: number, docCount: number): boolean {
    return matchedCount * this.configuration.minLift < docCount;
  }

  private score(matchedDocs: readonly Doc[], docCount: number, acceptsTerm: (term: string) => boolean): ScoredTerm[] {
    return this.measure(matchedDocs, docCount)
      .filter(coOccurrence => this.isCandidate(coOccurrence) && acceptsTerm(coOccurrence.term))
      .map(coOccurrence => this.scoreCoOccurrence(coOccurrence, matchedDocs.length, docCount));
  }

  private measure(matchedDocs: readonly Doc[], docCount: number): CoOccurrence[] {
    return [...this.countCoOccurrences(matchedDocs)].map(([term, count]) => {
      const termCount = this.dependencies.countDocsWithTerm(term);
      return { term, count, termCount, lift: (docCount * count) / (matchedDocs.length * termCount) };
    });
  }

  private countCoOccurrences(matchedDocs: readonly Doc[]): Map<string, number> {
    const coOccurrenceCountByTerm = new Map<string, number>();

    for (const doc of matchedDocs) {
      for (const term of this.dependencies.getTerms(doc)) {
        coOccurrenceCountByTerm.set(term, (coOccurrenceCountByTerm.get(term) ?? 0) + 1);
      }
    }
    return coOccurrenceCountByTerm;
  }

  private isCandidate({ count, termCount, lift }: CoOccurrence): boolean {
    return count < termCount &&
      count >= this.configuration.minCoOccurrenceCount &&
      lift >= this.configuration.minLift;
  }

  private scoreCoOccurrence({ term, count, termCount, lift }: CoOccurrence, matchedCount: number, docCount: number): ScoredTerm {
    const logLift = Math.log(lift);
    const coverage = Math.max(count / (matchedCount + this.configuration.smoothing), count / (termCount + this.configuration.smoothing));
    const hasNpmi = count >= this.configuration.minNpmiCoOccurrenceCount;
    const npmiScore = hasNpmi ? logLift / -Math.log(count / docCount) : -Infinity;
    return { term, coverageScore: coverage * logLift, npmiScore };
  }
}

function positionsBy(scoredTerms: readonly ScoredTerm[], score: (scoredTerm: ScoredTerm) => number): number[] {
  const positions = new Array<number>(scoredTerms.length);

  scoredTerms
    .map((_, index) => index)
    .sort((a, b) => score(scoredTerms[b]) - score(scoredTerms[a]))
    .forEach((index, position) => {
      positions[index] = position;
    });
  return positions;
}
