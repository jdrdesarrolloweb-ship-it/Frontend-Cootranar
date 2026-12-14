import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppRouter } from './ui/navigation/AppRouter';
import { SidebarProvider } from './ui/context/SidebarContext';
import { PermisosProvider } from './ui/context/PermisosContext';
import { OfflineStatusWidget } from './ui/components/offline/OfflineStatusWidget';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <SidebarProvider>
        <PermisosProvider>
          <AppRouter />
          <OfflineStatusWidget />
        </PermisosProvider>
      </SidebarProvider>
    </QueryClientProvider>
  );
}

export default App;
