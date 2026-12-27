import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ShoppingCart } from 'lucide-react';
import { cn, formatCurrency } from '../../lib/utils';

export const ISOMETRIC_ASSETS = {
  gardenScene: '/src/assets/images/isometric_garden_scene_1798392910117.jpg',
  deliveryTruck: '/src/assets/images/isometric_delivery_truck_1798392909300.jpg',
  plantPack: '/src/assets/images/isometric_plant_pack_1798392908522.jpg',
} as const;

export const GLASS_SPRING = {
  type: 'spring' as const,
  stiffness: 380,
  damping: 32,
  mass: 0.8,
};

export const GLASS_EASE = [0.16, 1, 0.3, 1] as const;

interface GlassTiltCardProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  maxTilt?: number;
}

/**
 * Interactive liquid glass card with subtle 3D perspective tilt and moving specular sheen
 * on desktop hover. Automatically skips tilt on touch screens to preserve 60fps scrolling.
 */
export function GlassTiltCard({
  children,
  className,
  onClick,
  maxTilt = 4,
}: GlassTiltCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });

  const canTilt =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(hover: hover) and (pointer: fine)').matches &&
    !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!canTilt || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * maxTilt * 2,
      ry: (px - 0.5) * maxTilt * 2,
      gx: px * 100,
      gy: py * 100,
      active: true,
    });
  };

  const handleMouseLeave = () => {
    if (!tilt.active) return;
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
  };

  return (
    <div
      ref={cardRef}
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={
        canTilt
          ? {
              transform: tilt.active
                ? `perspective(900px) rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg) translateY(-2px)`
                : 'perspective(900px) rotateX(0deg) rotateY(0deg) translateY(0px)',
              transition: tilt.active
                ? 'transform 120ms cubic-bezier(0.16, 1, 0.3, 1)'
                : 'transform 340ms cubic-bezier(0.16, 1, 0.3, 1)',
            }
          : undefined
      }
      className={cn('glass-card relative overflow-hidden group', className)}
    >
      {canTilt && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-[1]"
          style={{
            background: `radial-gradient(280px circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.42), transparent 65%)`,
          }}
        />
      )}
      <div className="relative z-[2] h-full flex flex-col">{children}</div>
    </div>
  );
}

interface AnimatedPriceProps {
  value: number;
  currencySymbol: string;
  className?: string;
}

export function AnimatedPrice({ value, currencySymbol, className }: AnimatedPriceProps) {
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.span
        key={Math.round(value * 100)}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.18, ease: GLASS_EASE }}
        className={cn('inline-block tabular-nums', className)}
      >
        {formatCurrency(value, currencySymbol)}
      </motion.span>
    </AnimatePresence>
  );
}

interface MorphAddButtonProps {
  disabled?: boolean;
  onAdd: () => void;
  label?: string;
  className?: string;
  iconOnly?: boolean;
}

export function MorphAddButton({
  disabled,
  onAdd,
  label = 'Add',
  className,
}: MorphAddButtonProps) {
  const [added, setAdded] = useState(false);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (disabled) return;
    onAdd();
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1100);
  };

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={handleClick}
      className={cn(
        'liquid-btn inline-flex items-center justify-center gap-1.5 rounded-xl font-semibold transition-all cursor-pointer disabled:opacity-45 whitespace-nowrap',
        added
          ? 'bg-[#258653] text-white border border-[#258653] shadow-[0_6px_18px_-4px_rgba(37,134,83,0.45)]'
          : 'border border-[#CFE0D4] bg-white/80 text-[#174D35] hover:bg-[#DDF2E2]/70',
        className
      )}
    >
      <AnimatePresence mode="wait" initial={false}>
        {added ? (
          <motion.span
            key="added"
            initial={{ opacity: 0, scale: 0.75 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.75 }}
            transition={{ duration: 0.16, ease: GLASS_EASE }}
            className="inline-flex items-center gap-1"
          >
            <Check className="w-3.5 h-3.5" />
            Added
          </motion.span>
        ) : (
          <motion.span
            key="idle"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.85 }}
            transition={{ duration: 0.16, ease: GLASS_EASE }}
            className="inline-flex items-center gap-1"
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            {label}
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}
