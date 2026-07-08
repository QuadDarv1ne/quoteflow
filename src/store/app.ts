import { create } from 'zustand';

export interface Quote {
  id: string;
  text: string;
  author: string;
  categoryId: string;
  createdAt: string;
  category: {
    id: string;
    name: string;
    slug: string;
    icon: string;
    color: string;
  };
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  icon: string;
  color: string;
  _count?: { quotes: number };
}

export interface Favorite {
  id: string;
  quoteId: string;
  sessionId: string;
  userId?: string;
  note: string | null;
  createdAt: string;
  quote: Quote;
}

export interface BotMessage {
  id: number;
  type: 'text' | 'quote' | 'menu' | 'settings' | 'categories' | 'subscription_confirmed' | 'system';
  text: string;
  author?: string;
  category?: string;
  buttons?: string[];
  categories?: string[];
  frequency?: string;
  time?: string;
  timestamp: string;
}

export interface UserProfile {
  id: string;
  email: string;
  name: string | null;
}

export interface SubscriptionSettings {
  id?: string;
  userId: string;
  frequency: 'daily' | 'weekly' | 'weekdays' | 'custom';
  timeHour: number;
  timeMinute: number;
  enabledDays: number[]; // 0=Sun .. 6=Sat
  selectedCats: string[]; // category slugs or ['all']
  active: boolean;
  telegramChatId?: string;
}

interface AppState {
  // Auth
  user: UserProfile | null;
  // Session
  sessionId: string;
  // Quotes
  todayQuote: Quote | null;
  allQuotes: Quote[];
  batchQuotes: Quote[];
  categories: Category[];
  selectedCategory: string | null;
  favorites: Favorite[];
  // Bot chat
  botMessages: BotMessage[];
  botTyping: boolean;
  // Subscription
  subscription: SubscriptionSettings | null;
  // UI
  activeTab: 'home' | 'explore' | 'bot' | 'favorites' | 'settings';
  showAuthDialog: 'login' | 'register' | 'recover' | null;
  // Loading states
  quoteLoading: boolean;
  // Actions
  setUser: (u: UserProfile | null) => void;
  setTodayQuote: (q: Quote) => void;
  setAllQuotes: (q: Quote[]) => void;
  setBatchQuotes: (q: Quote[]) => void;
  setCategories: (c: Category[]) => void;
  setSelectedCategory: (c: string | null) => void;
  addFavorite: (f: Favorite) => void;
  removeFavorite: (id: string) => void;
  setFavorites: (f: Favorite[]) => void;
  addBotMessage: (m: BotMessage) => void;
  setBotTyping: (t: boolean) => void;
  setActiveTab: (t: 'home' | 'explore' | 'bot' | 'favorites' | 'settings') => void;
  setShowAuthDialog: (d: 'login' | 'register' | 'recover' | null) => void;
  setSubscription: (s: SubscriptionSettings | null) => void;
  setQuoteLoading: (l: boolean) => void;
}

function getSessionId(): string {
  if (typeof window === 'undefined') return '';
  const existing = localStorage.getItem('qf_session');
  if (existing) return existing;
  const newId = 'sess_' + Math.random().toString(36).substring(2, 15);
  localStorage.setItem('qf_session', newId);
  return newId;
}

function getStoredUser(): UserProfile | null {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem('qf_user');
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

export const useAppStore = create<AppState>((set) => ({
  user: typeof window !== 'undefined' ? getStoredUser() : null,
  sessionId: typeof window !== 'undefined' ? getSessionId() : '',
  todayQuote: null,
  allQuotes: [],
  batchQuotes: [],
  categories: [],
  selectedCategory: null,
  favorites: [],
  botMessages: [],
  botTyping: false,
  subscription: null,
  activeTab: 'home',
  showAuthDialog: null,
  quoteLoading: false,

  setUser: (u) => {
    if (typeof window !== 'undefined') {
      if (u) localStorage.setItem('qf_user', JSON.stringify(u));
      else localStorage.removeItem('qf_user');
    }
    set({ user: u });
  },
  setTodayQuote: (q) => set({ todayQuote: q }),
  setAllQuotes: (q) => set({ allQuotes: q }),
  setBatchQuotes: (q) => set({ batchQuotes: q }),
  setCategories: (c) => set({ categories: c }),
  setSelectedCategory: (c) => set({ selectedCategory: c }),
  addFavorite: (f) => set((s) => ({ favorites: [f, ...s.favorites] })),
  removeFavorite: (id) => set((s) => ({ favorites: s.favorites.filter((f) => f.id !== id) })),
  setFavorites: (f) => set({ favorites: f }),
  addBotMessage: (m) => set((s) => ({ botMessages: [...s.botMessages, m] })),
  setBotTyping: (t) => set({ botTyping: t }),
  setActiveTab: (t) => set({ activeTab: t }),
  setShowAuthDialog: (d) => set({ showAuthDialog: d }),
  setSubscription: (s) => set({ subscription: s }),
  setQuoteLoading: (l) => set({ quoteLoading: l }),
}));