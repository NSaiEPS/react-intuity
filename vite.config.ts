import path from 'path';
import { fileURLToPath } from 'url';

import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import https from 'node:https'
import basicSsl from '@vitejs/plugin-basic-ssl';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    cacheDir: '.vite-cache',

    // plugins: [react()],
    plugins: [react()],


    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src'),
      },
      dedupe: ['react', 'react-dom'],
    },

    // server: {
    //   port: 3001,
    //   // allowedHosts: true,
    //   ...(env.VITE_PROXY_TARGET
    //     ? {
    //       proxy: {
    //         '/api': {
    //           target: env.VITE_PROXY_TARGET,
    //           changeOrigin: true,
    //           secure: false,
    //           rewrite: (p) => p.replace(/^\/api/, ''),
    //           cookieDomainRewrite: 'localhost',
    //         },
    //       },
    //     }
    //     : {}),
    // },
    // server: {
    //   port: 3001,
    //   proxy: {
    //     '/api-backend': {
    //       target: 'https://test-intuity.waterbill.com',
    //       changeOrigin: true,
    //       secure: true,
    //       rewrite: (p) => p.replace(/^\/api-backend/, ''),
    //       cookieDomainRewrite: '',   // drop any Domain= so cookies stick to localhost
    //     },
    //   },
    // },

    // ...
    server: {
      port: 3001,
      proxy: {
        '/backend': {
          target: 'https://test-intuity.waterbill.com',
          agent: new https.Agent({ family: 4 }),
          changeOrigin: true,
          secure: true,
          rewrite: (p) => p.replace(/^\/backend/, ''),
          cookieDomainRewrite: '',
          headers: {
            Origin: 'https://intuity-test-fe.pay.waterbill.com',
          },
        },
      },
    },

    optimizeDeps: {
      include: ['react', 'react-dom', 'react-router-dom'],
    },

    build: {
      sourcemap: false,
      minify: 'esbuild',
      cssCodeSplit: true,
      chunkSizeWarningLimit: 1500,
      // Target modern browsers — smaller output, no legacy polyfills
      target: ['es2020', 'chrome87', 'firefox78', 'safari14'],

      rollupOptions: {
        output: {
          entryFileNames: 'assets/[name]-[hash].js',
          chunkFileNames: 'assets/[name]-[hash].js',
          assetFileNames: 'assets/[name]-[hash].[ext]',
          manualChunks: {
            // Core React runtime — always needed, never changes
            'vendor-react': ['react', 'react-dom', 'react-router-dom'],
            // State management — tiny, always needed
            'vendor-redux': ['@reduxjs/toolkit', 'react-redux'],
            // Charts — heavy (535KB), only used on dashboard/usage pages
            'vendor-charts': ['apexcharts', 'react-apexcharts'],
            // Utility libs — frequently used, stable cache target
            'vendor-utils': ['dayjs', 'axios', 'dompurify', 'crypto-js'],
            // NOTE: @mui/material intentionally NOT here — let Rollup tree-shake
            // per-page so login only loads ~150KB instead of the full 400KB MUI
          },
        },
      },
    },

    base: '/',
  };
});
