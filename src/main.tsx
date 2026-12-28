import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";
import { BrowserRouter } from "react-router-dom";
import { UserProvider } from "./contexts/UserContext.tsx";
import { LoggedProvider } from "./contexts/UserLoggedStateContext.tsx";
import { Provider } from "react-redux";
import { store } from "./redux/Store.ts";
import { API_AUTH_ENABLED } from "./config/auth.ts";
import { installSessionExpiryHandler } from "./helpers/sessionExpiry.ts";
import { expireStaleSession } from "./helpers/sessionActivity.ts";

// Must run before the providers below read the saved login from localStorage:
// a login left behind in a closed tab expires after the same idle limit as an open tab.
expireStaleSession();

if (API_AUTH_ENABLED) {
  installSessionExpiryHandler();
}

createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    {/* UserProvider must wrap LoggedProvider: logout() resets the user held in memory. */}
    <UserProvider>
      <LoggedProvider>
        <Provider store={store}>
          <App />
        </Provider>
      </LoggedProvider>
    </UserProvider>
  </BrowserRouter>
);
