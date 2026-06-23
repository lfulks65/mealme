-- =============================================================================
-- MealMe Recipe Interactions
-- Tracks recipe views, saves, favorites, and cook events for discovery
-- =============================================================================

CREATE TABLE IF NOT EXISTS recipe_interactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  recipe_id UUID NOT NULL REFERENCES public.recipes(id) ON DELETE CASCADE,
  interaction_type TEXT NOT NULL CHECK (interaction_type IN ('view', 'save', 'favorite', 'cook')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(family_id, recipe_id, interaction_type)
);

-- Index for popularity queries
CREATE INDEX IF NOT EXISTS idx_recipe_interactions_recipe_type ON recipe_interactions(recipe_id, interaction_type);
CREATE INDEX IF NOT EXISTS idx_recipe_interactions_created ON recipe_interactions(created_at DESC);

-- Row-Level Security
ALTER TABLE recipe_interactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Families can read own interactions"
  ON recipe_interactions FOR SELECT
  USING (family_id = auth.uid());

CREATE POLICY "Families can insert own interactions"
  ON recipe_interactions FOR INSERT
  WITH CHECK (family_id = auth.uid());
