import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './auth/AuthContext';
import App from './App';
import '@fontsource-variable/archivo/wdth.css';
import './styles.css';

// Cache des requêtes : les écrans se rafraîchissent après chaque action (invalidateQueries).
const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false, refetchOnWindowFocus: true, staleTime: 5_000 },
  },
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <App />
          <Toaster
            position="bottom-right"
            toastOptions={{
              duration: 4500,
              style: {
                background: 'var(--band)', color: 'var(--band-text)', borderRadius: 8,
                fontFamily: 'var(--font)', fontSize: 14, padding: '10px 14px', maxWidth: 420,
              },
              success: { iconTheme: { primary: '#6fd39d', secondary: '#1b2b44' } },
              error: { iconTheme: { primary: '#ff8f84', secondary: '#1b2b44' } },
            }}
          />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>,
);
