import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ReceiptOrderData } from '../../lib/receiptDocument';
import { ThermalReceipt3D } from './ThermalReceipt3D';
import { OrderFulfillmentSequence3D } from './OrderFulfillmentSequence3D';

interface CombinedOrderSequence3DProps {
  data: ReceiptOrderData;
  onClose: () => void;
}

export function CombinedOrderSequence3D({ data, onClose }: CombinedOrderSequence3DProps) {
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  // Phase 1: 'receipt' (3D thermal bill printing, ~3.6s)
  // Phase 2: 'fulfillment' (plant packing -> truck loading -> departure -> confirmed, ~7.8s)
  const [phase, setPhase] = useState<'receipt' | 'fulfillment'>(
    prefersReducedMotion ? 'fulfillment' : 'receipt'
  );
  const [skipToConfirmed, setSkipToConfirmed] = useState(prefersReducedMotion);
  const [runKey, setRunKey] = useState(0);

  const handleReplayFull = () => {
    setSkipToConfirmed(false);
    setRunKey((k) => k + 1);
    setPhase('receipt');
  };

  const handleSkipAll = () => {
    setSkipToConfirmed(true);
    setPhase('fulfillment');
  };

  return (
    <div className="fixed inset-0 z-[75] bg-[#F5F8F4]">
      <AnimatePresence>
        {phase === 'receipt' ? (
          <motion.div
            key={`receipt-${runKey}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="fixed inset-0 z-[75]"
          >
            <ThermalReceipt3D
              data={data}
              titleLabel="Printing Order Bill"
              onClose={onClose}
              sequenceMode
              sequenceDurationSec={3.6}
              onSequenceComplete={() => setPhase('fulfillment')}
              onSkipSequence={handleSkipAll}
            />
          </motion.div>
        ) : (
          <motion.div
            key={`fulfillment-${runKey}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="fixed inset-0 z-[76]"
          >
            <OrderFulfillmentSequence3D
              data={data}
              startAtEnd={skipToConfirmed}
              onReplayFull={handleReplayFull}
              onClose={onClose}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
