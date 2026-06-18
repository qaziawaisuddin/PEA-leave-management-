import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Header() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <header className="bg-pea-700 text-white">
      <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-3">
          {/* Logo placeholder — replace src with the real PEA logo (recommend a square PNG/SVG, min 200x200px) */}
          <div className="w-11 h-11 rounded-full bg-white/10 border border-white/30 flex items-center justify-center overflow-hidden">
            <img
              src="/pea-logo-placeholder.svg"
              alt="PEA Logo"
              className="w-full h-full object-contain"
              onError={(e) => {
                e.target.style.display = 'none';
              }}
            />
          </div>
          <div>
            <p className="font-display text-lg leading-tight">Pakistan Education Academy</p>
            <p className="text-xs text-white/70 tracking-wide">Teacher Leave Request Portal</p>
          </div>
        </Link>

        {user && (
          <nav className="flex items-center gap-5 text-sm">
            <Link to="/" className="hover:text-pea-gold transition-colors">
              Submit Leave
            </Link>
            <Link to="/regulations" className="hover:text-pea-gold transition-colors">
              Regulations
            </Link>
            {['hr', 'principal', 'administrator'].includes(user.role) && (
              <>
                <Link to="/approvals" className="hover:text-pea-gold transition-colors">
                  Approvals
                </Link>
                <Link to="/dashboard" className="hover:text-pea-gold transition-colors">
                  Dashboard
                </Link>
              </>
            )}
            <div className="flex items-center gap-3 pl-4 border-l border-white/20">
              <span className="text-white/80">{user.fullName}</span>
              <button
                onClick={() => {
                  logout();
                  navigate('/login');
                }}
                className="bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-md transition-colors"
              >
                Sign out
              </button>
            </div>
          </nav>
        )}
      </div>
    </header>
  );
}
