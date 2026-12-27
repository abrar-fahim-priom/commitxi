import type { Metadata } from "next";
import CupScreen from "@/components/game/CupScreen";
import { sharePreview } from "@/lib/share-preview";

export const metadata: Metadata = {
  ...sharePreview({ title: "The cup · Commit XI", description: "Six clubs of famous developers, each harder than the last. Beat one and sign one of its players.", path: "/cup" }),
  alternates: { canonical: "/cup" },
};
export default function Page() {
  return <CupScreen />;
}
