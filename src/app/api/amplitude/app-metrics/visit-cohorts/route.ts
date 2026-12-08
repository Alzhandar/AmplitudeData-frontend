import { NextRequest } from "next/server";

import { proxyGet } from "../../_lib/proxy";

// Counting the visits of all guests can take a while when the result is not cached yet.
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  return proxyGet(request, "/api/amplitude/app-metrics/visit-cohorts/");
}
