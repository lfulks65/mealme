import React from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  Pressable,
  type ViewStyle,
} from 'react-native';
import type { RecipeFull, RecipeDietaryInfo } from '@mealme/shared';

// ── FeaturedRecipeCard ────────────────────────────────────────────────────────
// A hero-style card for the featured carousel with full-bleed image,
// gradient overlay, and dietary badges.

export interface FeaturedRecipeCardProps {
  /** Full recipe data */
  recipe: RecipeFull;
  /** Optional tap handler */
  onPress?: (recipeId: string) => void;
  /** Optional additional styles */
  style?: ViewStyle;
}

export const FeaturedRecipeCard: React.FC<FeaturedRecipeCardProps> = ({
  recipe,
  onPress,
  style,
}) => {
  const totalTime = (recipe.prep_minutes ?? 0) + (recipe.cook_minutes ?? 0);

  // Determine dietary badges to show (only compliant ones)
  const compliantBadges = recipe.dietary_info
    .filter((d: RecipeDietaryInfo) => d.is_compliant)
    .map((d: RecipeDietaryInfo) => d.restriction)
    .slice(0, 3);

  return (
    <Pressable
      style={[styles.card, style]}
      onPress={() => onPress?.(recipe.id)}
      accessibilityRole="button"
      accessibilityLabel={recipe.title}
    >
      {/* Full-bleed image */}
      <View style={styles.imageContainer}>
        {recipe.image_url ? (
          <Image
            source={{ uri: recipe.image_url }}
            style={styles.image}
            resizeMode="cover"
          />
        ) : (
          <View style={styles.imagePlaceholder}>
            <Text style={styles.placeholderEmoji}>🍽️</Text>
          </View>
        )}

        {/* Semi-transparent black gradient overlay from bottom */}
        <View style={styles.gradientOverlay} />
        <View style={styles.gradientOverlayLight} />

        {/* Cook time & servings badge (top-right) */}
        <View style={styles.topBadge}>
          <Text style={styles.topBadgeText}>
            {totalTime} min · {recipe.servings ?? '—'} servings
          </Text>
        </View>
      </View>

      {/* Content overlay on gradient */}
      <View style={styles.content}>
        <Text style={styles.title} numberOfLines={2}>
          {recipe.title}
        </Text>

        {/* Cuisine badge */}
        {recipe.cuisine ? (
          <Text style={styles.cuisine}>{recipe.cuisine}</Text>
        ) : null}

        {/* Dietary compliance badges */}
        {compliantBadges.length > 0 && (
          <View style={styles.badgesRow}>
            {compliantBadges.map((badge: string) => (
              <View key={badge} style={styles.badge}>
                <Text style={styles.badgeText}>{badge}</Text>
              </View>
            ))}
          </View>
        )}
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    width: 280,
    height: 360,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
  },
  imageContainer: {
    position: 'relative',
    height: 220,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  imagePlaceholder: {
    width: '100%',
    height: '100%',
    backgroundColor: '#F5F5F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderEmoji: {
    fontSize: 48,
  },
  // Dark gradient at bottom (covers bottom ~40% of image)
  gradientOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'transparent',
    justifyContent: 'flex-end',
  },
  // Darker bottom portion for gradient effect
  gradientOverlayLight: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 140,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
  },
  topBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  topBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
  },
  content: {
    padding: 14,
    flex: 1,
    justifyContent: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: '#FFFFFF',
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
    lineHeight: 22,
    marginBottom: 6,
  },
  cuisine: {
    fontSize: 13,
    color: '#FF6B35',
    fontWeight: '600',
    marginBottom: 8,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  badge: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#FFFFFF',
    textTransform: 'capitalize',
  },
});
