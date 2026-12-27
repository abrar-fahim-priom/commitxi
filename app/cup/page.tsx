import type { Metadata } from "next";
import CupScreen from "@/components/game/CupScreen";

export const metadata: Metadata = { title: "The cup · Commit XI", alternates: { canonical: "/cup" } };
export default function Page() {
  return <CupScreen />;
}
