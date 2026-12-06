import { getIdentity, requireIdentity, requireTeamRole } from "../cursor/identity.js";

export { getIdentity, requireIdentity, requireTeamRole };

export async function requireViewer(request: Request) {
  return requireIdentity(request);
}

export async function requireAdmin(request: Request) {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  const admin = requireTeamRole(identity, ["admin"]);
  if (admin instanceof Response) return admin;
  return admin;
}

type VerifiedIdentity = Extract<Awaited<ReturnType<typeof getIdentity>>, { verified: true }>;

export function identityPayload(identity: VerifiedIdentity) {
  return {
    name: identity.name ?? identity.email,
    email: identity.email,
    role: "teamRole" in identity && identity.teamRole ? identity.teamRole : "member",
    simulated: "simulated" in identity && identity.simulated === true,
    stage: identity.stage,
  };
}