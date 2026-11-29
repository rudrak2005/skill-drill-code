import { LeaderboardClient } from "./leaderboard-client";

type PageProps = { params: Promise<{ slug: string }> };

export default async function ContestLeaderboardPage({ params }: PageProps) {
  const { slug } = await params;
  return <LeaderboardClient slug={slug} />;
}