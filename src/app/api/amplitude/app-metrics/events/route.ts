import { NextRequest } from "next/server";

import { proxyGet } from "../../_lib/proxy";

// Counting events asks Amplitude once per event, so the answer can take longer than the default limit.
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  return proxyGet(request, "/api/amplitude/app-metrics/events/");
}
