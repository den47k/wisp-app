import { QueryClientProvider } from '@tanstack/react-query';
// import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { RouterProvider } from 'react-router';
import { queryClient } from './query-client';
import { router } from './router';
import { AppToaster } from './AppToaster';

export const AppProviders = () => (
  <QueryClientProvider client={queryClient}>
    <RouterProvider router={router} />
    <AppToaster />
    {/*<ReactQueryDevtools initialIsOpen={false} />*/}
  </QueryClientProvider>
);
