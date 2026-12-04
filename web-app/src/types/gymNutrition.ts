export interface ExerciseDto {
  id: string;
  db_id?: number;
  name: string;
  targetMuscle: string;
  defaultWeightKg: number;
  defaultReps: number;
  notes?: string;
  isCustom?: boolean;
}

export interface WorkoutSetDto {
  setNumber: number;
  reps: number;
  weightKg: number;
  isCompleted: boolean;
}

export interface WorkoutExerciseDto {
  exercise: ExerciseDto;
  sets: WorkoutSetDto[];
  notes?: string;
}

export interface WorkoutSessionDto {
  id: string;
  name: string;
  split: string;
  dateString: string;
  timestampFormatted: string;
  durationMinutes: number;
  totalVolumeKg: number;
  estimatedCaloriesBurned: number;
  exercises: WorkoutExerciseDto[];
  total_sets?: number;
}

export interface GymNutritionLogDto {
  id: number;
  meal_type: string;
  food_description: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fats_g: number;
  ai_feedback?: string;
  source?: string;
  created_at?: string;
}

export interface WeeklyNutritionTrendResponse {
  success: boolean;
  start_date: string;
  end_date: string;
  summary: {
    weekly_total_calories: number;
    weekly_avg_calories: number;
    weekly_total_protein: number;
    weekly_avg_protein: number;
    weekly_avg_carbs: number;
    weekly_avg_fats: number;
    days_logged: number;
    days_on_target: number;
    adherence_percentage: number;
    target_calories: number;
    target_protein_g: number;
    target_carbs_g: number;
    target_fats_g: number;
    ai_trend_insight: string;
  };
  days: Array<{
    date: string;
    day_label: string;
    day_short: string;
    date_num: string;
    is_today: boolean;
    calories: number;
    target_calories: number;
    protein_g: number;
    target_protein_g: number;
    carbs_g: number;
    target_carbs_g: number;
    fats_g: number;
    target_fats_g: number;
    meals_count: number;
    status: string;
  }>;
}

export type FoodCategory = 'VEG' | 'NON_VEG' | 'EGG' | 'VEGAN';
export type MealCategory = 'BREAKFAST' | 'LUNCH' | 'DINNER' | 'SNACKS';

export interface FoodItem {
  id: string;
  db_id?: number;
  name: string;
  category: FoodCategory;
  servingSizeAmount: number;
  servingUnit: string;
  calories: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
  isCustom?: boolean;
  source?: string;
}

export interface MealEntryDto {
  id: string;
  category: MealCategory;
  quantity: number;
  calculatedCalories: number;
  calculatedProtein: number;
  calculatedCarbs: number;
  calculatedFat: number;
  dateString: string;
  foodItem?: FoodItem | null;
}

export interface NutritionGoalDto {
  age: number;
  weightKg: number;
  heightCm: number;
  activityLevel: string;
  fitnessGoal: string;
  dietaryPreference: string;
  dailyCalorieTarget: number;
  dailyProteinTarget: number;
  dailyCarbsTarget: number;
  dailyFatTarget: number;
}
