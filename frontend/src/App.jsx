import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import { APP_ROUTES } from './constants/routes';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Members from './pages/Members';
import Calendar from './pages/Calendar';
import Payments from './pages/Payments';
import Profile from './pages/Profile';
import Plans from './pages/Plans';
import Administration from './pages/Administration';
import MyData from './pages/MyData';
import Legal from './pages/Legal';
import CookieBanner from './components/CookieBanner';

export default function App() {
  return (
    <>
      <Routes>
        <Route path={APP_ROUTES.login} element={<Login />} />
        <Route path={APP_ROUTES.legal} element={<Legal />} />
        <Route
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route path={APP_ROUTES.home} element={<Dashboard />} />
          <Route path={APP_ROUTES.members} element={<Members />} />
          <Route path={APP_ROUTES.calendar} element={<Calendar />} />
          <Route path={APP_ROUTES.payments} element={<Payments />} />
          <Route path={APP_ROUTES.profile} element={<Profile />} />
          <Route path={APP_ROUTES.plans} element={<Plans />} />
          <Route path={APP_ROUTES.administration} element={<Administration />} />
          <Route path={APP_ROUTES.mydata} element={<MyData />} />
        </Route>
        <Route path="*" element={<Navigate to={APP_ROUTES.home} replace />} />
      </Routes>
      <CookieBanner />
    </>
  );
}

