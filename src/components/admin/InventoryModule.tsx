import React, { useMemo, useState } from 'react';
import { Loader2, Plus, X } from 'lucide-react';
import { Plant, Product, PurchaseRecord } from '../../types/crm';
import { adjustInventoryStock, recordPurchaseAndRestock } from '../../lib/dataService';
import { cn, formatCurrency, formatShortDate, todayIsoDate } from '../../lib/utils';
import { useToast } from '../Toast';

interface InventoryModuleProps {
  plants: Plant[];
  products: Product[];
  purchaseRecords: PurchaseRecord[];
  currencySymbol: string;
  onRefresh: () => Promise<void>;
}

type StockRow = {
  itemType: 'Plant' | 'Product';
  id: string;
  name: string;
  category: string;
  stockQuantity: number;
  price: number;
};

export function InventoryModule({
  plants,
  products,
  purchaseRecords,
  currencySymbol,
  onRefresh,
}: InventoryModuleProps) {
  const { notify } = useToast();
  const [filter, setFilter] = useState<'all' | 'low' | 'out'>('all');
  const [restockItem, setRestockItem] = useState<StockRow | null>(null);
  const [supplier, setSupplier] = useState('');
  const [qty, setQty] = useState(10);
  const [unitCost, setUnitCost] = useState(0);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const rows = useMemo<StockRow[]>(() => {
    const pRows: StockRow[] = plants.map((p) => ({
      itemType: 'Plant',
      id: p.id,
      name: p.name,
      category: p.category,
      stockQuantity: p.stockQuantity,
      price: p.discountPrice > 0 && p.discountPrice < p.regularPrice ? p.discountPrice : p.regularPrice,
    }));
    const prRows: StockRow[] = products.map((p) => ({
      itemType: 'Product',
      id: p.id,
      name: p.name,
      category: p.category,
      stockQuantity: p.stockQuantity,
      price: p.discountPrice > 0 && p.discountPrice < p.regularPrice ? p.discountPrice : p.regularPrice,
    }));
    const combined = [...pRows, ...prRows];
    if (filter === 'low') return combined.filter((r) => r.stockQuantity > 0 && r.stockQuantity <= 10);
    if (filter === 'out') return combined.filter((r) => r.stockQuantity === 0);
    return combined;
  }, [plants, products, filter]);

  const handleQuickAdjust = async (row: StockRow, delta: number) => {
    try {
      await adjustInventoryStock(row.itemType, row.id, row.name, Math.max(0, row.stockQuantity + delta));
      notify(`Updated stock for ${row.name}.`, 'success');
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Stock update failed.', 'error');
    }
  };

  const handleRestock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restockItem) return;
    setSaving(true);
    try {
      await recordPurchaseAndRestock({
        itemType: restockItem.itemType,
        itemId: restockItem.id,
        itemName: restockItem.name,
        currentStock: restockItem.stockQuantity,
        supplier,
        quantity: Number(qty) || 1,
        unitCost: Number(unitCost) || 0,
        purchaseDate: todayIsoDate(),
        notes,
      });
      notify(`Restocked +${qty} units of ${restockItem.name}.`, 'success');
      await onRefresh();
      setRestockItem(null);
      setSupplier('');
      setNotes('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to record purchase.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl text-[#142019]">Inventory Management</h2>
          <p className="text-sm text-[#5A6B60]">
            Monitor nursery plant stock, low-stock alerts, product quantities, and purchase records.
          </p>
        </div>

        <div className="flex gap-1 bg-white border border-[#D8E2DB] rounded-lg p-1 self-start">
          {[
            { id: 'all', label: 'All Stock' },
            { id: 'low', label: 'Low Stock (≤10)' },
            { id: 'out', label: 'Out of Stock' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id as 'all' | 'low' | 'out')}
              className={cn(
                'px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap',
                filter === tab.id ? 'bg-[#143A28] text-white' : 'text-[#45564C] hover:text-[#142019]'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Stock Table */}
      <div className="bg-white border border-[#D8E2DB] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F2F7F3] text-xs font-medium text-[#45564C] border-b border-[#D8E2DB]">
              <tr>
                <th className="px-4 py-3">Item</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3 text-right">Stock</th>
                <th className="px-4 py-3">Health</th>
                <th className="px-4 py-3 text-right">Adjust / Restock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7F0EA]">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-[#5A6B60]">
                    No inventory items match this filter.
                  </td>
                </tr>
              ) : (
                rows.map((row) => {
                  const health =
                    row.stockQuantity === 0 ? 'Out of Stock' : row.stockQuantity <= 10 ? 'Low Stock' : 'Healthy';
                  return (
                    <tr key={`${row.itemType}-${row.id}`} className="hover:bg-[#F8FAF8]">
                      <td className="px-4 py-3 font-medium text-[#142019]">{row.name}</td>
                      <td className="px-4 py-3 text-xs text-[#5A6B60]">{row.itemType}</td>
                      <td className="px-4 py-3 text-xs text-[#5A6B60]">{row.category}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-medium">{row.stockQuantity}</td>
                      <td className="px-4 py-3 text-xs">
                        <span
                          className={cn(
                            'font-medium',
                            health === 'Healthy' && 'text-[#1B4D36]',
                            health === 'Low Stock' && 'text-amber-700',
                            health === 'Out of Stock' && 'text-red-700'
                          )}
                        >
                          {health}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                        <button
                          type="button"
                          onClick={() => void handleQuickAdjust(row, -1)}
                          className="px-2 py-1 text-xs rounded border border-[#D8E2DB] hover:bg-[#F2F7F3] cursor-pointer"
                        >
                          -1
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleQuickAdjust(row, 1)}
                          className="px-2 py-1 text-xs rounded border border-[#D8E2DB] hover:bg-[#F2F7F3] cursor-pointer"
                        >
                          +1
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRestockItem(row);
                            setUnitCost(Math.round(row.price * 0.6));
                            setQty(10);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded bg-[#143A28] text-white hover:bg-[#1B4D36] cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          Purchase
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Purchase Records */}
      <div className="bg-white border border-[#D8E2DB] rounded-xl p-6 space-y-4">
        <h3 className="text-sm font-semibold text-[#142019]">Purchase Records Log</h3>
        {purchaseRecords.length === 0 ? (
          <p className="text-xs text-[#5A6B60] py-4">Use “Purchase” above to record supplier restocks.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="border-b border-[#D8E2DB] text-[#5A6B60]">
                <tr>
                  <th className="py-2">Date</th>
                  <th className="py-2">Item</th>
                  <th className="py-2">Supplier</th>
                  <th className="py-2 text-right">Qty</th>
                  <th className="py-2 text-right">Total Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7F0EA]">
                {purchaseRecords.map((rec) => (
                  <tr key={rec.id}>
                    <td className="py-2.5 tabular-nums text-[#5A6B60]">{formatShortDate(rec.purchaseDate)}</td>
                    <td className="py-2.5 font-medium text-[#142019]">{rec.itemName}</td>
                    <td className="py-2.5 text-[#5A6B60]">{rec.supplier || '—'}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums">+{rec.quantity}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums">{formatCurrency(rec.totalCost, currencySymbol)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Restock Modal */}
      {restockItem && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-xl p-6 space-y-4">
            <div className="flex justify-between items-center border-b border-[#D8E2DB] pb-3">
              <h3 className="font-display text-xl">Restock {restockItem.name}</h3>
              <button type="button" onClick={() => setRestockItem(null)} className="p-1.5 rounded hover:bg-[#F2F7F3] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleRestock} className="space-y-4">
              <label className="block space-y-1">
                <span className="text-xs font-medium">Supplier / Nursery Name</span>
                <input required value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder="e.g. Kadiyam Wholesale Growers" className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium">Quantity Added</span>
                  <input required type="number" min={1} value={qty} onChange={(e) => setQty(Number(e.target.value))} className="w-full px-3 py-2 text-sm font-mono border border-[#D8E2DB] rounded-lg" />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium">Unit Cost ({currencySymbol})</span>
                  <input required type="number" min={0} value={unitCost} onChange={(e) => setUnitCost(Number(e.target.value))} className="w-full px-3 py-2 text-sm font-mono border border-[#D8E2DB] rounded-lg" />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="text-xs font-medium">Notes</span>
                <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Invoice # or batch details" className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
              </label>
              <button type="submit" disabled={saving} className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#143A28] text-white text-sm font-medium cursor-pointer">
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                Save Purchase & Update Stock
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
