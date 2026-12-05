"use client";

import { useEffect, useState } from "react";
import { refreshUsage } from "./usage";
import { Capacitor } from "@capacitor/core";
import { supabase, useAuth } from "./supabase";
import { PLUS } from "./plans";
import { isNativeApp } from "./native";

export { PLUS };

// Whether Plus can be bought here. Inside the iPhone app only through Apple's in-app purchase, and
// only in builds that include the purchases plugin (older builds load this same site, and stay
// fully free). The app never points to the website's checkout.
export const plusSold = () =>
  isNativeApp() ? Boolean(PLUS.iosKey) && Capacitor.isPluginAvailable("Purchases") : PLUS.enabled;

// Every usePlus on the page shares one "check again" counter, so buying Plus in the popup also
// updates the header and the account page at once.
let version = 0;
const rechecks = new Set<(v: number) => void>();
const recheckAll = () => {
  version++;
  rechecks.forEach((f) => f(version));
  void refreshUsage(); // Plus's bigger limits show in the usage ring straight away
};

// Whether the signed-in person has Plus, read from their own row (null while checking).
// The answer is kept with the account it belongs to, so after switching accounts the old
// account's Plus never shows for the new one, even for a moment.
export function usePlus() {
  const { user } = useAuth();
  const userId = user?.id;
  const [found, setFound] = useState<{ userId: string; plus: boolean } | null>(null);
  const [v, setV] = useState(version);

  useEffect(() => {
    rechecks.add(setV);
    return () => {
      rechecks.delete(setV);
    };
  }, []);

  useEffect(() => {
    const sb = supabase();
    if (!userId || !sb) return;
    let live = true;
    void sb
      .from("plus_members")
      .select("expires_at")
      .eq("user_id", userId)
      .maybeSingle()
      .then(({ data }) => {
        if (!live) return;
        setFound({ userId, plus: Boolean(data) && (data!.expires_at === null || new Date(data!.expires_at) > new Date()) });
      });
    return () => {
      live = false;
    };
  }, [userId, v]);

  const plus = !userId ? false : found?.userId === userId ? found.plus : null;
  return { plus, recheck: recheckAll };
}
