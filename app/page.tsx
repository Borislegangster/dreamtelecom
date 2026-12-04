import { StoreProvider } from '@/lib/store';
import { AppShell } from '@/components/AppShell';

export default function HomePage() {
  return (
    <StoreProvider>
      <AppShell />
    </StoreProvider>
  );
}
