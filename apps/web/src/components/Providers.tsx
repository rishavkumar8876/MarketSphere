'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { Provider, useDispatch } from 'react-redux';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { store } from '@/store';
import { setCredentials, AuthUser } from '@/store/authSlice';
import { apiFetch } from '@/lib/api';

interface Toast {
  id: number;
  message: string;
  type: 'success' | 'error';
}

const ToastContext = createContext<(msg: string, type?: 'success' | 'error') => void>(() => {});

export function useToast() {
  return useContext(ToastContext);
}

function SessionRestorer() {
  const dispatch = useDispatch();
  useEffect(() => {
    apiFetch<{ accessToken: string; user: AuthUser }>('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({}),
    })
      .then((data) => {
        if (data?.accessToken && data?.user) {
          dispatch(setCredentials({ accessToken: data.accessToken, user: data.user }));
        }
      })
      .catch(() => undefined);
  }, [dispatch]);
  return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  const [toasts, setToasts] = useState<Toast[]>([]);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  };

  return (
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <SessionRestorer />
        <ToastContext.Provider value={showToast}>
          {children}
          <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2">
            {toasts.map((t) => (
              <div
                key={t.id}
                role="status"
                className={`rounded-lg px-4 py-3 text-sm font-medium text-white shadow-lg ${
                  t.type === 'error' ? 'bg-rose-600' : 'bg-emerald-600'
                }`}
              >
                {t.message}
              </div>
            ))}
          </div>
        </ToastContext.Provider>
      </QueryClientProvider>
    </Provider>
  );
}
