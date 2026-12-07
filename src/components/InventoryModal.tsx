import React, { useState } from 'react';
import { Hammer, Package, Save, Upload, X } from 'lucide-react';
import { CRAFTING_RECIPES } from '../data/gameBalanceConfig';
import {
  ITEM_CATALOG,
  InventoryState,
  SlotRef,
  canCraftRecipe,
  countItem,
  craftRecipe,
  getRarityColor,
  swapOrMergeSlots,
} from '../game/inventorySystem';

interface InventoryModalProps {
  inventory: InventoryState;
  craftCostMult: number;
  onInventoryChanged: () => void;
  onSaveWorld: () => void;
  onLoadWorld: () => void;
  onTriggerLootDrop: () => void;
  onClose: () => void;
}

export const InventoryModal: React.FC<InventoryModalProps> = ({
  inventory,
  craftCostMult,
  onInventoryChanged,
  onSaveWorld,
  onLoadWorld,
  onTriggerLootDrop,
  onClose,
}) => {
  const [selectedSlot, setSelectedSlot] = useState<SlotRef | null>(null);
  const [craftFilter, setCraftFilter] = useState<'all' | 'trap' | 'ammo' | 'building' | 'medical'>('all');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const handleSlotClick = (ref: SlotRef) => {
    if (!selectedSlot) {
      const arr = ref.area === 'hotbar' ? inventory.hotbar : inventory.grid;
      if (!arr[ref.index]) return;
      setSelectedSlot(ref);
      return;
    }
    swapOrMergeSlots(inventory, selectedSlot, ref);
    setSelectedSlot(null);
    onInventoryChanged();
  };

  const handleCraft = (recipeId: string) => {
    const res = craftRecipe(inventory, recipeId, craftCostMult);
    if (res.crafted && res.recipe) {
      setStatusMsg(`Crafted ${res.recipe.name}`);
      onInventoryChanged();
    } else {
      setStatusMsg('Insufficient materials for recipe.');
    }
  };

  const filteredRecipes = CRAFTING_RECIPES.filter(
    (r) => craftFilter === 'all' || r.category === craftFilter,
  );

  return (
    <div className="fixed inset-0 z-40 bg-[#070a10]/90 flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-5xl max-h-[90vh] bg-[#101622] border border-slate-700 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#0b1019] border-b border-slate-700/80">
          <div className="flex items-center gap-2.5">
            <Package className="w-5 h-5 text-amber-400" />
            <h2 className="text-base sm:text-lg font-black uppercase tracking-wider text-white">
              Tactical Inventory & Killbox Workbench
            </h2>
            <span className="text-xs font-bold text-slate-400 tabular-nums">
              ({inventory.grid.length} Grid + 8 Hotbar)
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onSaveWorld}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold uppercase text-emerald-300 flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" /> Save Delta
            </button>
            <button
              type="button"
              onClick={onLoadWorld}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold uppercase text-sky-300 flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" /> Restore
            </button>
            <button
              type="button"
              aria-label="Close Inventory"
              onClick={onClose}
              className="p-1.5 bg-slate-800 hover:bg-red-600 text-slate-200 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 p-4 sm:p-5 overflow-y-auto">
          {/* Left 7 cols: Hotbar + 24/32 Grid */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            <div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs font-bold uppercase tracking-widest text-amber-400">
                  Active Hotbar (Click slot then target slot to Swap / Merge)
                </span>
                <button
                  type="button"
                  onClick={onTriggerLootDrop}
                  className="text-[11px] font-bold uppercase px-2.5 py-1 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-amber-300 cursor-pointer"
                >
                  Trigger Peak Horde + Loot
                </button>
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                {inventory.hotbar.map((slot, idx) => {
                  const def = slot ? ITEM_CATALOG[slot.itemId] : null;
                  const isSel = selectedSlot?.area === 'hotbar' && selectedSlot.index === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSlotClick({ area: 'hotbar', index: idx })}
                      className="relative h-16 p-1.5 flex flex-col items-center justify-center text-center cursor-pointer"
                      style={{
                        backgroundColor: isSel ? '#293548' : '#0b1019',
                        border: isSel
                          ? '2px solid #f59e0b'
                          : `1px solid ${slot?.rarity ? getRarityColor(slot.rarity) : '#334155'}`,
                      }}
                    >
                      <span className="absolute top-0.5 left-1 text-[9px] text-slate-500 font-bold">
                        {idx + 1}
                      </span>
                      {def ? (
                        <>
                          <div
                            className="w-3.5 h-3.5 rounded-xs mb-1"
                            style={{ backgroundColor: def.accentColor }}
                          />
                          <span className="text-[10px] font-bold text-slate-100 leading-tight truncate w-full">
                            {def.shortName}
                          </span>
                          <span className="text-[9px] font-black text-amber-300 tabular-nums">
                            {def.category === 'firearm' ? `${slot?.ammoInMag ?? 0} rds` : `x${slot?.qty}`}
                          </span>
                        </>
                      ) : (
                        <span className="text-[9px] text-slate-600 uppercase">Empty</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-2">
                Backpack Grid ({inventory.grid.length} Slots)
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
                {inventory.grid.map((slot, idx) => {
                  const def = slot ? ITEM_CATALOG[slot.itemId] : null;
                  const isSel = selectedSlot?.area === 'grid' && selectedSlot.index === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSlotClick({ area: 'grid', index: idx })}
                      className="relative h-16 p-1.5 flex flex-col items-center justify-center text-center cursor-pointer"
                      style={{
                        backgroundColor: isSel ? '#293548' : '#0d131f',
                        border: isSel
                          ? '2px solid #f59e0b'
                          : `1px solid ${slot?.rarity ? getRarityColor(slot.rarity) : '#1e293b'}`,
                      }}
                    >
                      {def ? (
                        <>
                          <div
                            className="w-3.5 h-3.5 rounded-xs mb-1"
                            style={{ backgroundColor: def.accentColor }}
                          />
                          <span className="text-[10px] font-bold text-slate-100 leading-tight truncate w-full">
                            {def.shortName}
                          </span>
                          <span className="text-[9px] font-black text-slate-300 tabular-nums">
                            {slot?.rarity ? slot.rarity : `x${slot?.qty}`}
                          </span>
                        </>
                      ) : (
                        <span className="text-[9px] text-slate-700">—</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right 5 cols: Crafting Station (Ammo, Med-Stim, Reinforced Concrete, All 8 Traps) */}
          <div className="lg:col-span-5 flex flex-col gap-3 bg-[#0b1019] border border-slate-800 p-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-black uppercase tracking-wider text-amber-400">
                <Hammer className="w-4 h-4" />
                <span>Fabrication & Traps</span>
              </div>
              {craftCostMult < 1 && (
                <span className="text-[10px] font-black uppercase px-2 py-0.5 bg-emerald-500/20 text-emerald-300">
                  -25% Cost
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(['all', 'trap', 'building', 'ammo', 'medical'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCraftFilter(cat)}
                  className={`px-2.5 py-1 text-[11px] font-bold uppercase cursor-pointer ${
                    craftFilter === cat
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {statusMsg && (
              <div className="px-2.5 py-1.5 bg-amber-500/15 border border-amber-500/40 text-xs font-semibold text-amber-200">
                {statusMsg}
              </div>
            )}

            <div className="flex flex-col gap-2 max-h-[380px] overflow-y-auto pr-1">
              {filteredRecipes.map((r) => {
                const craftable = canCraftRecipe(inventory, r, craftCostMult);
                return (
                  <div
                    key={r.id}
                    className="p-2.5 bg-[#121926] border border-slate-800 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-white truncate">{r.name}</div>
                      <div className="text-[11px] text-slate-400 leading-snug mt-0.5">
                        {r.description}
                      </div>
                      <div className="flex flex-wrap gap-2 mt-1.5 text-[10px] font-bold tabular-nums">
                        {r.ingredients.map((ing) => {
                          const need = Math.max(1, Math.round(ing.qty * craftCostMult));
                          const have = countItem(inventory, ing.itemId);
                          const ok = have >= need;
                          return (
                            <span
                              key={ing.itemId}
                              className={ok ? 'text-emerald-400' : 'text-red-400'}
                            >
                              {ITEM_CATALOG[ing.itemId]?.shortName ?? ing.itemId} {have}/{need}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!craftable}
                      onClick={() => handleCraft(r.id)}
                      className={`px-3 py-2 text-xs font-black uppercase shrink-0 ${
                        craftable
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      Craft
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
