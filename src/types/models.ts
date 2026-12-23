export type RecipeDifficulty = 'EASY' | 'MEDIUM' | 'HARD';
export type RecipeStatus = 'DRAFT' | 'PUBLISHED' | 'HIDDEN' | 'DELETED';
export type UserRole = 'USER' | 'CHEF' | 'MODERATOR' | 'ADMIN';
export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'BANNED' | 'DELETED';
export type ReviewStatus = 'VISIBLE' | 'HIDDEN' | 'DELETED';
export type NotificationType =
  | 'RECIPE_PUBLISHED'
  | 'NEW_REVIEW'
  | 'REVIEW_MODERATED'
  | 'SYSTEM_ANNOUNCEMENT'
  | 'ACCOUNT_STATUS';

export interface RecipeIngredient {
  id: string;
  name: string;
  amount: number;
  unit: string;
}

export interface RecipeStep {
  id: string;
  stepNumber: number;
  stepLabel?: string | null;
  instruction: string;
  imageUrl: string | null;
}

export interface RecipeAuthor {
  id: string;
  displayName: string;
  username: string;
  avatarUrl: string | null;
  role: UserRole;
}

export interface Recipe {
  id: string;
  title: string;
  slug: string;
  description: string;
  thumbnailUrl: string | null;
  videoUrl: string | null;
  cookingTimeMinutes: number;
  difficulty: RecipeDifficulty;
  servings: number;
  region: string | null;
  categories: string[];
  tags: string[];
  ingredients: RecipeIngredient[];
  steps: RecipeStep[];
  status: RecipeStatus;
  authorId: string;
  author?: RecipeAuthor | null;
  viewCount: number;
  averageRating?: number;
  reviewCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedRecipes {
  items: Recipe[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  createdAt: string;
}

export interface Tag {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
}

export interface IngredientDictionaryItem {
  id: string;
  name: string;
  slug: string;
  category: string | null;
  defaultUnit: string;
  createdAt: string;
}

export type AnalyticsRange = '7d' | '30d' | 'all';

export interface TopBookmarkedRecipeMetric {
  recipeId: string;
  title: string;
  slug: string;
  thumbnailUrl: string | null;
  difficulty: RecipeDifficulty;
  cookingTimeMinutes: number;
  bookmarkCount: number;
}

export interface TopViewedRecipeMetric {
  recipeId: string;
  title: string;
  slug: string;
  thumbnailUrl: string | null;
  difficulty: RecipeDifficulty;
  cookingTimeMinutes: number;
  viewCount: number;
}

export interface AiDailyUsagePoint {
  date: string;
  calls: number;
  tokens: number;
}

export interface DashboardAnalytics {
  range: AnalyticsRange;
  topViewed: TopViewedRecipeMetric[];
  topBookmarked: TopBookmarkedRecipeMetric[];
  aiUsage: {
    todayCalls: number;
    todayTokens: number;
    monthCalls: number;
    monthTokens: number;
    rangeCalls: number;
    rangeTokens: number;
    dailySeries: AiDailyUsagePoint[];
  };
}

export interface User {
  id: string;
  email: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string | null;
  phoneNumber: string | null;
  role: UserRole;
  status: UserStatus;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthResponse {
  accessToken: string;
  user: User;
}

export interface Bookmark {
  id: string;
  userId: string;
  recipeId: string;
  note: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Review {
  id: string;
  userId: string;
  authorName?: string;
  recipeId: string;
  rating: number;
  comment: string | null;
  status: ReviewStatus;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewRatingSummary {
  recipeId: string;
  averageRating: number;
  totalReviews: number;
}

export interface AppNotification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  referenceId: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export type AiChefSource = 'gemini' | 'fallback';

export interface AiChatHistoryTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface AiChefResponse {
  reply: string;
  model: string;
  source: AiChefSource;
  promptTokens: number;
  completionTokens: number;
  tokensUsed: number;
  remainingQuota: number;
  quotaLimit: number;
  resetAfterSeconds: number;
  createdAt: string;
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  tokensUsed?: number;
  model?: string;
  source?: AiChefSource;
}
