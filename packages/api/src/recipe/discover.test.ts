import { describe, it, expect, vi } from 'vitest';
import type { RecipeFull, FamilyPreferences } from '@mealme/shared';

// ── Mock Supabase ────────────────────────────────────────────────────────────

const mockClient = {
  from: vi.fn(),
};

vi.mock('../lib/supabase', () => ({
  getSupabaseClient: () => mockClient,
  resetSupabaseClient: vi.fn(),
}));

// Mock attachRelations to just return recipes as-is (no DB needed)
vi.mock('./search', () => ({
  attachRelations: (recipes: RecipeFull[]) => Promise.resolve(recipes),
}));

// Mock recommend module
vi.mock('./recommend', () => ({
  getFamilyPreferences: vi.fn(),
  scoreRecipe: vi.fn(),
  recommendRecipes: vi.fn(),
}));

import { getFeaturedRecipes, getRecommendedForYou, getPopularInArea } from './discover';
import { attachRelations } from './search';

// ── Fixtures ─────────────────────────────────────────────────────────────────

function makeRecipe(overrides: Partial<RecipeFull> = {}): RecipeFull {
  return {
    id: 'recipe-1',
    title: 'Chicken Stir Fry',
    description: 'A delicious stir fry',
    cuisine: 'chinese',
    image_url: null,
    prep_minutes: 15,
    cook_minutes: 20,
    servings: 4,
    calories: 350,
    source_url: null,
    created_by: null,
    created_at: '2024-01-01T00:00:00Z',
    ingredients: [],
    instructions: [],
    tags: [],
    dietary_info: [],
    ...overrides,
  };
}

function makeMockQuery(result: any, count?: number) {
  return {
    data: result,
    error: null,
    count: count ?? result?.length ?? 0,
  };
}

function makeMockError(message: string) {
  return {
    data: null,
    error: { message, code: 'ERROR' },
    count: 0,
  };
}

// Build a chainable mock query builder
function chainableQuery(result: any, count?: number) {
  const base = makeMockQuery(result, count);
  const chain = {
    ...base,
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    range: vi.fn().mockReturnThis(),
    textSearch: vi.fn().mockReturnThis(),
    not: vi.fn().mockReturnThis(),
    ilike: vi.fn().mockReturnThis(),
    single: vi.fn().mockReturnValue(base),
  };
  return chain;
}

// ── Tests: getFeaturedRecipes ────────────────────────────────────────────────

describe('getFeaturedRecipes', () => {
  it('returns recipes ordered by interaction popularity', async () => {
    const interactionRows = [
      { recipe_id: 'recipe-1' },
      { recipe_id: 'recipe-1' },
      { recipe_id: 'recipe-2' },
    ];

    const mockQuery = chainableQuery(interactionRows);
    mockClient.from.mockReturnValue(mockQuery);

    const recipes = [makeRecipe({ id: 'recipe-1', title: 'Recipe 1' })];
    const mockRecipeQuery = chainableQuery(recipes);
    mockClient.from.mockReturnValueOnce(mockQuery).mockReturnValueOnce(mockRecipeQuery);

    const result = await getFeaturedRecipes(10);

    expect(result.length).toBe(1);
    expect(result[0].title).toBe('Recipe 1');
  });

  it('falls back to recently-created recipes when no interactions exist', async () => {
    const mockQuery = chainableQuery([]);
    mockClient.from.mockReturnValue(mockQuery);

    const recipes = [makeRecipe({ id: 'recipe-1', title: 'New Recipe' })];
    const mockRecipeQuery = chainableQuery(recipes);
    mockClient.from.mockReturnValueOnce(mockQuery).mockReturnValueOnce(mockRecipeQuery);

    const result = await getFeaturedRecipes(10);

    expect(result.length).toBe(1);
    expect(result[0].title).toBe('New Recipe');
  });

  it('returns fully hydrated recipes with relations', async () => {
    const interactionRows = [{ recipe_id: 'recipe-1' }];
    const mockQuery = chainableQuery(interactionRows);
    mockClient.from.mockReturnValue(mockQuery);

    const recipeWithRelations: RecipeFull = {
      ...makeRecipe({ id: 'recipe-1' }),
      ingredients: [{ id: 'i1', recipe_id: 'recipe-1', name: 'Chicken', quantity: '1', unit: 'lb', optional: false }],
      instructions: [{ id: 's1', recipe_id: 'recipe-1', step_number: 1, instruction: 'Cook chicken', timer_minutes: null }],
      tags: [{ id: 't1', recipe_id: 'recipe-1', tag: 'quick' }],
      dietary_info: [{ id: 'd1', recipe_id: 'recipe-1', restriction: 'gluten-free', is_compliant: true }],
    };

    const mockRecipeQuery = chainableQuery([recipeWithRelations]);
    mockClient.from.mockReturnValueOnce(mockQuery).mockReturnValueOnce(mockRecipeQuery);

    const result = await getFeaturedRecipes(10);

    expect(result.length).toBe(1);
    expect(result[0].ingredients.length).toBe(1);
    expect(result[0].instructions.length).toBe(1);
    expect(result[0].tags.length).toBe(1);
    expect(result[0].dietary_info.length).toBe(1);
  });

  it('throws on database error', async () => {
    const mockQuery = chainableQuery([]);
    mockClient.from.mockReturnValue(mockQuery);

    const mockRecipeQuery = chainableQuery(null);
    mockRecipeQuery.error = { message: 'DB error', code: 'ERROR' };
    mockClient.from.mockReturnValueOnce(mockQuery).mockReturnValueOnce(mockRecipeQuery);

    await expect(getFeaturedRecipes(10)).rejects.toThrow('DB error');
  });
});

// ── Tests: getRecommendedForYou ──────────────────────────────────────────────

describe('getRecommendedForYou', () => {
  it('delegates to recommendRecipes with familyId and limit', async () => {
    const { recommendRecipes } = await import('./recommend');
    const mockRecommend = vi.mocked(recommendRecipes);
    mockRecommend.mockResolvedValue([
      {
        recipe: makeRecipe({ id: 'rec-1', title: 'Recommended' }),
        score: 45,
        reasons: ['Matches dietary needs'],
      },
    ]);

    const result = await getRecommendedForYou('family-1', 10);

    expect(mockRecommend).toHaveBeenCalledWith('family-1', 10);
    expect(result.length).toBe(1);
    expect(result[0].recipe.title).toBe('Recommended');
    expect(result[0].score).toBe(45);
  });

  it('returns an empty array when no recommendations are available', async () => {
    const { recommendRecipes } = await import('./recommend');
    const mockRecommend = vi.mocked(recommendRecipes);
    mockRecommend.mockResolvedValue([]);

    const result = await getRecommendedForYou('family-1', 10);

    expect(result).toEqual([]);
  });
});

// ── Tests: getPopularInArea ─────────────────────────────────────────────────

describe('getPopularInArea', () => {
  it('returns recipes ordered by total interaction count', async () => {
    const interactionRows = [
      { recipe_id: 'recipe-2' },
      { recipe_id: 'recipe-1' },
      { recipe_id: 'recipe-1' },
    ];

    const mockQuery = chainableQuery(interactionRows);
    mockClient.from.mockReturnValue(mockQuery);

    const recipes = [makeRecipe({ id: 'recipe-1', title: 'Popular Recipe' })];
    const mockRecipeQuery = chainableQuery(recipes);
    mockClient.from.mockReturnValueOnce(mockQuery).mockReturnValueOnce(mockRecipeQuery);

    const result = await getPopularInArea('family-1', 10);

    expect(result.length).toBe(1);
    expect(result[0].title).toBe('Popular Recipe');
  });

  it('falls back to recently-created recipes when no interactions exist', async () => {
    const mockQuery = chainableQuery([]);
    mockClient.from.mockReturnValue(mockQuery);

    const recipes = [makeRecipe({ id: 'recipe-1', title: 'Fallback Recipe' })];
    const mockRecipeQuery = chainableQuery(recipes);
    mockClient.from.mockReturnValueOnce(mockQuery).mockReturnValueOnce(mockRecipeQuery);

    const result = await getPopularInArea('family-1', 10);

    expect(result.length).toBe(1);
    expect(result[0].title).toBe('Fallback Recipe');
  });

  it('returns fully hydrated recipes with relations', async () => {
    const interactionRows = [{ recipe_id: 'recipe-1' }];
    const mockQuery = chainableQuery(interactionRows);
    mockClient.from.mockReturnValue(mockQuery);

    const recipeWithRelations: RecipeFull = {
      ...makeRecipe({ id: 'recipe-1' }),
      ingredients: [{ id: 'i1', recipe_id: 'recipe-1', name: 'Rice', quantity: '1', unit: 'cup', optional: false }],
      instructions: [{ id: 's1', recipe_id: 'recipe-1', step_number: 1, instruction: 'Boil rice', timer_minutes: null }],
      tags: [],
      dietary_info: [],
    };

    const mockRecipeQuery = chainableQuery([recipeWithRelations]);
    mockClient.from.mockReturnValueOnce(mockQuery).mockReturnValueOnce(mockRecipeQuery);

    const result = await getPopularInArea('family-1', 10);

    expect(result.length).toBe(1);
    expect(result[0].ingredients.length).toBe(1);
    expect(result[0].instructions.length).toBe(1);
  });
});
