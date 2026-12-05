// GET /api/usage (with the sign-in token when signed in): how much of today's questions and of
// listening (today and the rolling month) this person has used, for the usage ring. Reads only.
import { connection } from "next/server";
import { usageFor } from "@/lib/limits";

export async function GET(request: Request) {
  await connection(); // always per person: never built ahead of time
  const usage = await usageFor(request).catch((error) => {
    console.error("usage failed", error);
    return null;
  });
  return Response.json(usage, { headers: { "Cache-Control": "private, no-store" } });
}
