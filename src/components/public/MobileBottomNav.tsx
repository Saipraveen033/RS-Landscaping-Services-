import React, { useRef } from 'react';
import {
  MotionValue,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
} from 'framer-motion';
import { Home, Briefcase, ShoppingBag, MapPin, ShoppingCart } from 'lucide-react';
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

interface DockItemProps {
  mouseX: MotionValue<number>;
  isActive: boolean;
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}

function DockNavItem({ mouseX, isActive, label, onClick, children }: DockItemProps) {
  const ref = useRef<HTMLButtonElement>(null);

  const distance = useTransform(mouseX, (val) => {
    const bounds = ref.current?.getBoundingClientRect();
    if (!bounds || !Number.isFinite(val)) return 999;
    return val - (bounds.x + bounds.width / 2);
  });

  // MacBook Dock magnification curve: center lifts & zooms smoothly, neighbors ripple outward
  const scaleRaw = useTransform(distance, [-110, -55, 0, 55, 110], [1, 1.18, 1.42, 1.18, 1]);
  const yRaw = useTransform(distance, [-110, -55, 0, 55, 110], [0, -4, -10, -4, 0]);

  const scale = useSpring(scaleRaw, { mass: 0.14, stiffness: 260, damping: 18 });
  const y = useSpring(yRaw, { mass: 0.14, stiffness: 260, damping: 18 });

  return (
    <motion.button
      ref={ref}
      type="button"
      onClick={onClick}
      whileTap={{ scale: 0.94 }}
      className={cn(
        'relative flex flex-col items-center justify-center gap-0.5 py-2 px-1 min-h-[54px] text-[10px] font-semibold transition-colors cursor-pointer z-10',
        isActive ? 'text-[#174D35]' : 'text-[#52665A] active:text-[#174D35]'
      )}
    >
      {isActive && (
        <motion.span
          layoutId="mobile-nav-pill"
          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
          className="absolute inset-0.5 rounded-[16px] bg-[#DDF2E2]/85 border border-white/80 -z-10"
        />
      )}
      <motion.div
        style={{ scale, y, transformOrigin: 'bottom center' }}
        className="flex flex-col items-center gap-0.5 will-change-transform"
      >
        {children}
        <span>{label}</span>
      </motion.div>
    </motion.button>
  );
}

export function MobileBottomNav({
  active,
  cartCount,
  onGoHome,
  onGoServices,
  onGoPlants,
  onGoSiteVisit,
  onOpenCart,
}: MobileBottomNavProps) {
  const mouseX = useMotionValue(Infinity);

  return (
    <nav
      className="md:hidden fixed bottom-0 inset-x-0 z-40 px-2.5 pb-[calc(env(safe-area-inset-bottom)+8px)] pt-3 pointer-events-none no-print"
      aria-label="Mobile quick navigation"
    >
      <div
        onMouseMove={(e) => mouseX.set(e.clientX)}
        onMouseLeave={() => mouseX.set(Infinity)}
        className={cn(
          'pointer-events-auto glass-panel-strong grid items-stretch max-w-lg mx-auto rounded-[22px] p-1 overflow-visible',
          onGoServices ? 'grid-cols-5' : 'grid-cols-4'
        )}
      >
        <DockNavItem mouseX={mouseX} isActive={active === 'home'} label="Home" onClick={onGoHome}>
          <Home className="w-5 h-5" />
        </DockNavItem>

        {onGoServices && (
          <DockNavItem mouseX={mouseX} isActive={active === 'services'} label="Services" onClick={onGoServices}>
            <Briefcase className="w-5 h-5" />
          </DockNavItem>
        )}

        <DockNavItem mouseX={mouseX} isActive={active === 'plants'} label="Plants" onClick={onGoPlants}>
          <ShoppingBag className="w-5 h-5" />
        </DockNavItem>

        <DockNavItem mouseX={mouseX} isActive={active === 'site-visit'} label="Site Visit" onClick={onGoSiteVisit}>
          <MapPin className="w-5 h-5" />
        </DockNavItem>

        <DockNavItem mouseX={mouseX} isActive={false} label="Cart" onClick={onOpenCart}>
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
        </DockNavItem>
      </div>
    </nav>
  );
}
