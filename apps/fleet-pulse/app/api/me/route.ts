import { getIdentity, identityPayload } from "@/lib/auth";
import { json } from "@/lib/http";
import { usesPostgres } from "@/lib/db";

export async function GET(request: Request) {
  const identity = await getIdentity(request);
  if (!identity.verified) {
    return json({ error: "unauthorized", reason: identity.reason }, { status: 401 });
  }
  return json({
    viewer: identityPayload(identity),
    storage: usesPostgres() ? "postgres" : "sample",
  });
}