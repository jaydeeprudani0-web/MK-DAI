import React, { useEffect, useState, useCallback } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { apiRequest, getToken, setToken } from './api.js';
import ToastContainer from './components/Toast.jsx';
import OperatorLogin from './pages/OperatorLogin.jsx';
import OperatorPortal from './pages/OperatorPortal.jsx';
import AdminLogin from './pages/AdminLogin.jsx';
import AdminLayout from './pages/AdminLayout.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import AdminDiamonds from './pages/AdminDiamonds.jsx';
import AdminKarigars from './pages/AdminKarigars.jsx';
import AdminTransactions from './pages/AdminTransactions.jsx';
import AdminReports from './pages/AdminReports.jsx';
import AdminVepariBilling from './pages/AdminVepariBilling.jsx';
import AdminSettings from './pages/AdminSettings.jsx';

export default function App() {
  const [settings, setSettings] = useState({
    companyName: 'MK Diamond',
    companyPhone: '9033718186',
    companyTagline: 'Diamond Packet, Barcode & Karigar Jama System',
    allowOperatorCreatePacket: true,
    veparis: [],
    shapes: [],
  });

  const [operatorUser, setOperatorUser] = useState(null);
  const [adminUser, setAdminUser] = useState(null);
  const [booting, setBooting] = useState(true);
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((message, type = 'success') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  useEffect(() => {
    async function init() {
      try {
        const pub = await apiRequest('/api/public/settings');
        setSettings((s) => ({ ...s, ...pub }));
      } catch {
        // Ignore if offline during boot
      }

      if (getToken('operator')) {
        try {
          const me = await apiRequest('/api/auth/me', { portal: 'operator' });
          setOperatorUser(me.user);
        } catch {
          setToken(null, 'operator');
        }
      }

      if (getToken('admin')) {
        try {
          const me = await apiRequest('/api/auth/me', { portal: 'admin' });
          if (me.user?.role === 'admin') {
            setAdminUser(me.user);
          } else {
            setToken(null, 'admin');
          }
        } catch {
          setToken(null, 'admin');
        }
      }

      setBooting(false);
    }
    init();
  }, []);

  if (booting) {
    return (
      <div style={{ minHeight: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontWeight: 600 }}>
        Loading MK Diamond...
      </div>
    );
  }

  return (
    <>
      <Routes>
        {/* ── Staff / Operator Data Entry Portal (Separate) ── */}
        <Route
          path="/login"
          element={<OperatorLogin companyName={settings.companyName} onLogin={setOperatorUser} />}
        />
        <Route
          path="/"
          element={
            operatorUser ? (
              <OperatorPortal
                user={operatorUser}
                settings={settings}
                addToast={addToast}
                onLogout={() => {
                  setToken(null, 'operator');
                  setOperatorUser(null);
                }}
              />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        {/* ── Completely Separate Admin Panel (/admin/*) ── */}
        <Route
          path="/admin/login"
          element={<AdminLogin companyName={settings.companyName} onLogin={setAdminUser} />}
        />
        <Route
          path="/admin"
          element={
            adminUser ? (
              <AdminLayout
                user={adminUser}
                companyName={settings.companyName}
                onLogout={() => {
                  setToken(null, 'admin');
                  setAdminUser(null);
                }}
              />
            ) : (
              <Navigate to="/admin/login" replace />
            )
          }
        >
          <Route
            index
            element={
              <AdminDashboard
                majuriSlabs={settings.majuriSlabs}
                veparis={settings.veparis || []}
                addToast={addToast}
              />
            }
          />
          <Route
            path="diamonds"
            element={
              <AdminDiamonds
                companyName={settings.companyName}
                companyPhone={settings.companyPhone || '9033718186'}
                majuriSlabs={settings.majuriSlabs}
                veparis={settings.veparis || []}
                shapes={settings.shapes || []}
                onVepariAdded={(v) =>
                  setSettings((s) => ({ ...s, veparis: [...(s.veparis || []), v] }))
                }
                addToast={addToast}
              />
            }
          />
          <Route path="karigars" element={<AdminKarigars addToast={addToast} />} />
          <Route path="transactions" element={<AdminTransactions addToast={addToast} />} />
          <Route path="vepari-billing" element={<AdminVepariBilling addToast={addToast} />} />
          <Route path="reports" element={<AdminReports addToast={addToast} />} />
          <Route
            path="settings"
            element={
              <AdminSettings
                addToast={addToast}
                onSettingsChanged={(next) => setSettings((s) => ({ ...s, ...next }))}
                onVeparisChanged={(veparis) => setSettings((s) => ({ ...s, veparis }))}
                onShapesChanged={(shapes) => setSettings((s) => ({ ...s, shapes }))}
              />
            }
          />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <ToastContainer toasts={toasts} />
    </>
  );
}
