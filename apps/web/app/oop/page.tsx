import type { Metadata } from "next";
import { OopClient } from "./oop-client";

export const metadata: Metadata = {
  title: "OOP Practice | SkillDrillCode",
  description:
    "Interactive Object-Oriented Programming practice lab covering Encapsulation, Inheritance, Polymorphism, Abstraction, SOLID principles, and Design Patterns.",
};

export default function OopPage() {
  return <OopClient />;
}
