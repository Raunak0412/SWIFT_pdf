import { NavLink } from 'react-router-dom';
import { Home, Camera, ArrowRightLeft, Folder, Grid } from 'lucide-react';
import { motion } from 'framer-motion';

export default function BottomNav() {
  const tabs = [
    { name: 'Home', path: '/', icon: Home },
    { name: 'Scan', path: '/scan', icon: Camera },
    { name: 'Convert', path: '/convert', icon: ArrowRightLeft },
    { name: 'Files', path: '/files', icon: Folder },
    { name: 'More', path: '/more', icon: Grid },
  ];

  return (
    <nav className="glass-panel mx-4 mb-4 rounded-2xl flex justify-between items-center px-2 py-2 overflow-hidden box-border">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        return (
          <NavLink
            key={tab.path}
            to={tab.path}
            className={({ isActive }) =>
              `relative flex flex-col items-center justify-center w-full rounded-xl py-2 transition-colors duration-200 ${
                isActive ? 'text-primary' : 'text-textSecondary hover:text-slate-700'
              }`
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.div
                    layoutId="bubble"
                    className="absolute inset-0 bg-blue-50 rounded-xl border border-blue-100"
                    transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                  />
                )}
                <div className="relative z-10 flex flex-col items-center">
                  <Icon className="w-5 h-5 mb-1" />
                  <span className="text-[10px] font-semibold tracking-wide">
                    {tab.name}
                  </span>
                </div>
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );
}
