import { useQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";

import { myProfileQuery } from "@/lib/dating-queries";

const authenticated = getRouteApi("/_authenticated");

/**
 * The signed-in person's profile. The route guard already loaded it, so it is
 * available on the first render on both the server and the browser.
 */
export function useMyProfile() {
  const { profile } = authenticated.useRouteContext();
  return useQuery({ ...myProfileQuery, initialData: profile });
}
