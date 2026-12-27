import { PortfolioData } from '../types';

/** Works out total citations and h-index from the counts saved on each publication. */
export function withCitationTotals(data: PortfolioData): PortfolioData {
  const rankedCounts = data.publications.map(pub => pub.citations ?? 0).sort((a, b) => b - a);
  return {
    ...data,
    profile: {
      ...data.profile,
      stats: {
        ...data.profile.stats,
        citations: rankedCounts.reduce((total, count) => total + count, 0),
        hIndex: rankedCounts.filter((count, index) => count >= index + 1).length
      }
    }
  };
}
