
import React from 'react';
import { User } from '../types';

interface HeaderProps {
  onAdminClick: () => void;
  onLogout: () => void;
  user: User | null;
}

export const Header: React.FC<HeaderProps> = ({ onAdminClick, user, onLogout }) => {
  const isGuest = user?.role === 'guest';

  return (
    <header className="w-full bg-white border-b border-gray-200 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 h-20 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-orange-500 rounded-xl flex items-center justify-center text-white font-bold text-xl shadow-lg shadow-orange-100">O</div>
          <div>
            <h1 className="text-xl font-bold text-blue-900 tracking-tight">ORASOFT</h1>
            <p className="text-[10px] text-orange-500 font-semibold tracking-widest uppercase">Training Institute</p>
          </div>
        </div>

        <div className="flex items-center space-x-4">
          {/* Restricted Admin for Guests */}
          {!isGuest && (
            <button 
              onClick={onAdminClick}
              className="flex items-center px-4 py-2 border-2 border-orange-500 text-orange-500 rounded-full text-sm font-bold hover:bg-orange-500 hover:text-white transition-all shadow-sm"
            >
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.121 17.804A13.937 13.937 0 0112 16c2.5 0 4.847.655 6.879 1.804M15 10a3 3 0 11-6 0 3 3 0 016 0zm6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              Admin
            </button>
          )}
          
          {user && (
            <div className="flex items-center space-x-4 border-l pl-4 border-gray-200">
              <div className="text-right hidden sm:block">
                <p className="text-sm font-black text-gray-700 leading-none">{user.name}</p>
                <p className="text-[9px] text-orange-500 font-black uppercase tracking-widest">{user.role}</p>
              </div>
              <button 
                onClick={onLogout}
                className="text-gray-400 hover:text-red-500 transition-colors p-2 bg-gray-50 rounded-xl"
                title="Logout"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
