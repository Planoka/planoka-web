"use client";

import { QueryClient } from "@tanstack/react-query";
import {
  PersistQueryClientProvider,
  type PersistedClient,
  type Persister,
} from "@tanstack/react-query-persist-client";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { del, get, set } from "idb-keyval";
import { useState } from "react";

export const RQ_IDB_CACHE_KEY = "planoka_rq_cache_v1";
export const RQ_CACHE_BUSTER = "planoka-rq-v1";

function createIdbPersister(): Persister {
  return {
    persistClient: async (client: PersistedClient) => {
      try {
        await set(RQ_IDB_CACHE_KEY, client);
      } catch {
        // Ignore IndexedDB quota/private mode errors
      }
    },
    restoreClient: async () => {
      try {
        return await get<PersistedClient>(RQ_IDB_CACHE_KEY);
      } catch {
        return undefined;
      }
    },
    removeClient: async () => {
      try {
        await del(RQ_IDB_CACHE_KEY);
      } catch {
        // Ignore IndexedDB errors
      }
    },
  };
}

function shouldPersistQuery(queryKey: readonly unknown[]): boolean {
  const head = queryKey[0];
  if (head === "categories") return true;
  if (head === "feed" && (queryKey[1] === "top" || queryKey[1] === "recommended")) {
    return true;
  }
  if (head === "plans" && (queryKey[1] === "list" || queryKey[1] === "map-search")) {
    return true;
  }
  if (head === "auth" && queryKey[1] === "me") return true;
  return false;
}

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [persister] = useState(() => createIdbPersister());
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 1000 * 60,
            gcTime: 1000 * 60 * 60 * 24,
            refetchOnMount: true,
            refetchOnWindowFocus: false,
            refetchOnReconnect: true,
            retry: (failureCount, error: unknown) => {
              const status = (error as { response?: { status?: number } })?.response?.status;
              if (status && status >= 400 && status < 500 && status !== 429) {
                return false;
              }
              return failureCount < 1;
            },
          },
        },
      })
  );

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister,
        maxAge: 1000 * 60 * 60 * 24,
        buster: RQ_CACHE_BUSTER,
        dehydrateOptions: {
          shouldDehydrateQuery: (query) =>
            query.state.status === "success" && shouldPersistQuery(query.queryKey),
        },
      }}
    >
      {children}
      {process.env.NODE_ENV === "development" && (
        <ReactQueryDevtools initialIsOpen={false} />
      )}
    </PersistQueryClientProvider>
  );
}
