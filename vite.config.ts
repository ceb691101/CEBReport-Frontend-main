import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
	const env = loadEnv(mode, process.cwd(), "");
	const pucslServerProxy = {
		target: env.VITE_SERVER_API,
		changeOrigin: true,
		secure: false,
	};

	return {
		plugins: [react(), tailwindcss()],
		server: {
			proxy: {
				"/misapi/api/security-deposit-interest": {
					target: env.VITE_SERVER_API,
					changeOrigin: true,
					secure: false,
				},
				"/api/security-deposit-interest": {
					target: `${env.VITE_SERVER_API}/misapi`,
					changeOrigin: true,
					secure: false,
				},
				"/misapi/api/customerdetails/bill-sms-inquiry": {
					target: env.VITE_SERVER_API,
					changeOrigin: true,
					secure: false,
				},
				"/api/customerdetails/bill-sms-inquiry": {
					target: `${env.VITE_SERVER_API}/misapi`,
					changeOrigin: true,
					secure: false,
				},
				// This report is available in the local API before remote deployment.
				"/misapi/api/general/total-customer-base": {
					target: env.VITE_LOCAL_API || env.VITE_SERVER_API,
					changeOrigin: true,
					secure: false,
					rewrite: env.VITE_LOCAL_API
						? (path) => path.replace(/^\/misapi/, "")
						: undefined,
				},
				// Keep the original PUCSL solar connection reports on the shared API server.
				"/misapi/api/pucsl/solarConnections": {
					target: env.VITE_SERVER_API,
					changeOrigin: true,
					secure: false,
				},
				// Send the new PUCSL report endpoints to the shared server API.
				"/misapi/api/pucsl-testing/solarConnections": pucslServerProxy,
				// Keep Format 2 on its own server proxy so the legacy Retail route cannot catch it.
				"/misapi/api/pucsl/solarJournalsRetailFormat2": {
					...pucslServerProxy,
					configure: (proxy) => {
						proxy.on("error", (_error, _request, response) => {
							if (!("writeHead" in response) || response.headersSent) return;
							response.writeHead(503, { "Content-Type": "application/json" });
							response.end(JSON.stringify({ data: null, errorMessage: "The Format 2 report service is unavailable. Start or deploy the updated MISReports API, then try again." }));
						});
					},
				},
				// Send the new Solar Journals Retail report to the shared server API.
				"/misapi/api/pucsl/solarJournalsRetail": {
					...pucslServerProxy,
					configure: (proxy) => {
						proxy.on("error", (_error, _request, response) => {
							if (!("writeHead" in response) || response.headersSent) return;
							response.writeHead(503, { "Content-Type": "application/json" });
							response.end(JSON.stringify({
								data: null,
								errorMessage: "The report service is unavailable. Please try again later or contact support.",
							}));
						});
					},
				},
				"/api/debtors": {
					target: env.VITE_LOCAL_API || `${env.VITE_SERVER_API}/misapi`,
					changeOrigin: true,
					secure: false,
				},
				"/smsapi": {
					target: env.VITE_SERVER_API,
					changeOrigin: true,
					secure: false,
					rewrite: (path) => path.replace(/^\/smsapi/, ""),
				},
				"/CBRSAPI": {
					target: env.VITE_SERVER_API,
					changeOrigin: true,
					secure: false,
				},
				"/CEBINFO_API_2025": {
					target: env.VITE_SERVER_API,
					changeOrigin: true,
					secure: false,
				},

				"/misapi": {
					target: env.VITE_SERVER_API,
					changeOrigin: true,
					secure: false,
					// rewrite: (path) => path.replace(/^\/misapi/, ""),
				},
				"/api": {
					target: env.VITE_SERVER_API,
					changeOrigin: true,
					secure: false,
				},

				"/SMART_API": {
					target: env.VITE_SMART_API,
					changeOrigin: true,
					secure: false,
				},
				"/MRMSAPI": {
					target: env.VITE_MRMS_API,
					changeOrigin: true,
					secure: false,
				},
			},
		},
	};
});
