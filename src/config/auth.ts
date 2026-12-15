// Login through the MIS API (.NET 9 Core API, POST /misapi/api/auth/login).
// When true, the API checks the HR/AD password, checks the user's access and sets a secure
// session cookie that every /misapi call then carries. When false (default), the browser
// checks HR/AD itself as before, which works with the older .NET Framework API.
export const API_AUTH_ENABLED =
  String(import.meta.env.VITE_API_AUTH ?? "").trim().toLowerCase() === "true";
