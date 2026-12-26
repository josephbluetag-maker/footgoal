import { queryOptions } from "@tanstack/react-query";

import {
  getConversationFn,
  getDeckFn,
  getMyProfileFn,
  listMatchesFn,
} from "./dating.functions";
import { isAdminFn } from "./admin.functions";

export const myProfileQuery = queryOptions({
  queryKey: ["my-profile"],
  queryFn: () => getMyProfileFn(),
  staleTime: 60_000,
});

export const deckQuery = queryOptions({
  queryKey: ["deck"],
  queryFn: () => getDeckFn(),
  staleTime: 0,
  refetchOnWindowFocus: false,
});

export const matchesQuery = queryOptions({
  queryKey: ["matches"],
  queryFn: () => listMatchesFn(),
  refetchInterval: 15_000,
});

export const conversationQuery = (matchId: string) =>
  queryOptions({
    queryKey: ["conversation", matchId],
    queryFn: () => getConversationFn({ data: { matchId } }),
    refetchInterval: 4_000,
    retry: false,
  });

/** The message to show a person when a request fails. */
export function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message && error.message.length < 200) {
    if (!error.message.startsWith("[") && !error.message.startsWith("{")) return error.message;
  }
  return "Something went wrong. Please try again.";
}

export const isAdminQuery = queryOptions({
  queryKey: ["is-admin"],
  queryFn: () => isAdminFn(),
  staleTime: 5 * 60_000,
});
