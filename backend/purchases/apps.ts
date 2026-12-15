import { APIError } from "encore.dev/api";

/**
 * The apps that sell through this service. A new one: a row here (its store ids), then its entitlements, products
 * and offering from Speys' panel. The bundle id and package name refuse purchases made for another app.
 */
export interface PurchaseApp {
  id: string;
  name: string;
  /** App Store bundle id. */
  bundleId: string;
  /** Google Play application id. */
  packageName: string;
}

export const PURCHASE_APPS: Record<string, PurchaseApp> = {
  matemo: {
    id: "matemo",
    name: "Matemo",
    bundleId: "com.yigit033.matematikmacarasi",
    packageName: "com.yigit033.matematikmacarasi",
  },
};

export function purchaseApp(id: string): PurchaseApp {
  const app = Object.hasOwn(PURCHASE_APPS, id) ? PURCHASE_APPS[id] : undefined;
  if (!app) throw APIError.notFound("unknown_app");
  return app;
}
