import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    console.log("--- 🕵️ Vite Environment Loader ---");
    console.log("GEMINI_API_KEY configured:", !!env.GEMINI_API_KEY);
    console.log("FACEPLUSPLUS_API_KEY found:", !!env.FACEPLUSPLUS_API_KEY);
    console.log("FACEPLUSPLUS_API_SECRET found:", !!env.FACEPLUSPLUS_API_SECRET);
    console.log("----------------------------------");
    return {
      server: {
        port: 3000,
        host: '0.0.0.0',
      },
      plugins: [react()],
      define: {
        'process.env.FACEPLUSPLUS_API_KEY': JSON.stringify(env.FACEPLUSPLUS_API_KEY),
        'process.env.FACEPLUSPLUS_API_SECRET': JSON.stringify(env.FACEPLUSPLUS_API_SECRET)
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});
