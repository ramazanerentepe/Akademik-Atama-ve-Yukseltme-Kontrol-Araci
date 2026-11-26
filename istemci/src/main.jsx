import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';

const istemci = new QueryClient({ defaultOptions: { queries: { retry: 1 } } });

createRoot(document.getElementById('kok')).render(
  <StrictMode>
    <QueryClientProvider client={istemci}>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
