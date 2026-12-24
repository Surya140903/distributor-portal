export const SESSION_COOKIE = "riyaz_session";

/** Hours of inactivity before the session expires (sliding window). */
const parsedIdleHours = Number(process.env.SESSION_IDLE_HOURS);
export const SESSION_IDLE_HOURS =
  Number.isFinite(parsedIdleHours) && parsedIdleHours > 0
    ? parsedIdleHours
    : 2;

export const SESSION_IDLE_SECONDS = Math.floor(SESSION_IDLE_HOURS * 60 * 60);

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};
