"use client";

import { createContext, useContext, type ReactNode } from "react";
import { useAuth } from "@clerk/nextjs";
import { AuthSync } from "@/components/providers/AuthSync";

export interface SafeAuthState {
  isLoaded: boolean;
  isSignedIn: boolean;
  userId: string | null;
}

const SafeAuthContext = createContext<SafeAuthState>({
  isLoaded: true,
  isSignedIn: false,
  userId: null,
});

export function ClerkAuthBridge({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn, userId } = useAuth();
  return (
    <SafeAuthContext.Provider
      value={{
        isLoaded,
        isSignedIn: Boolean(isSignedIn),
        userId: userId ?? null,
      }}
    >
      <AuthSync />
      {children}
    </SafeAuthContext.Provider>
  );
}

export function useSafeAuth(): SafeAuthState {
  return useContext(SafeAuthContext);
}
