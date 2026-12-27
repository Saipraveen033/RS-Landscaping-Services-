import React from 'react';
import { Home, ShoppingBag, MapPin, ShoppingCart, Shield } from 'lucide-react';
import { cn } from '../../lib/utils';

interface MobileBottomNavProps {
  active: 'home' | 'plants' | 'site-visit';
  cartCount: number;
  onGoHome: () => void;
  onGoPlants: () => void;
  onGoSiteVisit: () => void;
  onOpenCart: () => void;
  onOpenAdmin: () => void;
}

export function MobileBottomNav({
  active,
  cartCount,
  onGoHome,
  onGoPlants,
  onGoSiteVisit,
  onOpenCart,
  onOpenAdmin,
}: MobileBottomNavProps) {
  const itemClass = (isActive: boolean) =>
    cn(
      'flex flex-col items-center justify-center gap-0.5 py-2 px-1 min-h-[54px] text-[10px] font-semibold transition cursor-pointer relative',
      isActive ? 'text-[#143A28]' : 'text-[#5A6B60] active:text-[#143A28]'
    );

  return (
    <nav
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#D8E2DB] shadow-[0_-6px_24px_rgba(12,34,24,0.08)] safe-bottom no-print"
      aria-label="Mobile quick navigation"
    >
      <div className="grid grid-cols-5 items-stretch max-w-lg mx-auto">
        <button type="button" onClick={onGoHome} className={itemClass(active === 'home')}>
          <Home className={cn('w-5 h-5', active === 'home' && 'fill-[#E7F0EA]')} />
          <span>Home</span>
        </button>

        <button type="button" onClick={onGoPlants} className={itemClass(active === 'plants')}>
          <ShoppingBag className={cn('w-5 h-5', active === 'plants' && 'fill-[#E7F0EA]')} />
          <span>Plants</span>
        </button>

        <button type="button" onClick={onGoSiteVisit} className={itemClass(active === 'site-visit')}>
          <MapPin className={cn('w-5 h-5', active === 'site-visit' && 'fill-[#E7F0EA]')} />
          <span>Site Visit</span>
        </button>

        <button type="button" onClick={onOpenCart} className={itemClass(false)}>
          <div className="relative">
            <ShoppingCart className="w-5 h-5" />
            {cartCount > 0 && (
              <span className="absolute -top-1.5 -right-2 min-w-[16px] h-[16px] rounded-full bg-[#143A28] text-white text-[9px] font-bold flex items-center justify-center px-1 tabular-nums">
                {cartCount > 99 ? '99+' : cartCount}
              </span>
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
