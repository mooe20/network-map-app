import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import Login from './pages/Login';
import Register from './pages/Register';
import Network from './pages/Network';
import Profile from './pages/Profile';
import VerifyEmail from './pages/VerifyEmail';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import Connections from './pages/Connections';
import SNSManager from './pages/SNSManager';
import Discovery from './pages/Discovery';
import BottomTabBar from './components/BottomTabBar';

function AuthenticatedLayout({ children }) {
  return (
    <div className="flex flex-col h-dvh overflow-hidden bg-gray-50">
      <div className="flex-1 overflow-hidden">
        {children}
      </div>
      <BottomTabBar />
    </div>
  );
}

function PrivateRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return (
    <div className="flex h-dvh items-center justify-center text-gray-400 text-sm">読み込み中...</div>
  );
  return user
    ? <AuthenticatedLayout>{children}</AuthenticatedLayout>
    : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* 認証画面（タブバーなし） */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />

          {/* 認証済み画面（タブバーあり） */}
          <Route path="/" element={<PrivateRoute><Network /></PrivateRoute>} />
          <Route path="/connections" element={<PrivateRoute><Connections /></PrivateRoute>} />
          <Route path="/sns" element={<PrivateRoute><SNSManager /></PrivateRoute>} />
          <Route path="/discover" element={<PrivateRoute><Discovery /></PrivateRoute>} />
          <Route path="/me" element={<PrivateRoute><Profile /></PrivateRoute>} />
          <Route path="/profile/:id" element={<PrivateRoute><Profile /></PrivateRoute>} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
