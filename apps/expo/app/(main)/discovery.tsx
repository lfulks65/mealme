import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import type { RecipeFull, RecipeRecommendation, RecipeTag } from '@mealme/shared';
import { Carousel } from '@mealme/ui/synapsis/Carousel';
import { FeaturedRecipeCard } from '@mealme/ui/components/mealme/FeaturedRecipeCard';
import {
  getFeaturedRecipes,
  getRecommendedForYou,
  getPopularInArea,
  trackRecipeInteraction,
} from '@mealme/api';
import { useFamily } from '@mealme/api';
import { useRouter } from 'expo-router';

// ── Recipe to CarouselItem converter for FeaturedRecipeCard ───────────────────

function recipeToFeaturedItems(
  recipes: RecipeFull[],
  onRecipePress?: (recipeId: string) => void,
): import('@mealme/ui/synapsis/Carousel').CarouselItem[] {
  return recipes.map((recipe) => ({
    id: recipe.id,
    element: (
      <FeaturedRecipeCard
        recipe={recipe}
        onPress={onRecipePress}
      />
    ),
  }));
}

// ── Inline ProductCard wrapper (avoids circular dep) ──────────────────────────

interface ProductCardWrapperProps {
  title: string;
  subtitle?: string;
  imageUrl?: string | null;
  badge?: string;
  metadata?: string;
}

const ProductCardWrapper: React.FC<ProductCardWrapperProps> = ({
  title,
  subtitle,
  imageUrl,
  badge,
  metadata,
}) => {
  return (
    <View style={styles.productCard}>
      <View style={styles.productImageContainer}>
        {imageUrl ? (
          <View style={styles.productImage}>
            {/* Image would go here in production */}
          </View>
        ) : (
          <View style={styles.productImagePlaceholder}>
            <Text style={styles.productPlaceholderEmoji}>🍽️</Text>
          </View>
        )}
        {badge ? (
          <View style={styles.productBadge}>
            <Text style={styles.productBadgeText}>{badge}</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.productContent}>
        <Text style={styles.productTitle} numberOfLines={2}>{title}</Text>
        {subtitle ? (
          <Text style={styles.productSubtitle} numberOfLines={1}>{subtitle}</Text>
        ) : null}
        {metadata ? (
          <Text style={styles.productMetadata} numberOfLines={1}>{metadata}</Text>
        ) : null}
      </View>
    </View>
  );
};

function recipeToProductItems(
  recipes: RecipeFull[],
): import('@mealme/ui/synapsis/Carousel').CarouselItem[] {
  return recipes.map((recipe) => {
    const totalTime = (recipe.prep_minutes ?? 0) + (recipe.cook_minutes ?? 0);
    const badge = recipe.tags.find((tag: RecipeTag) => tag.tag === 'quick')?.tag;
    return {
      id: recipe.id,
      element: (
        <ProductCardWrapper
          title={recipe.title}
          subtitle={recipe.cuisine ?? undefined}
          imageUrl={recipe.image_url}
          badge={badge ? 'Quick' : undefined}
          metadata={`${totalTime} min · ${recipe.calories ?? '—'} cal`}
        />
      ),
    };
  });
}

// ── Empty state component ─────────────────────────────────────────────────────

const EmptySection: React.FC<{ title: string }> = ({ title }) => (
  <View style={styles.emptySection}>
    <Text style={styles.emptyTitle}>{title}</Text>
    <Text style={styles.emptyText}>No recipes available right now.</Text>
  </View>
);

// ── Loading section component ─────────────────────────────────────────────────

const LoadingSection: React.FC = () => (
  <View style={styles.loadingSection}>
    <ActivityIndicator size="small" color="#FF6B35" />
  </View>
);

// ── Discovery Screen ──────────────────────────────────────────────────────────

export default function DiscoveryScreen() {
  const router = useRouter();
  const { currentFamily } = useFamily();
  const familyId = currentFamily?.id;

  const [featured, setFeatured] = useState<RecipeFull[]>([]);
  const [recommended, setRecommended] = useState<RecipeRecommendation[]>([]);
  const [popular, setPopular] = useState<RecipeFull[]>([]);

  const [featuredLoading, setFeaturedLoading] = useState(true);
  const [recommendedLoading, setRecommendedLoading] = useState(true);
  const [popularLoading, setPopularLoading] = useState(true);

  const [refreshing, setRefreshing] = useState(false);

  // Fetch all sections
  const fetchAll = useCallback(async () => {
    // Featured
    setFeaturedLoading(true);
    try {
      const data = await getFeaturedRecipes(10);
      setFeatured(data);
    } catch {
      setFeatured([]);
    } finally {
      setFeaturedLoading(false);
    }

    // Recommended
    setRecommendedLoading(true);
    try {
      const data = familyId
        ? await getRecommendedForYou(familyId, 10)
        : [];
      setRecommended(data);
    } catch {
      setRecommended([]);
    } finally {
      setRecommendedLoading(false);
    }

    // Popular
    setPopularLoading(true);
    try {
      const data = familyId
        ? await getPopularInArea(familyId, 10)
        : await getFeaturedRecipes(10);
      setPopular(data);
    } catch {
      setPopular([]);
    } finally {
      setPopularLoading(false);
    }
  }, [familyId]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // Pull-to-refresh handler
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchAll();
    setRefreshing(false);
  }, [fetchAll]);

  // Handle recipe card press: navigate to detail + track interaction
  const handleRecipePress = useCallback(
    (recipeId: string) => {
      // Fire-and-forget interaction tracking
      if (familyId) {
        void trackRecipeInteraction(familyId, recipeId, 'view');
      }
      // Navigate to recipe detail
      router.push(`/recipes/${recipeId}`);
    },
    [familyId, router],
  );

  // Check if all sections are loading
  const allLoading = featuredLoading && recommendedLoading && popularLoading;

  if (allLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#FF6B35" />
        <Text style={styles.loadingText}>Loading recipes...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor="#FF6B35"
          colors={['#FF6B35']}
        />
      }
    >
      {/* Hero Header */}
      <View style={styles.hero}>
        <Text style={styles.heroTitle}>Discover</Text>
        <Text style={styles.heroSubtitle}>Recipes tailored for your family</Text>
      </View>

      {/* Featured Recipes — large carousel */}
      {featuredLoading ? (
        <LoadingSection />
      ) : featured.length > 0 ? (
        <Carousel
          title="Featured Recipes"
          items={recipeToFeaturedItems(featured, handleRecipePress)}
          itemWidth={280}
          itemGap={16}
          onSeeAll={() => {}}
        />
      ) : (
        <EmptySection title="Featured Recipes" />
      )}

      {/* Recommended for You — medium carousel */}
      {recommendedLoading ? (
        <LoadingSection />
      ) : recommended.length > 0 ? (
        <Carousel
          title="Recommended for You"
          items={recipeToProductItems(
            recommended.map((r) => r.recipe),
          )}
          itemWidth={200}
          itemGap={12}
          onSeeAll={() => {}}
        />
      ) : (
        <EmptySection title="Recommended for You" />
      )}

      {/* Popular in Your Area — medium carousel */}
      {popularLoading ? (
        <LoadingSection />
      ) : popular.length > 0 ? (
        <Carousel
          title="Popular in Your Area"
          items={recipeToProductItems(popular)}
          itemWidth={200}
          itemGap={12}
          onSeeAll={() => {}}
        />
      ) : (
        <EmptySection title="Popular in Your Area" />
      )}

      {/* Bottom Spacer */}
      <View style={styles.bottomSpacer} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAFAFA',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FAFAFA',
  },
  loadingText: {
    marginTop: 8,
    fontSize: 14,
    color: '#666666',
  },
  loadingSection: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  emptySection: {
    paddingHorizontal: 16,
    paddingVertical: 24,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 4,
  },
  emptyText: {
    fontSize: 13,
    color: '#999999',
  },
  hero: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#1A1A1A',
  },
  heroSubtitle: {
    fontSize: 15,
    color: '#666666',
    marginTop: 4,
  },
  bottomSpacer: {
    height: 40,
  },
  // ProductCardWrapper styles
  productCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    width: 160,
  },
  productImageContainer: {
    position: 'relative',
    height: 100,
  },
  productImage: {
    width: '100%',
    height: '100%',
    backgroundColor: '#E0E0E0',
  },
  productImagePlaceholder: {
    width: '100%',
    height: '100%',
    backgroundColor: '#F5F5F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  productPlaceholderEmoji: {
    fontSize: 28,
  },
  productBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
    backgroundColor: '#FF6B35',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  productBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  productContent: {
    padding: 8,
  },
  productTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1A1A1A',
    lineHeight: 17,
  },
  productSubtitle: {
    fontSize: 11,
    color: '#666666',
    marginTop: 1,
  },
  productMetadata: {
    fontSize: 10,
    color: '#999999',
    marginTop: 3,
  },
});
