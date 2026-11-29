
import { ProblemsClient } from "./problems-client";

type ProblemsPageProps = {
  searchParams: Promise<{
    search?: string | string[];
  }>;
};

export default async function ProblemsPage({
  searchParams,
}: ProblemsPageProps) {
  const params = await searchParams;
  const rawSearch = params.search;

  const initialSearch = Array.isArray(rawSearch)
    ? rawSearch[0] ?? ""
    : rawSearch ?? "";

  return (
    <ProblemsClient
      key={initialSearch}
      initialSearch={initialSearch}
    />
  );
}
