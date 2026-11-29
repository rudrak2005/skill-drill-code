"use client";

import { useParams } from "next/navigation";
import { ContestDetailClient } from "./contest-detail-client";

export default function ContestDetailPage() {
  const params = useParams<{ slug: string }>();
  return <ContestDetailClient slug={params.slug} />;
}
