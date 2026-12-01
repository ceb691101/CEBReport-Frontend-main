import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
	const env = loadEnv(mode, process.cwd(), "");

	return {
		plugins: [react(), tailwindcss()],
		server: {
			proxy: {
				"/misapi/api/security-deposit-interest": {
					target: env.VITE_LOCAL_API || "http://localhost:44381",
					changeOrigin: true,
					secure: false,
					rewrite: (path) => path.replace(/^\/misapi/, ""),
				},
				"/api/security-deposit-interest": {
					target: "http://localhost:44381",
					changeOrigin: true,
					secure: false,
				},
				"/misapi/api/customerdetails/bill-sms-inquiry": {
					target: env.VITE_LOCAL_API || "http://localhost:44381",
					changeOrigin: true,
					secure: false,
					rewrite: (path) => path.replace(/^\/misapi/, ""),
				},
				"/api/customerdetails/bill-sms-inquiry": {
					target: "http://localhost:44381",
					changeOrigin: true,
					secure: false,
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
