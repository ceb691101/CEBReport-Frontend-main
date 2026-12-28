import axios from "axios";
import { clearActivity } from "./sessionActivity";

// When the MIS API answers 401 (session missing or expired), clear the saved user and
// return to the login page. Covers both fetch and axios, so no report screen needs changes.

const isMisApiCall = (url: string) =>
  url.includes("/misapi/api/") && !url.includes("/misapi/api/auth/");

const endSession = () => {
  localStorage.removeItem("userLogged");
  localStorage.removeItem("userData");
  clearActivity();
  if (window.location.pathname !== "/") {
    window.location.assign("/");
  }
};

const requestUrl = (input: RequestInfo | URL): string =>
  typeof input === "string" ? input : input instanceof URL ? input.href : input.url;

export const installSessionExpiryHandler = () => {
  const originalFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const response = await originalFetch(input, init);
    if (response.status === 401 && isMisApiCall(requestUrl(input))) {
      endSession();
    }
    return response;
  };

  axios.interceptors.response.use(
    (response) => response,
    (error) => {
      if (error?.response?.status === 401 && isMisApiCall(String(error?.config?.url ?? ""))) {
        endSession();
      }
      return Promise.reject(error);
    }
  );
};
