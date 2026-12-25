import type { Metadata } from "next";
import { LockScreen } from "@/components/vault/lock-screen";

export const metadata: Metadata = {
  title: "Locked — xnocode",
  robots: { index: false, follow: false },
};

export default function LockedPage() {
  return <LockScreen />;
}
