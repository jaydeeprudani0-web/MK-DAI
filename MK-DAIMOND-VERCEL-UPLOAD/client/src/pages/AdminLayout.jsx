import React from 'react';
import { NavLink, Outlet, Link } from 'react-router-dom';
import {
  ShieldCheck,
  LayoutDashboard,
  Gem,
  Users,
  ClipboardList,
  BarChart3,
  IndianRupee,
  Settings,
  LogOut,
  ExternalLink,
} from 'lucide-react';

export default function AdminLayout({ user, companyName = 'MK Diamond', onLogout }) {
  const navItems = [
    { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/admin/diamonds', label: 'Diamond Packets', icon: Gem },
    { to: '/admin/karigars', label: 'Karigar Master', icon: Users },
    { to: '/admin/transactions', label: 'Issue / Jama Ledger', icon: ClipboardList },
    { to: '/admin/vepari-billing', label: 'Vepari Billing', icon: IndianRupee },
    { to: '/admin/reports', label: 'Reports', icon: BarChart3 },
    { to: '/admin/settings', label: 'Users & Settings', icon: Settings },
  ];

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 11, padding: '0 6px' }}>
          <div className="brand-mark admin" style={{ width: 38, height: 38 }}>
            <ShieldCheck size={20} />
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 15, color: '#fff', lineHeight: 1.2 }}>
              {companyName}
            </div>
            <div style={{ fontSize: 11, color: '#fbbf24', fontWeight: 600, letterSpacing: '0.04em' }}>
              ADMIN PANEL
            </div>
          </div>
        </div>

        <nav className="admin-nav">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `admin-nav-link ${isActive ? 'active' : ''}`}
              >
                <Icon size={17} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div style={{ borderTop: '1px solid var(--navy-border)', paddingTop: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <Link to="/" className="admin-nav-link" style={{ fontSize: 12.5 }}>
            <ExternalLink size={15} />
            <span>Open Staff Scanner Portal</span>
          </Link>
          <div style={{ padding: '6px 12px', fontSize: 12, color: '#94a3b8' }}>
            Signed in as <strong style={{ color: '#f8fafc' }}>{user?.name}</strong>
          </div>
          <button
            className="btn btn-sm"
            onClick={onLogout}
            style={{ background: 'rgba(239, 68, 68, 0.16)', color: '#fca5a5', borderColor: 'rgba(239, 68, 68, 0.3)' }}
          >
            <LogOut size={14} />
            Admin Logout
          </button>
        </div>
      </aside>

      <div className="admin-content">
        <Outlet />
      </div>
    </div>
  );
}
