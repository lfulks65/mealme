import { getSupabaseClient } from '../lib/supabase';
import { attachRelations } from './search';
import {
  getFamilyPreferences,
  scoreRecipe,
  recommendRecipes,
} from './recommend';
import type {
  RecipeFull,
  RecipeRecommendation,
  FamilyPreferences,
} from '@mealme/shared';

// ── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Fetch recipes ordered by interaction popularity (favorites + saves).
 * Returns the top N recipe IDs from the recipe_interactions table.
 */
async function getTopRecipeIdsByInteractions(
  limit: number,
  sb: ReturnType<typeof getSupabaseClient>
): Promise<string[]> {
  const { data, error } = await sb
    .from('recipe_interactions')
    .select('recipe_id')
    .in('interaction_type', ['favorite', 'save'])
    .order('created_at', { ascending: false })
    .limit(limit * 3);

  if (error) return [];

  // Count occurrences per recipe_id
  const counts: Record<string, number> = {};
  for (const row of data ?? []) {
    const rid = row.recipe_id as string;
    counts[rid] = (counts[rid] ?? 0) + 1;
  }

  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([id]) => id);
}

/**
 * Fetch recipes ordered by total interaction count (all types).
 */
async function getTopRecipeIdsByTotalInteractions(
  limit: number,
  sb: ReturnType<typeof getSupabaseClient>
): Promise<string[]> {
  const { data, error } = await sb
    .from('recipe_interactions')
    .select('recipe_id')
    .order('created_at', { ascending: false })
    .limit(limit * 3);

  if (error) return [];

  const counts: Record<string, number> = {};
  for (const row of data ?? []) {
    const rid = row.recipe_id as string;
    counts[rid] = (counts[rid] ?? 0) + 1;
  }

  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([id]) => id);
}

// ── Public API ───────────────────────────────────────────────────────────────

/**
 * Get featured recipes — ordered by a composite score based on
 * 'favorite' and 'save' interactions from recipe_interactions.
 *
 * Falls back to recently-created recipes when there is no interaction data.
 */
export async function getFeaturedRecipes(
  limit = 10
): Promise<RecipeFull[]> {
  const sb = getSupabaseClient();

  const topIds = await getTopRecipeIdsByInteractions(limit, sb);

  if (topIds.length === 0) {
    // Fallback: return recently-created recipes
    return getFeaturedFallback(limit, sb);
  }

  const { data, error } = await sb
    .from('recipes')
    .select('*')
    .in('id', topIds);

  if (error) throw error;

  const recipes = (data ?? []) as RecipeFull[];
  return attachRelations(recipes);
}

/**
 * Fallback featured recipes when the popularity RPC is not available.
 * Returns recently-created recipes ordered by created_at.
 */
async function getFeaturedFallback(
  limit: number,
  sb: ReturnType<typeof getSupabaseClient>
): Promise<RecipeFull[]> {
  const { data, error } = await sb
    .from('recipes')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw error;

  const recipes = (data ?? []) as RecipeFull[];
  return attachRelations(recipes);
}

/**
 * Get personalized recipe recommendations for a family.
 *
 * Calls `getFamilyPreferences` to fetch the family's merged preferences,
 * then calls `recommendRecipes` to score and return the top N recipes.
 */
export async function getRecommendedForYou(
  familyId: string,
  limit = 10
): Promise<RecipeRecommendation[]> {
  return recommendRecipes(familyId, limit);
}

/**
 * Get popular recipes in the same area/region as a family.
 *
 * Since the families table does not currently have an area or region
 * column, this function falls back to globally popular recipes based
 * on interaction counts.
 *
 * If the families table gains an area/region column in the future,
 * this function can be extended to filter by that column.
 */
export async function getPopularInArea(
  familyId: string,
  limit = 10
): Promise<RecipeFull[]> {
  const sb = getSupabaseClient();

  const topIds = await getTopRecipeIdsByTotalInteractions(limit, sb);

  if (topIds.length === 0) {
    return getPopularFallback(limit, sb);
  }

  const { data, error } = await sb
    .from('recipes')
    .select('*')
    .in('id', topIds);

  if (error) throw error;

  const recipes = (data ?? []) as RecipeFull[];
  return attachRelations(recipes);
}

/**
 * Fallback popular recipes when there is no interaction data.
 * Returns recently-created recipes as a simple fallback.
 */
async function getPopularFallback(
  limit: number,
  sb: ReturnType<typeof getSupabaseClient>
): Promise<RecipeFull[]> {
  const { data, error } = await sb
    .from('recipes')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw error;

  const recipes = (data ?? []) as RecipeFull[];
  return attachRelations(recipes);
}

// ── Interaction Tracking ──────────────────────────────────────────────────────

/**
 * Track a recipe interaction (view, save, favorite, or cook).
 *
 * Upserts into the recipe_interactions table. The UNIQUE constraint on
 * (family_id, recipe_id, interaction_type) means duplicate inserts will
 * simply update the created_at timestamp.
 */
export async function trackRecipeInteraction(
  familyId: string,
  recipeId: string,
  interactionType: 'view' | 'save' | 'favorite' | 'cook',
): Promise<void> {
  const sb = getSupabaseClient();

  const { error } = await sb
    .from('recipe_interactions')
    .upsert(
      {
        family_id: familyId,
        recipe_id: recipeId,
        interaction_type: interactionType,
      },
      {
        onConflict: 'family_id,recipe_id,interaction_type',
        ignoreDuplicates: false,
      },
    );

  if (error) {
    // Log but don't throw — interaction tracking is fire-and-forget
    console.error('Failed to track recipe interaction:', error);
  }
}
