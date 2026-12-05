"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/app/providers";
import { Loading } from "@/components/UI";

export function Guard({ children }: { children: React.ReactNode }) {
  const { user, ready } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (ready && !user) router.replace("/");
  }, [ready, user, router]);

  if (!ready || !user) {
    return (
      <div style={{ padding: 80 }}>
        <Loading label="Checking your session…" />
      </div>
    );
  }
  return <>{children}</>;
}
