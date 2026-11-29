import type { Metadata } from "next";
import { DbmsClient } from "./dbms-client";

export const metadata: Metadata = {
  title: "DBMS Learning | SkillDrillCode",
  description:
    "Interactive DBMS learning lab covering ACID transactions, B-Tree indexing, normalization, isolation levels, locks, and real-world scenarios.",
};

export default function DbmsPage() {
  return <DbmsClient />;
}
