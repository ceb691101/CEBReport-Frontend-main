import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
	const env = loadEnv(mode, process.cwd(), "");
	const untBillCyclesApi = env.UNT_BILL_CYCLES_API;
	// Optional, local development only (set in .env.local): sends the PUCSL Testing API
	// (Reports 244 / 257) to a local backend, e.g. http://localhost:44381.
	const pucslTestingApi = env.PUCSL_TESTING_API;

	return {
		plugins: [react(), tailwindcss()],
		server: {
			proxy: {
				...(untBillCyclesApi ? {
					"/misapi/api/pucsl/solarDataUNT/billcycles": {
						target: untBillCyclesApi,
						changeOrigin: true,
						rewrite: (path: string) => path.replace(/^\/misapi/, ""),
					},
				} : {}),
				// Must stay before "/misapi": the first matching proxy entry is used.
				...(pucslTestingApi ? {
					"/misapi/api/pucsl-testing": {
						target: pucslTestingApi,
						changeOrigin: true,
						secure: false,
						rewrite: (path: string) => path.replace(/^\/misapi/, ""),
					},
				} : {}),
				"/smsapi": {
					target: env.VITE_SERVER_API,
					changeOrigin: true,
					secure: false,
					//rewrite: (path) => path.replace(/^\/smsapi/, ""),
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
					//rewrite: (path) => path.replace(/^\/misapi/, ""),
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
