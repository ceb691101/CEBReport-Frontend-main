import {Routes, Route, Navigate} from "react-router-dom";
import { useUser } from "./contexts/UserContext";
import { useLogged } from "./contexts/UserLoggedStateContext";
import {ToastContainer} from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import "./index.css";

import LoginPage from "./pages/LoginPage";
import Layout from "./Layout";
import UserDetails from "./pages/UserDetails";
import MaterialDetails from "./mainTopics/inventory/MaterialDetails";
import ReportRoutes from "./routes/ReportRoutes";
import CostCenterTrial from "./mainTopics/TrialBalance/CostCenterTrial";
// import SelectCostCenterTrial from "./mainTopics/TrialBalance/SelectCostCeneterTrial";

import AdminHome from "./pages/AdminHome";
import Dashboard from "./pages/Dashboard.tsx";
function App() {
const { user } = useUser();
const { logged } = useLogged();

	return (
		<>
			<Routes>
				<Route path="/" element={user.Logged && logged.Logged
          ? <Navigate to="/dashboard/areaEngineer" replace />
          : <LoginPage />} />

        <Route
          path="/adminhome"
          element={
            <Layout>
              <AdminHome />
            </Layout>
          }
        />

				<Route
					path="/adminprofile"
					element={
						<Layout>
							<UserDetails />
						</Layout>
					}
				/>

				<Route
					path="/home"
					element={<Navigate to="/dashboard/areaEngineer" replace />}
				/>

				<Route
					path="/dashboard"
					element={
						<Layout>
							<Dashboard />
						</Layout>
					}
				/>

				<Route
					path="/dashboard/:dashboardId"
					element={
						<Layout>
							<Dashboard />
						</Layout>
					}
				/>

				{/* <Route
					path="/report/dashboard"
					element={
						<Layout>
							<HomePage />
						</Layout>
					}
				/>

				<Route
					path="/report/Dashboard"
					element={
						<Layout>
							<HomePage />
						</Layout>
					}
				/> */}

				<Route
					path="/user"
					element={
						<Layout>
							<UserDetails />
						</Layout>
					}
				/>

				<Route
					path="/report/inventory/material-details/:matCd"
					element={
						<Layout>
							<MaterialDetails />
						</Layout>
					}
				/>

				<Route
					path="/report/TrialBalance/costcenters"
					element={
						<Layout>
							<CostCenterTrial />
						</Layout>
					}
				/>

				{/* <Route
  path="/report/TrialBalance/select-cost-center/:compId"
  element={
    <Layout>
      <SelectCostCenterTrial />
    </Layout>
  }
/> */}

				{ReportRoutes()}
			</Routes>

			<ToastContainer />
		</>
	);
}

export default App;
