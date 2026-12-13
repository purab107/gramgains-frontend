'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  FoodItem, 
  SavedMeal, 
  MealLogItem,
  ApiService 
} from '@/services/api';
import { 
  Sheet, 
  SheetContent, 
  SheetHeader, 
  SheetTitle, 
  SheetDescription 
} from '@/components/ui/sheet';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { 
  Search, 
  Plus, 
  Minus,
  X, 
  Loader2, 
  Utensils, 
  Sunrise, 
  Sun, 
  Sunset, 
  Moon, 
  ChevronDown, 
  ChevronLeft,
  ArrowLeft,
  Check,
  History,
  Bookmark,
  Sparkles,
  Scale
} from 'lucide-react';
import { MealTypeKey } from './MealSectionCard';
import { MACRO_COLORS } from '@/lib/constants';
import { getServingSubtitle, getPrimaryServingInfo } from '@/lib/food-utils';
import { QuantitySelector, ServingSelection, adaptFood } from '../meals/QuantitySelector';
import { createQuickAddPayload, formatPortionString, parseServingUnitLabel } from '@/lib/portion-calculator';

export interface AddFoodSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedDate: string;
  mealType: MealTypeKey;
  onMealTypeChange?: (mealType: MealTypeKey) => void;
  onFoodLogged?: () => void;
  onAddFoodClick?: (item: FoodItem | SavedMeal, type: 'food' | 'saved_meal') => void;
  editingLog?: MealLogItem | null;
}

type FilterTab = 'all' | 'history' | 'saved_meals';
type SheetView = 'search' | 'add_food';

const MEAL_DETAILS: Record<MealTypeKey, { label: string; sub: string; icon: React.ElementType; color: string; badgeClass: string }> = {
  BREAKFAST: {
    label: 'Breakfast',
    sub: 'Morning Fuel',
    icon: Sunrise,
    color: 'text-amber-500',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  LUNCH: {
    label: 'Lunch',
    sub: 'Afternoon Fuel',
    icon: Sun,
    color: 'text-orange-500',
    badgeClass: 'bg-orange-50 text-orange-700 border-orange-200',
  },
  SNACK: {
    label: 'Snacks',
    sub: 'Evening Energy',
    icon: Sunset,
    color: 'text-purple-500',
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
  },
  DINNER: {
    label: 'Dinner',
    sub: 'Night Meal',
    icon: Moon,
    color: 'text-indigo-500',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
};

const ALL_MEAL_KEYS: MealTypeKey[] = ['BREAKFAST', 'LUNCH', 'SNACK', 'DINNER'];

export function AddFoodSheet({
  open,
  onOpenChange,
  selectedDate,
  mealType,
  onMealTypeChange,
  onFoodLogged,
  onAddFoodClick,
  editingLog,
}: AddFoodSheetProps) {
  // Navigation State
  const [sheetView, setSheetView] = useState<SheetView>('search');
  const [currentMeal, setCurrentMeal] = useState<MealTypeKey>(mealType || 'BREAKFAST');
  const [mealPickerOpen, setMealPickerOpen] = useState(false);

  // Search State
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [historyFoods, setHistoryFoods] = useState<FoodItem[]>([]);
  const [savedMeals, setSavedMeals] = useState<SavedMeal[]>([]);
  const [loading, setLoading] = useState(false);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  // Cache: cacheKey -> { data, fetchedAt }
  const tabCacheRef = useRef<Record<string, { data: any[]; fetchedAt: number }>>({});
  // AbortController for cancelling stale in-flight requests
  const abortRef = useRef<AbortController | null>(null);
  // Track which tabs have been loaded at least once in this sheet session
  const loadedTabsRef = useRef<Set<string>>(new Set());
  const CACHE_TTL_MS = 60_000; // cache tab data for 60 seconds

  // Add Food Detail State
  const [selectedFood, setSelectedFood] = useState<FoodItem | null>(null);
  const [servingSelection, setServingSelection] = useState<ServingSelection | null>(null);
  const [isLogging, setIsLogging] = useState(false);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  // 1-Tap Quick Add & Undo Toast State
  const [quickAddLoadingId, setQuickAddLoadingId] = useState<string | null>(null);
  const [quickAddSuccessId, setQuickAddSuccessId] = useState<string | null>(null);
  const [undoToast, setUndoToast] = useState<{
    logId: string;
    foodName: string;
    servingLabel: string;
    mealLabel: string;
  } | null>(null);
  const undoTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Sync prop mealType
  useEffect(() => {
    if (mealType) {
      setCurrentMeal(mealType);
    }
  }, [mealType]);

  // Handle editingLog initialization
  useEffect(() => {
    if (open && editingLog) {
      setSelectedFood(editingLog.food);
      setCurrentMeal(editingLog.mealType);
      setSheetView('add_food');
      setMealPickerOpen(false);
      try {
        const { GuestStorageService } = require('@/lib/guest-session');
        GuestStorageService.cacheFood(editingLog.food);
      } catch {}
    }
  }, [open, editingLog]);

  // Resolve initial serving and quantity when editing a log
  const { initialServingId, initialQuantity } = useMemo(() => {
    if (!editingLog || !selectedFood) {
      return { initialServingId: undefined, initialQuantity: undefined };
    }

    const unit = (editingLog.displayUnit || editingLog.unitLabel || '').toLowerCase();
    const cleanUnit = parseServingUnitLabel(unit).unit.toLowerCase();
    const servings = selectedFood.servings || [];

    // 1. Try to find matching serving by unitLabel or normalized unit name
    const matchedServing = servings.find((s) => {
      const sUnit = (s.unitLabel || '').toLowerCase();
      return sUnit === unit || parseServingUnitLabel(sUnit).unit.toLowerCase() === cleanUnit;
    });

    // 2. If unit is grams / g, or matched serving is weight/g
    let servingId: string | undefined = undefined;
    if (unit === 'g' || unit === 'grams' || unit === 'gram') {
      const gServing = servings.find(
        (s) => (s.unitLabel || '').toLowerCase() === 'g' || (s.unitLabel || '').toLowerCase() === 'grams'
      );
      servingId = gServing ? gServing.id : `${selectedFood.id}-scale-grams`;
    } else if (matchedServing) {
      servingId = matchedServing.id;
    }

    // 3. Resolve initial quantity
    let qty: number | undefined = undefined;
    if (typeof editingLog.displayQuantity === 'number' && editingLog.displayQuantity > 0) {
      qty = editingLog.displayQuantity;
    } else if (unit === 'g' || unit === 'grams' || !unit) {
      qty = editingLog.weightGrams;
    } else if (matchedServing && matchedServing.weightGrams > 0 && editingLog.weightGrams > 0) {
      qty = Math.round((editingLog.weightGrams / matchedServing.weightGrams) * 10) / 10;
    } else if (
      selectedFood?.servingWeight &&
      selectedFood.servingWeight > 0 &&
      editingLog.weightGrams > 0 &&
      (selectedFood.servingUnit || '').toLowerCase() === cleanUnit
    ) {
      qty = Math.round((editingLog.weightGrams / selectedFood.servingWeight) * 10) / 10;
    } else if (typeof editingLog.servings === 'number' && editingLog.servings > 0) {
      qty = editingLog.servings;
    }

    return { initialServingId: servingId, initialQuantity: qty };
  }, [editingLog, selectedFood]);

  // Reset view when sheet opens or closes
  useEffect(() => {
    if (open) {
      setMealPickerOpen(false);
    } else {
      // Delay reset so exit animation is clean
      const timer = setTimeout(() => {
        setSheetView('search');
        setSelectedFood(null);
        setServingSelection(null);
        setSuccessToast(null);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [open]);

  const handleSelectMealType = (type: MealTypeKey) => {
    setCurrentMeal(type);
    setMealPickerOpen(false);
    if (onMealTypeChange) {
      onMealTypeChange(type);
    }
  };

  // Apply fetched data to the correct state bucket
  const applyData = (tab: FilterTab, trimmed: string, data: any[]) => {
    if (tab === 'all') {
      const sorted = trimmed
        ? (data as FoodItem[])
        : (data as FoodItem[]).sort((a, b) =>
            a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
          );
      setFoods(sorted);
    } else if (tab === 'history') {
      const filtered = (data as FoodItem[]).filter((item) =>
        !trimmed || item.name.toLowerCase().includes(trimmed.toLowerCase())
      );
      setHistoryFoods(filtered);
    } else if (tab === 'saved_meals') {
      const filtered = (data as SavedMeal[]).filter((item) =>
        !trimmed || item.name.toLowerCase().includes(trimmed.toLowerCase())
      );
      setSavedMeals(filtered);
    }
  };

  // Fetch raw data for a given tab (no filtering yet)
  const fetchRawTabData = async (tab: FilterTab, signal: AbortSignal): Promise<any[]> => {
    if (tab === 'all') {
      // 'all' tab is query-specific — no caching by tab alone, include query in cache key
      return [];
    } else if (tab === 'history') {
      return await ApiService.getRecentFoods();
    } else if (tab === 'saved_meals') {
      return await ApiService.getSavedMeals();
    }
    return [];
  };

  // Fetch foods for Search View with caching + AbortController
  const fetchData = async (searchQuery: string, tab: FilterTab) => {
    // Cancel any previous in-flight request
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const trimmed = searchQuery.trim();
    const now = Date.now();

    if (tab === 'all') {
      // 'all' tab includes search query in cache key
      const cacheKey = `all:${trimmed}`;
      const cached = tabCacheRef.current[cacheKey];

      // Serve from cache immediately if fresh
      if (cached && now - cached.fetchedAt < CACHE_TTL_MS) {
        applyData(tab, trimmed, cached.data);
        return;
      }

      // Show stale cache while refreshing
      if (cached) {
        applyData(tab, trimmed, cached.data);
      } else {
        setLoading(true);
      }

      try {
        const results = (await ApiService.searchFoods(trimmed)) || [];
        if (controller.signal.aborted) return;
        tabCacheRef.current[cacheKey] = { data: results, fetchedAt: Date.now() };
        applyData(tab, trimmed, results);
      } catch (err: any) {
        if (err?.name !== 'AbortError') console.error('Error loading foods:', err);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    } else {
      // history / saved_meals tabs — keyed by tab only, filtering by query done client-side
      const cacheKey = tab;
      const cached = tabCacheRef.current[cacheKey];

      // Serve from cache immediately if fresh — tab switch is instant
      if (cached && now - cached.fetchedAt < CACHE_TTL_MS) {
        applyData(tab, trimmed, cached.data);
        return;
      }

      // Show stale cache immediately while refreshing in background
      if (cached) {
        applyData(tab, trimmed, cached.data);
        // Refresh silently in background
        try {
          const fresh = await fetchRawTabData(tab, controller.signal);
          if (controller.signal.aborted) return;
          tabCacheRef.current[cacheKey] = { data: fresh, fetchedAt: Date.now() };
          applyData(tab, trimmed, fresh);
        } catch (err: any) {
          if (err?.name !== 'AbortError') console.error('Error refreshing tab:', err);
        }
        return;
      }

      // First visit to this tab — show loading spinner
      setLoading(true);
      try {
        const fresh = await fetchRawTabData(tab, controller.signal);
        if (controller.signal.aborted) return;
        tabCacheRef.current[cacheKey] = { data: fresh, fetchedAt: Date.now() };
        applyData(tab, trimmed, fresh);
      } catch (err: any) {
        if (err?.name !== 'AbortError') console.error('Error loading tab:', err);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
  };

  // Clear cache when the sheet closes so next open is always fresh
  useEffect(() => {
    if (!open) {
      tabCacheRef.current = {};
      loadedTabsRef.current = new Set();
      abortRef.current?.abort();
    }
  }, [open]);

  useEffect(() => {
    if (!open || sheetView !== 'search') return;

    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);

    debounceTimerRef.current = setTimeout(() => {
      fetchData(query, activeTab);
    }, query ? 250 : 0);

    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [query, activeTab, open, sheetView]);

  // Transition to Add Food view when clicking the plus button
  const handleFoodCardClick = (food: FoodItem) => {
    setSelectedFood(food);
    setServingSelection(null);
    // Cache this food in guest storage so logMeal can resolve macro data
    try {
      const { GuestStorageService } = require('@/lib/guest-session');
      GuestStorageService.cacheFood(food);
    } catch {}

    setMealPickerOpen(false);
    setSheetView('add_food');

    if (onAddFoodClick) {
      onAddFoodClick(food, 'food');
    }
  };

  // 1-Tap Quick Add directly logs 1 verified default portion into the active meal slot
  const handleFoodQuickAdd = async (e: React.MouseEvent, food: FoodItem) => {
    e.stopPropagation();
    try {
      setQuickAddLoadingId(food.id);
      const adapted = adaptFood(food);
      const payload = createQuickAddPayload(adapted, undefined, currentMeal);

      const logged = await ApiService.logMeal({
        date: selectedDate,
        mealType: currentMeal,
        foodId: payload.foodId,
        servings: payload.servings,
        customWeightGrams: payload.customWeightGrams,
        displayQuantity: payload.displayQuantity,
        displayUnit: payload.displayUnit,
        unitLabel: payload.unitLabel,
      });

      onFoodLogged?.();

      setQuickAddSuccessId(food.id);
      setTimeout(() => {
        setQuickAddSuccessId((prev) => (prev === food.id ? null : prev));
      }, 1500);

      const primaryInfo = getPrimaryServingInfo(food);
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
      setUndoToast({
        logId: logged.id,
        foodName: food.name,
        servingLabel: primaryInfo.servingLabel,
        mealLabel: MEAL_DETAILS[currentMeal]?.label || 'Meal',
      });

      undoTimerRef.current = setTimeout(() => {
        setUndoToast(null);
      }, 4000);
    } catch (err) {
      console.error('Failed to quick add food:', err);
      alert('Could not log food. Please try again.');
    } finally {
      setQuickAddLoadingId(null);
    }
  };

  const handleUndoQuickAdd = async () => {
    if (!undoToast) return;
    const { logId } = undoToast;
    setUndoToast(null);
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    try {
      await ApiService.deleteLog(logId);
      onFoodLogged?.();
    } catch (err) {
      console.error('Failed to undo meal log:', err);
    }
  };

  const handleSavedMealPlusClick = async (meal: SavedMeal) => {
    if (onAddFoodClick) {
      onAddFoodClick(meal, 'saved_meal');
    }
    // Direct log for saved meal
    try {
      setIsLogging(true);
      await ApiService.logSavedMealToTracker(meal.id, {
        date: selectedDate,
        mealType: currentMeal,
      });
      setSuccessToast(`Added ${meal.name} to ${MEAL_DETAILS[currentMeal].label}!`);
      setTimeout(() => {
        setSuccessToast(null);
      }, 1200);
      onFoodLogged?.();
    } catch (err) {
      console.error('Failed to log saved meal:', err);
      alert('Could not log saved meal. Please try again.');
    } finally {
      setIsLogging(false);
    }
  };

  // Real-time scientific macro calculations
  const calculated = useMemo(() => {
    if (!selectedFood) {
      return {
        calories: 0,
        carbs: 0,
        fat: 0,
        protein: 0,
        totalWeight: 0,
        carbsPercent: 0,
        fatPercent: 0,
        proteinPercent: 0,
      };
    }

    const totalWeight = servingSelection?.resolvedWeightGrams ?? (selectedFood.servingWeight || 100);

    // Scientific standard: Food table stores nutrition per 100g
    const multiplier = totalWeight / 100;

    const calories = Math.round(selectedFood.calories * multiplier);
    const carbs = Math.round((selectedFood.carbohydrates || 0) * multiplier * 10) / 10;
    const fat = Math.round((selectedFood.fat || 0) * multiplier * 10) / 10;
    const protein = Math.round((selectedFood.protein || 0) * multiplier * 10) / 10;

    // Caloric contribution: Carbs = 4 kcal/g, Fat = 9 kcal/g, Protein = 4 kcal/g
    const cCal = carbs * 4;
    const fCal = fat * 9;
    const pCal = protein * 4;
    const totCal = cCal + fCal + pCal;

    let carbsPercent = 0;
    let fatPercent = 0;
    let proteinPercent = 0;

    if (totCal > 0) {
      carbsPercent = Math.round((cCal / totCal) * 100);
      fatPercent = Math.round((fCal / totCal) * 100);
      proteinPercent = Math.max(0, 100 - carbsPercent - fatPercent);
    }

    return {
      calories,
      carbs,
      fat,
      protein,
      totalWeight,
      carbsPercent,
      fatPercent,
      proteinPercent,
    };
  }, [selectedFood, servingSelection]);

  // Log food submission
  const handleLogFood = async () => {
    if (!selectedFood) return;
    try {
      setIsLogging(true);
      const displayQuantity = servingSelection?.displayQuantity || 1;
      const displayUnit = servingSelection?.displayUnit || selectedFood.servingUnit || 'g';
      const weightGrams = servingSelection?.resolvedWeightGrams || calculated.totalWeight;

      if (editingLog) {
        await ApiService.updateLog(editingLog.id, {
          mealType: currentMeal,
          servings: 1,
          customWeightGrams: weightGrams > 0 ? weightGrams : undefined,
          displayQuantity,
          displayUnit,
          unitLabel: displayUnit,
        });

        setSuccessToast(`Updated ${selectedFood.name} in ${MEAL_DETAILS[currentMeal].label}!`);
      } else {
        await ApiService.logMeal({
          date: selectedDate,
          mealType: currentMeal,
          foodId: selectedFood.id,
          servings: 1,
          customWeightGrams: weightGrams > 0 ? weightGrams : undefined,
          displayQuantity,
          displayUnit,
          unitLabel: displayUnit,
        });

        setSuccessToast(`Added ${selectedFood.name} to ${MEAL_DETAILS[currentMeal].label}!`);
      }

      onFoodLogged?.();

      setTimeout(() => {
        setSuccessToast(null);
        if (editingLog) {
          onOpenChange(false);
        } else {
          setSheetView('search');
          setSelectedFood(null);
          setServingSelection(null);
        }
      }, 900);
    } catch (err) {
      console.error('Failed to log/update meal:', err);
      alert(editingLog ? 'Failed to update food item. Please try again.' : 'Failed to log food item. Please try again.');
    } finally {
      setIsLogging(false);
    }
  };

  const activeMealInfo = MEAL_DETAILS[currentMeal] || MEAL_DETAILS.BREAKFAST;
  const ActiveIcon = activeMealInfo.icon;

  // SVG Donut slice calculation
  const radius = 36;
  const circumference = 2 * Math.PI * radius; // ~226.19
  const carbsDash = (calculated.carbsPercent / 100) * circumference;
  const fatDash = (calculated.fatPercent / 100) * circumference;
  const proteinDash = (calculated.proteinPercent / 100) * circumference;
  const fatOffset = -carbsDash;
  const proteinOffset = -(carbsDash + fatDash);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full sm:w-[480px] sm:max-w-[480px] h-full flex flex-col p-0 bg-card text-card-foreground border-l border-border shadow-2xl z-50 overflow-hidden"
      >
        {sheetView === 'search' ? (
          /* ============================================================
             VIEW 1: SEARCH FOOD ITEMS
             ============================================================ */
          <>
            {/* Top Header: Meal Name with clickable option to change it */}
            <SheetHeader className="h-16 px-5 border-b border-border bg-card/95 shrink-0 flex flex-row items-center justify-between space-y-0 relative">
              <div className="flex items-center justify-between w-full pr-10">
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setMealPickerOpen((prev) => !prev)}
                    className="group flex items-center gap-2 px-2 py-1 -ml-1 rounded-xl hover:bg-muted/80 transition-all border border-transparent hover:border-border active:scale-98 text-left"
                    title="Click to switch meal"
                  >
                    <div className={`p-1.5 rounded-lg bg-card border border-border shadow-2xs ${activeMealInfo.color}`}>
                      <ActiveIcon className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <SheetTitle className="text-base sm:text-lg font-extrabold text-foreground tracking-tight leading-none group-hover:text-primary transition-colors">
                          {activeMealInfo.label}
                        </SheetTitle>
                        <ChevronDown className={`w-3.5 h-3.5 text-muted-foreground group-hover:text-primary transition-transform duration-200 ${mealPickerOpen ? 'rotate-180' : ''}`} />
                      </div>
                      <SheetDescription className="text-[11px] text-muted-foreground font-medium mt-0.5 leading-none">
                        Click to change meal
                      </SheetDescription>
                    </div>
                  </button>

                  {/* Meal Selector Dropdown Menu */}
                  {mealPickerOpen && (
                    <div className="absolute left-0 top-full mt-2 w-56 bg-popover text-popover-foreground rounded-2xl border border-border shadow-xl p-1.5 z-50 animate-in fade-in-0 zoom-in-95 duration-150">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground px-2 py-1">
                        Select Meal
                      </div>
                      <div className="space-y-1">
                        {ALL_MEAL_KEYS.map((key) => {
                          const item = MEAL_DETAILS[key];
                          const Icon = item.icon;
                          const isSelected = key === currentMeal;

                          return (
                            <button
                              key={key}
                              type="button"
                              onClick={() => handleSelectMealType(key)}
                              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                                isSelected
                                  ? 'bg-primary/10 text-primary border border-primary/20'
                                  : 'text-foreground hover:bg-muted hover:text-foreground'
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <Icon className={`w-4 h-4 ${item.color}`} />
                                <span>{item.label}</span>
                              </div>
                              {isSelected && <Check className="w-3.5 h-3.5 text-primary" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </SheetHeader>

            {/* Search Bar & Filters Section */}
            <div className="p-4 sm:p-5 pb-3 space-y-3 shrink-0 border-b border-border bg-card">
              {/* Simple Search Bar */}
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search food item by name..."
                  className="w-full pl-10 pr-10 py-2 bg-muted/40 border border-input rounded-xl text-xs sm:text-sm font-medium text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-inner"
                  autoFocus
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                    title="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Filter Options: All, History, Saved Meals */}
              <div className="flex items-center gap-2 text-xs">
                <Button
                  type="button"
                  variant={activeTab === 'all' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setActiveTab('all')}
                  className={`rounded-xl text-xs font-semibold h-8 px-3 transition-all ${
                    activeTab === 'all'
                      ? 'bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs'
                      : 'bg-card hover:bg-muted text-muted-foreground hover:text-foreground border-border'
                  }`}
                >
                  <Sparkles className="w-3 h-3 mr-1.5 text-amber-400" />
                  <span>All</span>
                </Button>

                <Button
                  type="button"
                  variant={activeTab === 'history' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setActiveTab('history')}
                  className={`rounded-xl text-xs font-semibold h-8 px-3 transition-all ${
                    activeTab === 'history'
                      ? 'bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs'
                      : 'bg-card hover:bg-muted text-muted-foreground hover:text-foreground border-border'
                  }`}
                >
                  <History className="w-3 h-3 mr-1.5 text-blue-400" />
                  <span>History</span>
                </Button>

                <Button
                  type="button"
                  variant={activeTab === 'saved_meals' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setActiveTab('saved_meals')}
                  className={`rounded-xl text-xs font-semibold h-8 px-3 transition-all ${
                    activeTab === 'saved_meals'
                      ? 'bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs'
                      : 'bg-card hover:bg-muted text-muted-foreground hover:text-foreground border-border'
                  }`}
                >
                  <Bookmark className="w-3 h-3 mr-1.5 text-emerald-400" />
                  <span>Saved Meals</span>
                </Button>
              </div>
            </div>

            {/* Food Items List Area */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-2 min-h-0 bg-background/50">
              {loading ? (
                <div className="flex flex-col items-center justify-center py-20 text-muted-foreground gap-2">
                  <Loader2 className="w-6 h-6 animate-spin text-primary" />
                  <span className="text-xs font-medium">Searching food items...</span>
                </div>
              ) : activeTab === 'saved_meals' ? (
                savedMeals.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-2 text-center">
                    <Bookmark className="w-8 h-8 text-muted-foreground/40 stroke-1" />
                    <p className="text-xs font-semibold text-foreground">No saved meals found</p>
                    <p className="text-[11px] text-muted-foreground max-w-xs">
                      {query ? `No saved meals match "${query}"` : 'You have not created any saved meals yet.'}
                    </p>
                  </div>
                ) : (
                  savedMeals.map((meal) => {
                    const totalWeight = meal.items?.reduce((acc, it) => acc + (it.weightGrams || 0), 0) || 0;
                    const cal = Math.round(meal.totalCalories);
                    const p = Math.round((meal.totalProtein || 0) * 10) / 10;
                    const c = Math.round((meal.totalCarbs || 0) * 10) / 10;
                    const f = Math.round((meal.totalFat || 0) * 10) / 10;

                    return (
                      <div
                        key={meal.id}
                        onClick={() => handleSavedMealPlusClick(meal)}
                        className="p-3 bg-card rounded-xl border border-border shadow-2xs hover:border-primary/50 hover:bg-muted/40 transition-all flex items-center justify-between gap-3 group cursor-pointer active:scale-[0.99]"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-xs sm:text-sm text-foreground truncate">
                              {meal.name}
                            </span>
                            <Badge variant="outline" className="text-[9px] px-1.5 py-0 border-primary/20 bg-primary/10 text-primary font-bold shrink-0">
                              Saved
                            </Badge>
                          </div>
                          <div className="text-[11px] text-muted-foreground font-medium mt-1">
                            <span>{cal} cal, </span>
                            <span className="font-semibold" style={{ color: MACRO_COLORS.protein }}>
                              {p} p
                            </span>
                            <span>, </span>
                            <span className="font-semibold" style={{ color: MACRO_COLORS.carbs }}>
                              {c} c
                            </span>
                            <span>, </span>
                            <span className="font-semibold" style={{ color: MACRO_COLORS.fat }}>
                              {f} f
                            </span>
                            <span>{totalWeight > 0 ? `, ${Math.round(totalWeight)} g` : ''}</span>
                          </div>
                        </div>

                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={() => handleSavedMealPlusClick(meal)}
                          disabled={isLogging}
                          className="h-8 w-8 rounded-lg border-border text-foreground hover:text-primary hover:bg-primary/10 hover:border-primary/30 shadow-2xs shrink-0 transition-all active:scale-95"
                          title="Add saved meal"
                        >
                          {isLogging ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-4 h-4" />}
                        </Button>
                      </div>
                    );
                  })
                )
              ) : (
                (() => {
                  const currentList = activeTab === 'history' ? historyFoods : foods;

                  if (currentList.length === 0) {
                    return (
                      <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-2 text-center">
                        <Utensils className="w-8 h-8 text-muted-foreground/40 stroke-1" />
                        <p className="text-xs font-semibold text-foreground">No food items found</p>
                        <p className="text-[11px] text-muted-foreground max-w-xs">
                          {activeTab === 'history'
                            ? 'No previously logged foods in history yet.'
                            : query
                            ? `No items match "${query}". Try searching by another name or ingredient.`
                            : 'No food items available in database.'}
                        </p>
                      </div>
                    );
                  }

                  return currentList.map((food) => {
                    const primaryInfo = getPrimaryServingInfo(food);
                    const isAdding = quickAddLoadingId === food.id;
                    const isAdded = quickAddSuccessId === food.id;

                    return (
                      <div
                        key={food.id}
                        onClick={() => handleFoodCardClick(food)}
                        className="p-3 bg-card rounded-xl border border-border shadow-2xs hover:border-primary/50 hover:bg-muted/40 transition-all flex items-center justify-between gap-3 group cursor-pointer active:scale-[0.99]"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-xs sm:text-sm text-foreground truncate group-hover:text-primary transition-colors">
                              {food.name}
                            </span>
                            {food.brand ? (
                              <Badge
                                variant="outline"
                                className="text-[10px] px-1.5 py-0 border-border/80 bg-muted/60 text-muted-foreground font-medium shrink-0 truncate max-w-[130px]"
                              >
                                {food.brand}
                              </Badge>
                            ) : null}
                            {food.layer === 2 ? (
                              <span className="text-[9px] px-1 py-0.2 rounded bg-amber-500/10 text-amber-500 border border-amber-500/20 font-medium shrink-0">
                                Recipe
                              </span>
                            ) : null}
                          </div>

                          <div className="text-[11px] text-muted-foreground font-medium mt-1 font-mono">
                            <span className="font-bold text-foreground">{primaryInfo.calories} <span className="text-[10px] font-normal text-muted-foreground">cal</span>, </span>
                            <span className="font-semibold" style={{ color: MACRO_COLORS.protein }}>
                              {primaryInfo.protein}p
                            </span>
                            <span>, </span>
                            <span className="font-semibold" style={{ color: MACRO_COLORS.carbs }}>
                              {primaryInfo.carbs}c
                            </span>
                            <span>, </span>
                            <span className="font-semibold" style={{ color: MACRO_COLORS.fat }}>
                              {primaryInfo.fat}f
                            </span>
                            <span className="text-muted-foreground font-sans">, {primaryInfo.displaySubtitle}</span>
                          </div>
                        </div>

                        <Button
                          type="button"
                          variant={isAdded ? "default" : "outline"}
                          size="icon"
                          disabled={isAdding}
                          onClick={(e) => handleFoodQuickAdd(e, food)}
                          className={`h-8 w-8 rounded-lg shadow-2xs shrink-0 transition-all active:scale-90 ${
                            isAdded
                              ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs scale-105'
                              : 'border-border text-foreground hover:text-primary hover:bg-primary/10 hover:border-primary/30'
                          }`}
                          title={isAdded ? "Added to meal!" : "Quick add to meal"}
                        >
                          {isAdding ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : isAdded ? (
                            <Check className="w-4 h-4" />
                          ) : (
                            <Plus className="w-4 h-4" />
                          )}
                        </Button>
                      </div>
                    );
                  });
                })()
              )}
            </div>

            {/* 1-Tap Quick Add Undo Toast */}
            {undoToast && (
              <div className="absolute bottom-4 left-4 right-4 z-50 bg-foreground text-background p-3 rounded-2xl shadow-xl flex items-center justify-between gap-3 text-xs animate-in fade-in slide-in-from-bottom-2 border border-border/20">
                <div className="flex items-center gap-2 min-w-0">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="truncate">
                    Added <strong>{undoToast.foodName}</strong> ({undoToast.servingLabel}) to {undoToast.mealLabel}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleUndoQuickAdd}
                  className="px-2.5 py-1 rounded-lg bg-background/20 hover:bg-background/30 text-background font-bold text-[11px] shrink-0 transition-colors uppercase tracking-wider"
                >
                  Undo
                </button>
              </div>
            )}
          </>
        ) : (
          /* ============================================================
             VIEW 2: ADD FOOD ITEM DETAILS VIEW
             ============================================================ */
          selectedFood && (
            <div className="h-full flex flex-col min-h-0">
              {/* Header with Back Arrow Button and "Add Food" Title */}
              <SheetHeader className="h-16 px-5 border-b border-border bg-card/95 shrink-0 flex flex-row items-center justify-between space-y-0 relative">
                <div className="flex items-center gap-2.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      if (editingLog) {
                        onOpenChange(false);
                      } else {
                        setSheetView('search');
                      }
                    }}
                    className="h-8 w-8 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted transition-colors -ml-1"
                    title={editingLog ? 'Close' : 'Back to search'}
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span className="sr-only">{editingLog ? 'Close' : 'Back'}</span>
                  </Button>
                  <SheetTitle className="text-base sm:text-lg font-extrabold text-foreground tracking-tight leading-none">
                    {editingLog ? 'Edit Food Item' : 'Add Food'}
                  </SheetTitle>
                </div>
              </SheetHeader>

              {/* Scrollable Form Content */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 min-h-0 bg-background/50">
                
                {/* Food Item Name */}
                <div className="bg-card p-4 rounded-2xl border border-border shadow-2xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base sm:text-lg font-bold text-foreground leading-tight">
                        {selectedFood.name}
                      </h3>
                      <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                        {selectedFood.category && <span>{selectedFood.category}</span>}
                        {selectedFood.brand && (
                          <>
                            <span>•</span>
                            <span className="font-medium text-foreground">{selectedFood.brand}</span>
                          </>
                        )}
                      </div>
                    </div>
                    {selectedFood.layer === 2 ? (
                      <Badge variant="outline" className="text-[10px] px-2 py-0.5 bg-amber-500/10 text-amber-500 border-amber-500/20">
                        Recipe
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-[10px] px-2 py-0.5 bg-primary/10 text-primary border-primary/20">
                        Raw
                      </Badge>
                    )}
                  </div>
                </div>

                {/* Serving & Meal Control Group */}
                <div className="bg-card rounded-2xl border border-border shadow-2xs divide-y divide-border overflow-visible">
                  
                  {/* Row 1: Meal Type */}
                  <div className="p-3.5 sm:p-4 flex items-center justify-between relative">
                    <span className="text-xs font-semibold text-muted-foreground">Meal</span>

                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setMealPickerOpen((prev) => !prev)}
                        className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-border bg-muted/50 hover:bg-muted text-xs font-bold text-foreground transition-all active:scale-98"
                      >
                        <ActiveIcon className={`w-3.5 h-3.5 ${activeMealInfo.color}`} />
                        <span>{activeMealInfo.label}</span>
                        <ChevronDown className={`w-3.5 h-3.5 text-muted-foreground transition-transform ${mealPickerOpen ? 'rotate-180' : ''}`} />
                      </button>

                      {/* Dropdown for meal switch */}
                      {mealPickerOpen && (
                        <div className="absolute right-0 top-full mt-1.5 w-48 bg-popover text-popover-foreground rounded-2xl border border-border shadow-xl p-1.5 z-50 animate-in fade-in zoom-in-95">
                          {ALL_MEAL_KEYS.map((key) => {
                            const item = MEAL_DETAILS[key];
                            const Icon = item.icon;
                            const isSelected = key === currentMeal;

                            return (
                              <button
                                key={key}
                                type="button"
                                onClick={() => handleSelectMealType(key)}
                                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                                  isSelected
                                    ? 'bg-primary/10 text-primary font-bold'
                                    : 'text-foreground hover:bg-muted'
                                }`}
                              >
                                <div className="flex items-center gap-2">
                                  <Icon className={`w-3.5 h-3.5 ${item.color}`} />
                                  <span>{item.label}</span>
                                </div>
                                {isSelected && <Check className="w-3.5 h-3.5 text-primary" />}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Row 2: Serving Unit & Quantity Selector */}
                  <div className="p-3.5 sm:p-4">
                    <QuantitySelector
                      key={editingLog ? `edit-${editingLog.id}` : `add-${selectedFood.id}`}
                      food={selectedFood}
                      initialServingId={initialServingId}
                      initialQuantity={initialQuantity}
                      onChange={setServingSelection}
                    />
                  </div>

                </div>

                {/* Macros Breakdown Card */}
                <Card className="border border-border shadow-sm rounded-2xl bg-card overflow-hidden">
                  <CardContent className="p-4 sm:p-5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-3">
                      Nutritional Breakdown
                    </div>

                    <div className="grid grid-cols-12 gap-3 items-center">
                      
                      {/* Left Side: Donut Pie Chart with total calories in middle */}
                      <div className="col-span-5 flex flex-col items-center justify-center">
                        <div className="relative w-28 h-28 flex items-center justify-center">
                          <svg className="w-full h-full -rotate-90 transform" viewBox="0 0 100 100">
                            {/* Track background */}
                            <circle
                              cx="50"
                              cy="50"
                              r={radius}
                              stroke="hsl(var(--muted))"
                              strokeWidth="9"
                              fill="transparent"
                            />

                            {/* Carbs slice */}
                            {calculated.carbsPercent > 0 && (
                              <circle
                                cx="50"
                                cy="50"
                                r={radius}
                                stroke={MACRO_COLORS.carbs}
                                strokeWidth="9"
                                strokeDasharray={`${carbsDash} ${circumference}`}
                                strokeDashoffset={0}
                                strokeLinecap="round"
                                fill="transparent"
                                className="transition-all duration-300"
                              />
                            )}

                            {/* Fat slice */}
                            {calculated.fatPercent > 0 && (
                              <circle
                                cx="50"
                                cy="50"
                                r={radius}
                                stroke={MACRO_COLORS.fat}
                                strokeWidth="9"
                                strokeDasharray={`${fatDash} ${circumference}`}
                                strokeDashoffset={fatOffset}
                                strokeLinecap="round"
                                fill="transparent"
                                className="transition-all duration-300"
                              />
                            )}

                            {/* Protein slice */}
                            {calculated.proteinPercent > 0 && (
                              <circle
                                cx="50"
                                cy="50"
                                r={radius}
                                stroke={MACRO_COLORS.protein}
                                strokeWidth="9"
                                strokeDasharray={`${proteinDash} ${circumference}`}
                                strokeDashoffset={proteinOffset}
                                strokeLinecap="round"
                                fill="transparent"
                                className="transition-all duration-300"
                              />
                            )}
                          </svg>

                          {/* Center Text: Total Calories */}
                          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                            <span className="text-xl sm:text-2xl font-black text-foreground tracking-tight leading-none">
                              {calculated.calories}
                            </span>
                            <span className="text-[10px] font-semibold text-muted-foreground mt-0.5">
                              cal
                            </span>
                          </div>
                        </div>

                        <span className="text-[10px] font-semibold text-muted-foreground mt-1">
                          {Math.round(calculated.totalWeight)}g total
                        </span>
                      </div>

                      {/* Right Side: Macro Breakdown Columns (71% | 15% | 14%) */}
                      <div className="col-span-7 pl-2 border-l border-border">
                        <div className="grid grid-cols-3 gap-1 text-center py-1">
                          
                          {/* Carbs Column */}
                          <div className="space-y-1">
                            <div className="text-sm sm:text-base font-extrabold text-foreground leading-tight">
                              {calculated.carbsPercent}%
                            </div>
                            <div className="text-xs font-bold text-muted-foreground font-mono">
                              {calculated.carbs}g
                            </div>
                            <div
                              className="text-[10px] font-bold uppercase tracking-wider"
                              style={{ color: MACRO_COLORS.carbs }}
                            >
                              carbs
                            </div>
                          </div>

                          {/* Fat Column */}
                          <div className="space-y-1 border-x border-border px-1">
                            <div className="text-sm sm:text-base font-extrabold text-foreground leading-tight">
                              {calculated.fatPercent}%
                            </div>
                            <div className="text-xs font-bold text-muted-foreground font-mono">
                              {calculated.fat}g
                            </div>
                            <div
                              className="text-[10px] font-bold uppercase tracking-wider"
                              style={{ color: MACRO_COLORS.fat }}
                            >
                              fat
                            </div>
                          </div>

                          {/* Protein Column */}
                          <div className="space-y-1">
                            <div className="text-sm sm:text-base font-extrabold text-foreground leading-tight">
                              {calculated.proteinPercent}%
                            </div>
                            <div className="text-xs font-bold text-muted-foreground font-mono">
                              {calculated.protein}g
                            </div>
                            <div
                              className="text-[10px] font-bold uppercase tracking-wider"
                              style={{ color: MACRO_COLORS.protein }}
                            >
                              protein
                            </div>
                          </div>

                        </div>
                      </div>

                    </div>
                  </CardContent>
                </Card>

                {/* Success Feedback Toast */}
                {successToast && (
                  <div className="flex items-center gap-2 p-3 rounded-xl bg-primary/10 border border-primary/20 text-primary text-xs font-bold animate-in fade-in slide-in-from-top-2">
                    <Check className="w-4 h-4 text-primary shrink-0" />
                    <span>{successToast}</span>
                  </div>
                )}
              </div>

              {/* Fixed Footer: Add Button */}
              <div className="p-4 sm:p-5 border-t border-border bg-card shrink-0">
                <Button
                  type="button"
                  onClick={handleLogFood}
                  disabled={isLogging}
                  className="w-full h-11 bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-sm rounded-xl shadow-md transition-all active:scale-98 flex items-center justify-center gap-2"
                >
                  {isLogging ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{editingLog ? `Updating ${activeMealInfo.label}...` : `Logging to ${activeMealInfo.label}...`}</span>
                    </>
                  ) : (
                    <>
                      {editingLog ? (
                        <>
                          <Check className="w-4 h-4" />
                          <span>
                            Update {servingSelection ? formatPortionString(servingSelection.displayQuantity, servingSelection.displayUnit) : ''} in {activeMealInfo.label}
                          </span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-4 h-4" />
                          <span>
                            Add {servingSelection ? formatPortionString(servingSelection.displayQuantity, servingSelection.displayUnit) : ''} to {activeMealInfo.label}
                          </span>
                        </>
                      )}
                    </>
                  )}
                </Button>
              </div>
            </div>
          )
        )}
      </SheetContent>
    </Sheet>
  );
}
