'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useStoreAuth } from '@/context/StoreAuthContext';
import { User, Package, MapPin, LogOut, Lock, Heart, ChevronRight, ShieldCheck, Sparkles, HelpCircle, Star, Ticket, RotateCcw, Bell, Wallet, Menu, X } from 'lucide-react';
import showToast from '@/lib/storeToast';

export default function UserDashboardLayout({ children, title, action }) {
  const { user, loading, logout } = useStoreAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  // Lock body scroll when mobile drawer is open
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
      const onKey = (e) => { if (e.key === 'Escape') setMobileMenuOpen(false); };
      window.addEventListener('keydown', onKey);
      return () => {
        document.body.style.overflow = '';
        window.removeEventListener('keydown', onKey);
      };
    } else {
      document.body.style.overflow = '';
    }
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login?redirect=' + encodeURIComponent(pathname));
    }
  }, [user, loading, router, pathname]);

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning,';
    if (hour < 17) return 'Good Afternoon,';
    return 'Good Evening,';
  };

  if (loading || !user) {
    return (
      <div className="storefront-body" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh', padding: '4rem' }}>
        <span className="auth-spinner auth-spinner-dark" style={{ width: 36, height: 36, borderWidth: 3 }} />
      </div>
    );
  }

  const navSections = [
    {
      title: 'Account Settings',
      items: [
        { label: 'My Profile', href: '/user', icon: User },
        { label: 'Notifications & Alerts', href: '/user/notifications', icon: Bell },
        { label: 'Security & Password', href: '/user/password', icon: Lock },
        { label: 'Saved Addresses', href: '/user/addresses', icon: MapPin },
      ]
    },
    {
      title: 'Orders & Shopping',
      items: [
        { label: 'My Orders', href: '/orders', icon: Package },
        { label: 'My Wishlist', href: '/user/wishlist', icon: Heart },
        { label: 'My Reviews & Ratings', href: '/user/reviews', icon: Star },
        { label: 'My Coupons & Offers', href: '/user/coupons', icon: Ticket },
        { label: 'Returns & Refunds', href: '/user/returns', icon: RotateCcw },
      ]
    }
  ];

  return (
    <div className="user-dashboard-wrapper storefront-body">
      <style>{`
        .udm-bar,
        .udm-backdrop,
        .udm-close {
          display: none;
        }
        @media (max-width: 768px) {
          .udm-bar {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 0.75rem;
            width: 100%;
            padding: 0.75rem 0.9rem;
            border-radius: 14px;
            background: var(--store-surface, #ffffff);
            border: 1px solid var(--store-border, #e2e8f0);
            box-shadow: 0 2px 10px rgba(15, 23, 42, 0.05);
          }
          .udm-menu-btn {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            padding: 0.45rem 0.9rem;
            border-radius: 999px;
            background: #0f172a;
            color: #ffffff;
            border: none;
            font-size: 0.8rem;
            font-weight: 700;
            cursor: pointer;
            flex-shrink: 0;
          }
          .udm-backdrop {
            display: block;
            position: fixed;
            inset: 0;
            background: rgba(15, 23, 42, 0.55);
            backdrop-filter: blur(2px);
            z-index: 9990;
          }
          .user-dashboard-sidebar {
            position: fixed !important;
            top: 0 !important;
            left: 0 !important;
            bottom: 0 !important;
            width: min(300px, 84vw) !important;
            max-width: 300px !important;
            height: 100dvh !important;
            max-height: 100dvh !important;
            display: flex !important;
            flex-direction: column !important;
            overflow-y: auto !important;
            overflow-x: hidden !important;
            padding: 0 !important;
            margin: 0 !important;
            border-radius: 0 !important;
            z-index: 9995 !important;
            transform: translateX(-105%) !important;
            transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1) !important;
            box-shadow: 0 20px 50px rgba(0, 0, 0, 0.35) !important;
            background: var(--store-surface, #ffffff) !important;
          }
          .user-dashboard-sidebar.open {
            transform: translateX(0) !important;
          }
          .user-dashboard-sidebar-header {
            position: relative !important;
            width: 100% !important;
            padding: 1.25rem 3rem 1.25rem 1.15rem !important;
            border-radius: 0 !important;
          }
          .udm-close {
            display: flex;
            position: absolute;
            top: 14px;
            right: 12px;
            width: 32px;
            height: 32px;
            border-radius: 50%;
            background: rgba(255, 255, 255, 0.14);
            border: 1px solid rgba(255, 255, 255, 0.22);
            color: #ffffff;
            align-items: center;
            justify-content: center;
            cursor: pointer;
          }
          .user-dashboard-nav-group {
            display: flex !important;
            flex-direction: column !important;
            align-items: stretch !important;
            width: 100% !important;
            padding: 0.9rem 0.85rem 1.5rem !important;
            margin: 0 !important;
            gap: 0.35rem !important;
            overflow: visible !important;
          }
          .user-dashboard-nav-group > div:not(.user-dashboard-help-badge) {
            display: flex !important;
            flex-direction: column !important;
            align-items: stretch !important;
            width: 100% !important;
            padding: 0 !important;
            margin: 0 !important;
            gap: 0.3rem !important;
          }
          .user-dashboard-nav-section-title,
          .user-dashboard-help-badge {
            display: flex !important;
            width: 100% !important;
            padding-left: 0.25rem !important;
            margin-left: 0 !important;
          }
          .user-dashboard-nav-item {
            width: 100% !important;
            margin: 0 !important;
            border-radius: 10px !important;
            padding: 0.65rem 0.85rem !important;
            font-size: 0.85rem !important;
            box-sizing: border-box !important;
          }
        }
      `}</style>
      <div className="user-dashboard-container">

        {/* Mobile Compact Bar + Drawer Toggle Button (hidden on desktop) */}
        <div className="udm-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0 }}>
            <div style={{
              width: '36px',
              height: '36px',
              borderRadius: '50%',
              background: '#0f172a',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '0.95rem',
              fontWeight: 800,
              flexShrink: 0,
              overflow: 'hidden',
            }}>
              {user?.profileImage ? (
                <img src={user.profileImage} alt={user.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                user?.name?.charAt(0).toUpperCase() || 'U'
              )}
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 600, lineHeight: 1.1 }}>Account</div>
              <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {user?.name || 'Customer'}
              </div>
            </div>
          </div>
          <button
            type="button"
            className="udm-menu-btn"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open account menu"
          >
            <Menu size={16} />
            <span>Menu</span>
          </button>
        </div>

        {/* Mobile Drawer Backdrop */}
        {mobileMenuOpen && (
          <div
            className="udm-backdrop"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}
        
        {/* Sticky Luxury Sidebar (Off-Canvas Drawer on Mobile) */}
        <aside className={`user-dashboard-sidebar ${mobileMenuOpen ? 'open' : ''}`}>
          
          {/* User Profile Studio Header */}
          <div className="user-dashboard-sidebar-header">
            <button
              type="button"
              className="udm-close"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close account menu"
            >
              <X size={18} />
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
              <div style={{ 
                width: '46px', 
                height: '46px', 
                borderRadius: '50%', 
                background: 'rgba(255,255,255,0.12)', 
                color: '#ffffff', 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center', 
                fontSize: '1.2rem', 
                fontWeight: '800', 
                flexShrink: 0, 
                overflow: 'hidden', 
                border: '2px solid rgba(255,255,255,0.25)', 
                boxShadow: '0 4px 12px rgba(0,0,0,0.25)' 
              }}>
                {user?.profileImage ? (
                  <img src={user.profileImage} alt={user.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  user?.name?.charAt(0).toUpperCase() || 'U'
                )}
              </div>
              <div style={{ overflow: 'hidden', minWidth: 0, flex: 1 }}>
                <span className="user-dashboard-greeting">{getGreeting()}</span>
                <h2 className="user-dashboard-name" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {user?.name || 'Customer'}
                </h2>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginTop: '3px' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '0.68rem', color: '#e2e8f0', background: 'rgba(255, 255, 255, 0.12)', padding: '2px 7px', borderRadius: '4px', fontWeight: 700 }}>
                    <ShieldCheck size={11} color="#ffffff" /> Verified Member
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Navigation Groups */}
          <div className="user-dashboard-nav-group">
            {navSections.map((section, idx) => (
              <div key={section.title} style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', marginTop: idx > 0 ? '0.4rem' : '0' }}>
                <span className="user-dashboard-nav-section-title">{section.title}</span>
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = pathname === item.href || (item.href === '/orders' && pathname.startsWith('/orders'));
                  return (
                    <Link 
                      key={item.href} 
                      href={item.href} 
                      onClick={() => setMobileMenuOpen(false)}
                      className={`user-dashboard-nav-item ${isActive ? 'active' : ''}`}
                    >
                      <Icon size={16} />
                      <span style={{ flex: 1 }}>{item.label}</span>
                      {isActive && <ChevronRight size={14} style={{ opacity: 0.8 }} />}
                    </Link>
                  );
                })}
              </div>
            ))}
            
            {/* Logout Action */}
            <button 
              onClick={() => { logout(); showToast.success('Signed out successfully'); router.push('/'); }} 
              className="user-dashboard-nav-item logout"
            >
              <LogOut size={16} />
              <span>Logout</span>
            </button>

            {/* Quick Support Badge */}
            <div className="user-dashboard-help-badge">
              <HelpCircle size={15} color="#64748b" style={{ flexShrink: 0 }} />
              <div className="user-dashboard-help-text">
                Need assistance? <Link href="/contact" className="user-dashboard-help-link">24/7 Support</Link>
              </div>
            </div>

          </div>
        </aside>

        {/* Main Content */}
        <main className="user-dashboard-content">
          {action && <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1.25rem' }}>{action}</div>}
          {children}
        </main>
        
      </div>
    </div>
  );
}
