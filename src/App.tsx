import { AppProvider, useApp } from './contexts/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { HomePage } from './pages/HomePage';
import { BookingPage } from './pages/BookingPage';
import { GuestLookupPage } from './pages/GuestLookupPage';
import { MyPage } from './pages/MyPage';
import { AdminPage } from './pages/AdminPage';
import { LegalPage } from './pages/LegalPage';

function AppShell() {
  const { route } = useApp();
  const isAdminRoute = route === '/admin';

  let page = <HomePage />;
  if (route === '/booking') page = <BookingPage />;
  else if (route === '/lookup') page = <GuestLookupPage />;
  else if (route === '/mypage') page = <MyPage />;
  else if (route === '/admin') page = <AdminPage />;
  else if (route === '/privacy') page = <LegalPage type="privacy" />;
  else if (route === '/terms') page = <LegalPage type="terms" />;

  if (isAdminRoute) {
    return page;
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F4] text-[#1F1E1C]">
      <Header />
      <div className="flex-1">{page}</div>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </ErrorBoundary>
  );
}
