import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";

import { meQuery } from "@/lib/queries";

const authed = getRouteApi("/_authenticated");

/** The signed-in person: id, account type and profile. Only for pages behind sign-in. */
export function useMe() {
  const { userId, email, role } = authed.useRouteContext();
  const { data } = useSuspenseQuery(meQuery(userId));
  return { userId, email, role, profile: data.profile, priv: data.priv };
}
