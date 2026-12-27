// Card identity only. GitHub still needs both distinct logins to fetch the sources.
export const PERSONAL = "abrar-fahim-priom";
export const WORK = "abrarfahim-hubxpert";

export function canonicalLogin(login: string): string {
  const name = login.trim().replace(/^@/, "").toLowerCase();
  return name === WORK ? PERSONAL : name;
}

export function isFounder(login: string): boolean {
  return canonicalLogin(login) === PERSONAL;
}
