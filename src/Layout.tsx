import UserNavBar from "./components/layout/UserNavBar";
import AdminNavBar from "./components/layout/AdminNavBar";
import Sidebar from "./components/layout/Sidebar";
import AdminSidebar from "./components/layout/AdminSidebar";
import { useState } from "react";
import { FaBars } from "react-icons/fa";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { useLogged } from "./contexts/UserLoggedStateContext";
import { useUser } from "./contexts/UserContext";
import useIdleTimeout from "./hooks/useIdleTimeout";
import useSessionHeartbeat from "./hooks/useSessionHeartbeat";
import { IDLE_TIMEOUT_MINUTES, IDLE_WARNING_MINUTES } from "./config/session";
import { touchActivity } from "./helpers/sessionActivity";

// Auto-logout timing lives in ./config/session.ts (shared with the start-up check
// that ends a saved login after the tab was closed for longer than the idle limit).
const IDLE_MINUTES = IDLE_TIMEOUT_MINUTES;
const WARN_MINUTES = IDLE_WARNING_MINUTES;

const UserLayout = ({ children }: { children: React.ReactNode }) => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { logged, logout } = useLogged();
  const { user } = useUser();
  const isAdminRoute = location.pathname.startsWith("/admin") || location.pathname === "/adminhome";

  // Signed in = the login was not ended/expired and a user is actually loaded. Anyone else
  // (e.g. reopening a bookmarked page after the saved login expired) goes to the login page.
  const isSignedIn = logged.Logged && (user.Logged || Boolean(user.Userno?.trim()));

  // Lets the start-up check tell how long the site stayed closed (see helpers/sessionActivity.ts).
  useSessionHeartbeat(isSignedIn);

  // ── Idle-timeout: warn the user, then auto-logout ──────────────────────────
  useIdleTimeout({
    enabled: isSignedIn,
    idleTime: IDLE_MINUTES,
    warningTime: WARN_MINUTES,
    // Saves the last-activity time so a login left behind in a closed tab expires too.
    onActivity: touchActivity,
    onWarning: () => {
      toast.warn(
        `⚠️ You will be logged out in ${WARN_MINUTES} minute${WARN_MINUTES > 1 ? 's' : ''} due to inactivity.`,
        { toastId: "idle-warning", autoClose: WARN_MINUTES * 60 * 1000 }
      );
    },
    onActive: () => {
      toast.dismiss("idle-warning");
    },
    onIdle: () => {
      toast.dismiss("idle-warning");
      toast.info("🔒 You have been logged out due to inactivity.", {
        autoClose: 4000,
      });
      logout();
      navigate("/");
    },
  });
  // ──────────────────────────────────────────────────────────────────────────

  const toggleSidebar = () => {
    setIsSidebarOpen(!isSidebarOpen);
  };

  if (!isSignedIn) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Fixed Top Bar */}
      <div className="fixed top-0 left-0 w-full z-50">
        {isAdminRoute ? <AdminNavBar /> : <UserNavBar />}
      </div>


      {/* Mobile Sidebar Toggle Button */}
      <button
        onClick={toggleSidebar}
        className="lg:hidden fixed top-[100px] left-4 z-40 bg-[#800000] text-white p-2 rounded-md shadow-lg hover:bg-[#a00000] transition-colors duration-200"
      >
        <FaBars className="w-5 h-5" />
      </button>

      {/* Sidebar - Hidden on mobile by default */}
      <div
        className={`fixed top-[80px] left-0 h-[calc(100vh-80px)] z-30 bg-white shadow-lg transition-transform duration-300 ease-in-out ${isSidebarOpen ? "translate-x-0" : "-translate-x-full"
          } lg:translate-x-0 w-64 overflow-y-auto`}
      >
        <div className="h-full flex flex-col">
          {isAdminRoute ? <AdminSidebar /> : <Sidebar />}
        </div>
      </div>

      {/* Main content area with responsive margin */}
      <div
        className={`flex-1 transition-all duration-300 ease-in-out ${isSidebarOpen ? "lg:ml-64" : "lg:ml-0"
          }`}
      >
        <main className="pt-[100px] px-4 pb-8">
          <div className="max-w-7xl mx-auto relative z-20 ml-64">
            {children}
          </div>
        </main>
      </div>



      {/* Overlay for mobile when sidebar is open */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-20 lg:hidden"
          onClick={toggleSidebar}
        ></div>
      )}
    </div>
  );
};

export default UserLayout;
