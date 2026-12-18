import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import AppLayout from './components/AppLayout.jsx';
import PageLoader from './components/PageLoader.jsx';

// Each page is a separate chunk, loaded only when its route is opened.
const EmployeesPage = lazy(
  () => import('./features/employees/EmployeesPage.jsx'),
);
const InsightsPage = lazy(() => import('./features/insights/InsightsPage.jsx'));

export default function App() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<EmployeesPage />} />
          <Route path="insights" element={<InsightsPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
