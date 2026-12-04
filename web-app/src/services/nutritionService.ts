import { api } from './api';
import type { BaseApiResponse } from '../types/common';
import type { FoodItem, MealEntryDto, NutritionGoalDto } from '../types/gymNutrition';
import { getTodayDateString } from '../utils/env';

export const nutritionService = {
  getFoods: (email: string, q?: string, category?: string) =>
    api.get<{ success: boolean; count: number; foods: FoodItem[] }>('/nutrition/foods.php', {
      params: { email, q: q || undefined, category: category || undefined },
    }),

  addCustomFood: (payload: {
    email: string;
    name: string;
    category: string;
    servingSizeAmount: number;
    servingUnit: string;
    calories: number;
    proteinGrams: number;
    carbsGrams: number;
    fatGrams: number;
  }) => api.post<{ success: boolean; message?: string; food?: FoodItem }>('/nutrition/foods.php', payload),

  getGoals: (email: string) =>
    api.get<{ success: boolean; nutrition_goal?: NutritionGoalDto }>('/nutrition/goals.php', {
      params: { email },
    }),

  saveGoals: (payload: { email: string } & NutritionGoalDto) =>
    api.post<{ success: boolean; message?: string; nutrition_goal?: NutritionGoalDto }>(
      '/nutrition/goals.php',
      payload
    ),

  getMeals: (email: string, date = getTodayDateString()) =>
    api.get<{
      success: boolean;
      date: string;
      totals?: {
        calories: number;
        calorie_goal: number;
        protein: number;
        protein_goal: number;
        carbs: number;
        carbs_goal: number;
        fat: number;
        fat_goal: number;
      };
      meals: MealEntryDto[];
    }>('/nutrition/meals.php', { params: { email, date } }),

  logMeal: (payload: {
    email: string;
    foodId?: string;
    category: string;
    quantity: number;
    calculatedCalories: number;
    calculatedProtein: number;
    calculatedCarbs: number;
    calculatedFat: number;
    dateString: string;
  }) => api.post<{ success: boolean; message?: string; entry?: MealEntryDto }>('/nutrition/meals.php', payload),

  deleteMeal: (email: string, id: string) =>
    api.delete<BaseApiResponse>('/nutrition/meals.php', { params: { email, id } }),
};
