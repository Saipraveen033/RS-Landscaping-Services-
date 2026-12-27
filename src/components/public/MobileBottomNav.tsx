import React from 'react';
import { motion } from 'framer-motion';
import { Home, Briefcase, ShoppingBag, MapPin, ShoppingCart, Shield } from 'lucide-react';
import { cn } from '../../lib/utils';

interface MobileBottomNavProps {
  active: 'home' | 'services' | 'plants' | 'site-visit';
  cartCount: number;
  onGoHome: () => void;
  onGoServices?: () => void;
  onGoPlants: () => void;
  onGoSiteVisit: () => void;
  onOpenCart: () => void;
  onOpenAdmin: () => void;
}

export function MobileBottomNav({
  active,
  cartCount,
  onGoHome,
  onGoServices,
  onGoPlants,
  onGoSiteVisit,
  onOpenCart,
  onOpenAdmin,
}: MobileBottomNavProps) {
  const itemClass = (isActive: boolean) =>
    cn(
      'relative flex flex-col items-center justify-center gap-0.5 py-2 px-1 min-h-[54px] text-[10px] font-semibold transition-colors cursor-pointer z-10',
      isActive ? 'text-[#174D35]' : 'text-[#52665A] active:text-[#174D35]'
    );

  return (
    <nav
      className="md:hidden fixed bottom-0 inset-x-0 z-40 px-2.5 pb-[calc(env(safe-area-inset-bottom)+8px)] pt-1 pointer-events-none no-print"
      aria-label="Mobile quick navigation"
    >
      <div className={cn('pointer-events-auto glass-panel-strong grid items-stretch max-w-lg mx-auto rounded-[22px] p-1', onGoServices ? 'grid-cols-6' : 'grid-cols-5')}>
        <button type="button" onClick={onGoHome} className={itemClass(active === 'home')}>
          {active === 'home' && (
            <motion.span
              layoutId="mobile-nav-pill"
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="absolute inset-0.5 rounded-[16px] bg-[#DDF2E2]/85 border border-white/80 -z-10"
            />
          )}
          <Home className="w-5 h-5" />
          <span>Home</span>
        </button>

        {onGoServices && (
          <button type="button" onClick={onGoServices} className={itemClass(active === 'services')}>
            {active === 'services' && (
              <motion.span
                layoutId="mobile-nav-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0.5 rounded-[16px] bg-[#DDF2E2]/85 border border-white/80 -z-10"
              />
            )}
            <Briefcase className="w-5 h-5" />
            <span>Services</span>
          </button>
        )}

        <button type="button" onClick={onGoPlants} className={itemClass(active === 'plants')}>
          {active === 'plants' && (
            <motion.span
              layoutId="mobile-nav-pill"
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="absolute inset-0.5 rounded-[16px] bg-[#DDF2E2]/85 border border-white/80 -z-10"
            />
          )}
          <ShoppingBag className="w-5 h-5" />
          <span>Plants</span>
        </button>

        <button type="button" onClick={onGoSiteVisit} className={itemClass(active === 'site-visit')}>
          {active === 'site-visit' && (
            <motion.span
              layoutId="mobile-nav-pill"
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="absolute inset-0.5 rounded-[16px] bg-[#DDF2E2]/85 border border-white/80 -z-10"
            />
          )}
          <MapPin className="w-5 h-5" />
          <span>Site Visit</span>
        </button>

        <button type="button" onClick={onOpenCart} className={itemClass(false)}>
          <div className="relative">
            <ShoppingCart className="w-5 h-5" />
            {cartCount > 0 && (
              <motion.span
                key={cartCount}
                initial={{ scale: 0.6 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 500, damping: 22 }}
                className="absolute -top-1.5 -right-2 min-w-[16px] h-[16px] rounded-full bg-[#174D35] text-white text-[9px] font-bold flex items-center justify-center px-1 tabular-nums shadow-sm"
              >
                {cartCount > 99 ? '99+' : cartCount}
              </motion.span>
            )}
          </div>
          <span>Cart</span>
        </button>

        <button type="button" onClick={onOpenAdmin} className={itemClass(false)}>
          <Shield className="w-5 h-5" />
          <span>CRM</span>
        </button>
      </div>
    </nav>
  );
}
